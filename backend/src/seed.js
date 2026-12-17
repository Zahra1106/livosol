require('dotenv').config();

require('dns').setServers(['8.8.8.8', '1.1.1.1']);
const mongoose = require('mongoose');

const bcrypt = require('bcryptjs');
const { User } = require('./models');

const users = [
  { name: 'Admin', email: 'admin@livosol.com', role: 'admin' },
  { name: 'Sales Manager', email: 'sales@livosol.com', role: 'sales' },
  { name: 'Dispatcher 1', email: 'dispatcher1@livosol.com', role: 'dispatcher' },
  { name: 'Dispatcher 2', email: 'dispatcher2@livosol.com', role: 'dispatcher' },
  { name: 'Dispatcher 3', email: 'dispatcher3@livosol.com', role: 'dispatcher' },
];
(async () => {
  await mongoose.connect(process.env.MONGO_URI);
  const pass = process.env.SEED_PASSWORD || 'ChangeMe@123';
  for (const u of users) {
    if (!(await User.findOne({ email: u.email }))) {
      await User.create({ ...u, password: await bcrypt.hash(pass, 12) });
      console.log('created', u.email);
    }
  }
  console.log('Default password:', pass, '(change after first login!)');
  process.exit(0);
})();
