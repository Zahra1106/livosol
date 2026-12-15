const router = require('express').Router();
const path = require('path');
const fs = require('fs');
const { Invoice, Load, Trucker, Counter } = require('../models');
const { auth, allow } = require('../middleware/auth');
const { generateInvoicePdf } = require('../services/invoicePdf');

const DIR = path.join(__dirname, '../../storage/invoices');
const r2 = (n) => Math.round((Number(n) + Number.EPSILON) * 100) / 100;

router.use(auth, allow('admin'));

async function peekNumber(trucker) {
  const prefix = trucker.invoicePrefix || 'INV';
  const c = await Counter.findById('inv:' + prefix);
  return `${prefix}-${(c ? c.seq : 0) + 1}`;
}

// DRAFT: auto-fill everything from trucker + selected loads (admin can edit on the screen)
router.get('/draft', async (req, res) => {
  const t = await Trucker.findById(req.query.truckerId);
  if (!t) return res.status(404).json({ message: 'Trucker not found' });
  const ids = String(req.query.loadIds || '').split(',').filter(Boolean);
  const loads = await Load.find({ _id: { $in: ids }, trucker: t._id }).sort('date');
  const lines = loads.map((l) => ({ loadId: l._id, loadNumber: l.loadNumber, origin: l.origin, destination: l.destination, amount: l.amount, percentage: l.percentage, fee: l.fee }));
  const subtotal = r2(lines.reduce((s, l) => s + l.fee, 0));
  const today = new Date();
  const due = new Date(today.getTime() + 3 * 86400000);
  res.json({
    trucker: t._id, invoiceNumber: await peekNumber(t),
    issueDate: today.toISOString().slice(0, 10), dueDate: due.toISOString().slice(0, 10),
    truckerName: t.name, companyName: t.companyName, address: t.address, phone: t.phone,
    lines, subtotal, dispatchDue: subtotal, total: subtotal,
  });
});

// GENERATE final PDF
router.post('/', async (req, res) => {
  const b = req.body;
  const t = await Trucker.findById(b.trucker);
  if (!t) return res.status(404).json({ message: 'Trucker not found' });
  if (!b.lines?.length) return res.status(400).json({ message: 'Select at least one load' });
  if (await Invoice.findOne({ invoiceNumber: b.invoiceNumber })) return res.status(409).json({ message: 'Invoice number already used' });

  const lines = b.lines.map((l) => ({ ...l, amount: Number(l.amount), percentage: Number(l.percentage), fee: Number(l.fee) }));
  const data = {
    invoiceNumber: b.invoiceNumber.trim(), trucker: t._id,
    truckerName: b.truckerName, companyName: b.companyName, address: b.address, phone: b.phone,
    issueDate: new Date(b.issueDate), dueDate: new Date(b.dueDate), lines,
    subtotal: Number(b.subtotal), dispatchDue: Number(b.dispatchDue), total: Number(b.total),
    showSummary: !!b.showSummary,
  };
  const { bytes, pages } = await generateInvoicePdf(data);
  const file = `${data.invoiceNumber.replace(/[^\w-]/g, '_')}-${Date.now()}.pdf`;
  fs.writeFileSync(path.join(DIR, file), bytes);

  const inv = await Invoice.create({ ...data, pdfFile: file, pages, createdBy: req.user._id });
  await Load.updateMany({ _id: { $in: lines.map((l) => l.loadId).filter(Boolean) } }, { invoice: inv._id });

  // bump counter so next number follows (RTS-10 -> RTS-11)
  const m = data.invoiceNumber.match(/^(.*?)-(\d+)$/);
  if (m) await Counter.findOneAndUpdate({ _id: 'inv:' + m[1] }, { $max: { seq: Number(m[2]) } }, { upsert: true });

  req.app.get('io').emit('loads:changed');
  res.status(201).json(inv);
});

// HISTORY + search by invoice number or trucker name
router.get('/', async (req, res) => {
  const q = {};
  if (req.query.truckerId) q.trucker = req.query.truckerId;
  if (req.query.search) {
    const re = new RegExp(req.query.search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    q.$or = [{ invoiceNumber: re }, { truckerName: re }, { companyName: re }];
  }
  res.json(await Invoice.find(q).select('-lines').sort('-createdAt'));
});

router.get('/:id/pdf', async (req, res) => {
  const inv = await Invoice.findById(req.params.id);
  if (!inv) return res.status(404).json({ message: 'Not found' });
  const file = path.join(DIR, inv.pdfFile);
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `${req.query.download ? 'attachment' : 'inline'}; filename="${inv.invoiceNumber}.pdf"`);
  fs.createReadStream(file).pipe(res);
});

module.exports = router;
