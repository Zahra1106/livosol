const router = require('express').Router();
const path = require('path');
const fs = require('fs');
const multer = require('multer');
const crypto = require('crypto');
const { Trucker, User } = require('../models');
const { auth, allow, truckerScope, getTruckerFor } = require('../middleware/auth');

const UPLOAD_DIR = path.join(__dirname, '../../uploads');
const ALLOWED = ['application/pdf', 'image/jpeg', 'image/png'];

const upload = multer({
  storage: multer.diskStorage({
    destination: UPLOAD_DIR,
    filename: (req, file, cb) => cb(null, crypto.randomUUID() + path.extname(file.originalname).toLowerCase()),
  }),
  limits: { fileSize: 15 * 1024 * 1024, files: 15 },
  fileFilter: (req, file, cb) => (ALLOWED.includes(file.mimetype) ? cb(null, true) : cb(new Error('Only PDF, JPG, PNG allowed'))),
});

router.use(auth);

const initials = (s) => s.split(/\s+/).filter(Boolean).map((w) => w[0]).join('').toUpperCase().slice(0, 4);
const pickDocs = (files, labels, user) =>
  (files || []).map((f, i) => ({
    label: (Array.isArray(labels) ? labels[i] : labels) || 'Document',
    originalName: f.originalname, mimeType: f.mimetype, size: f.size, filename: f.filename,
    uploadedBy: user._id, uploadedByRole: user.role,
  }));

// LIST (scoped by role)
router.get('/', async (req, res) => {
  const q = { ...truckerScope(req.user) };
  if (req.query.search) q.$or = [{ name: new RegExp(req.query.search, 'i') }, { companyName: new RegExp(req.query.search, 'i') }];
  const list = await Trucker.find(q).populate('dispatcher', 'name').populate('createdBy', 'name').sort('-createdAt').lean();
  res.json(list.map((t) => ({ ...t, documentCount: t.documents.length })));
});

router.get('/:id', async (req, res) => {
  const t = await getTruckerFor(req.user, req.params.id);
  if (!t) return res.status(404).json({ message: 'Trucker not found' });
  await t.populate('dispatcher', 'name');
  res.json(t);
});

// CREATE (sales/admin) — min 5 docs for sales
router.post('/', allow('sales', 'admin'), upload.array('documents', 15), async (req, res) => {
  const b = req.body;
  if (req.user.role === 'sales' && (req.files || []).length < 5)
    return res.status(400).json({ message: 'Please upload at least 5 documents' });
  const t = await Trucker.create({
    name: b.name, companyName: b.companyName, phone: b.phone, address: b.address, email: b.email,
    dispatchPercentage: Number(b.dispatchPercentage),
    invoicePrefix: (b.invoicePrefix || initials(b.companyName)).toUpperCase(),
    createdBy: req.user._id,
    documents: pickDocs(req.files, b.labels, req.user),
  });
  res.status(201).json(t);
});

// EDIT details (admin all, sales own). Dispatchers never.
router.put('/:id', allow('sales', 'admin'), async (req, res) => {
  const t = await getTruckerFor(req.user, req.params.id);
  if (!t) return res.status(404).json({ message: 'Trucker not found' });
  ['name', 'companyName', 'phone', 'address', 'email', 'dispatchPercentage', 'invoicePrefix'].forEach((k) => {
    if (req.body[k] !== undefined) t[k] = req.body[k];
  });
  await t.save();
  res.json(t);
});

// ASSIGN dispatcher (admin only)
router.put('/:id/assign', allow('admin'), async (req, res) => {
  const { dispatcherId } = req.body;
  if (dispatcherId) {
    const d = await User.findOne({ _id: dispatcherId, role: 'dispatcher', active: true });
    if (!d) return res.status(400).json({ message: 'Invalid dispatcher' });
  }
  const t = await Trucker.findByIdAndUpdate(req.params.id, { dispatcher: dispatcherId || null }, { new: true }).populate('dispatcher', 'name');
  req.app.get('io').emit('truckers:changed');
  res.json(t);
});

// ADD more documents (admin, sales own, dispatcher assigned)
router.post('/:id/documents', upload.array('documents', 15), async (req, res) => {
  const t = await getTruckerFor(req.user, req.params.id);
  if (!t) return res.status(404).json({ message: 'Trucker not found' });
  t.documents.push(...pickDocs(req.files, req.body.labels, req.user));
  await t.save();
  res.status(201).json(t.documents);
});

// VIEW / DOWNLOAD a document (token via header or ?token=)
router.get('/:id/documents/:docId', async (req, res) => {
  const t = await getTruckerFor(req.user, req.params.id);
  const d = t && t.documents.id(req.params.docId);
  if (!d) return res.status(404).json({ message: 'Document not found' });
  const file = path.join(UPLOAD_DIR, d.filename);
  if (!fs.existsSync(file)) return res.status(404).json({ message: 'File missing on server' });
  res.setHeader('Content-Type', d.mimeType);
  res.setHeader('Content-Disposition', `${req.query.download ? 'attachment' : 'inline'}; filename="${encodeURIComponent(d.originalName)}"`);
  fs.createReadStream(file).pipe(res);
});

router.delete('/:id/documents/:docId', allow('admin'), async (req, res) => {
  const t = await Trucker.findById(req.params.id);
  const d = t && t.documents.id(req.params.docId);
  if (!d) return res.status(404).json({ message: 'Not found' });
  fs.rmSync(path.join(UPLOAD_DIR, d.filename), { force: true });
  d.deleteOne();
  await t.save();
  res.json({ ok: true });
});

module.exports = router;
