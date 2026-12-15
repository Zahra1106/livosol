const router = require('express').Router();
const bcrypt = require('bcryptjs');
const { User } = require('../models');
const { auth, allow } = require('../middleware/auth');

router.use(auth);

// Dispatcher list is needed by admin (assignment dropdown)
router.get('/', allow('admin'), async (req, res) => {
  const filter = req.query.role ? { role: req.query.role } : {};
  res.json(await User.find(filter).select('-password').sort('name'));
});

router.post('/', allow('admin'), async (req, res) => {
  const { name, email, password, role } = req.body;
  if (!name || !email || !password || password.length < 8 || !['admin', 'sales', 'dispatcher'].includes(role))
    return res.status(400).json({ message: 'name, email, role and password (min 8) required' });
  if (await User.findOne({ email: email.toLowerCase() })) return res.status(409).json({ message: 'Email already exists' });
  const u = await User.create({ name, email, role, password: await bcrypt.hash(password, 12) });
  res.status(201).json({ id: u._id, name: u.name, email: u.email, role: u.role });
});

router.put('/:id', allow('admin'), async (req, res) => {
  const upd = {};
  if (req.body.name) upd.name = req.body.name;
  if (typeof req.body.active === 'boolean') upd.active = req.body.active;
  if (req.body.password) {
    if (req.body.password.length < 8) return res.status(400).json({ message: 'Min 8 characters' });
    upd.password = await bcrypt.hash(req.body.password, 12);
  }
  const u = await User.findByIdAndUpdate(req.params.id, upd, { new: true }).select('-password');
  res.json(u);
});

module.exports = router;
