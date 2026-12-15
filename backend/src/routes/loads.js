const router = require('express').Router();
const { Load } = require('../models');
const { auth, allow, truckerScope, getTruckerFor } = require('../middleware/auth');
const { Trucker } = require('../models');

router.use(auth, allow('admin', 'dispatcher'));

const round2 = (n) => Math.round((Number(n) + Number.EPSILON) * 100) / 100;
const dayStart = (s) => new Date(s + 'T00:00:00.000Z');
const dayEnd = (s) => new Date(s + 'T23:59:59.999Z');

async function scopedTruckerIds(user) {
  if (user.role === 'admin') return null; // all
  return (await Trucker.find(truckerScope(user)).select('_id')).map((t) => t._id);
}

// LIST with filters: ?truckerId=&from=YYYY-MM-DD&to=YYYY-MM-DD&invoiced=false
router.get('/', async (req, res) => {
  const q = {};
  const ids = await scopedTruckerIds(req.user);
  if (ids) q.trucker = { $in: ids };
  if (req.query.truckerId) {
    if (ids && !ids.some((i) => String(i) === req.query.truckerId)) return res.json([]);
    q.trucker = req.query.truckerId;
  }
  if (req.query.from || req.query.to) {
    q.date = {};
    if (req.query.from) q.date.$gte = dayStart(req.query.from);
    if (req.query.to) q.date.$lte = dayEnd(req.query.to);
  }
  if (req.query.invoiced === 'false') q.invoice = null;
  const loads = await Load.find(q).populate('trucker', 'name companyName').populate('dispatcher', 'name').sort('-date -createdAt');
  res.json(loads);
});

function readBody(b, trucker) {
  const amount = Number(b.amount);
  const percentage = b.percentage === '' || b.percentage == null ? trucker.dispatchPercentage : Number(b.percentage);
  return {
    date: new Date(b.date), loadNumber: b.loadNumber, origin: b.origin, destination: b.destination,
    amount, percentage, fee: round2((amount * percentage) / 100),
  };
}

router.post('/', async (req, res) => {
  const t = await getTruckerFor(req.user, req.body.truckerId);
  if (!t) return res.status(403).json({ message: 'This trucker is not assigned to you' });
  if (!t.dispatcher && req.user.role === 'admin') { /* allowed: admin may add before assignment */ }
  const data = readBody(req.body, t);
  if (isNaN(data.date) || isNaN(data.amount)) return res.status(400).json({ message: 'Valid date and amount required' });
  const load = await Load.create({ ...data, trucker: t._id, dispatcher: t.dispatcher || req.user._id });
  req.app.get('io').emit('loads:changed', { id: load._id });
  res.status(201).json(load);
});

router.put('/:id', async (req, res) => {
  const load = await Load.findById(req.params.id);
  if (!load) return res.status(404).json({ message: 'Load not found' });
  const t = await getTruckerFor(req.user, load.trucker);
  if (!t) return res.status(403).json({ message: 'Not allowed' });
  if (load.invoice && req.user.role !== 'admin') return res.status(409).json({ message: 'Load already invoiced' });
  const merged = { ...load.toObject(), ...req.body };
  Object.assign(load, readBody(merged, t));
  await load.save();
  req.app.get('io').emit('loads:changed', { id: load._id });
  res.json(load);
});

router.delete('/:id', async (req, res) => {
  const load = await Load.findById(req.params.id);
  if (!load) return res.status(404).json({ message: 'Load not found' });
  if (!(await getTruckerFor(req.user, load.trucker))) return res.status(403).json({ message: 'Not allowed' });
  if (load.invoice) return res.status(409).json({ message: 'Load already invoiced' });
  await load.deleteOne();
  req.app.get('io').emit('loads:changed', { id: load._id });
  res.json({ ok: true });
});

module.exports = router;
