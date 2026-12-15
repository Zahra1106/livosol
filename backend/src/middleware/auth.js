const jwt = require('jsonwebtoken');
const { User, Trucker } = require('../models');

const sign = (user) => jwt.sign({ id: user._id, role: user.role }, process.env.JWT_SECRET, { expiresIn: '12h' });

async function auth(req, res, next) {
  try {
    const h = req.headers.authorization || '';
    const token = h.startsWith('Bearer ') ? h.slice(7) : req.query.token; // query token only for file downloads
    if (!token) return res.status(401).json({ message: 'Login required' });
    const { id } = jwt.verify(token, process.env.JWT_SECRET);
    const user = await User.findById(id).select('-password');
    if (!user || !user.active) return res.status(401).json({ message: 'Account disabled' });
    req.user = user;
    next();
  } catch {
    res.status(401).json({ message: 'Invalid or expired session' });
  }
}

const allow = (...roles) => (req, res, next) =>
  roles.includes(req.user.role) ? next() : res.status(403).json({ message: 'Not allowed' });

// Role-based filter for which truckers a user may touch
function truckerScope(user) {
  if (user.role === 'admin') return {};
  if (user.role === 'sales') return { createdBy: user._id };
  return { dispatcher: user._id };
}

async function getTruckerFor(user, id) {
  return Trucker.findOne({ _id: id, ...truckerScope(user) });
}

module.exports = { sign, auth, allow, truckerScope, getTruckerFor };
