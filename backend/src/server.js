require('dotenv').config();
require('dns').setServers(['8.8.8.8', '1.1.1.1']);
require('./asyncPatch');
const express = require('express');
const http = require('http');
const path = require('path');
const fs = require('fs');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const compression = require('compression');
const mongoose = require('mongoose');
const jwt = require('jsonwebtoken');
const { Server } = require('socket.io');

if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 16) { console.error('Set a strong JWT_SECRET in .env'); process.exit(1); }
['uploads', 'storage/invoices'].forEach((d) => fs.mkdirSync(path.join(__dirname, '..', d), { recursive: true }));

const app = express();
const server = http.createServer(app);
const origin = process.env.CLIENT_URL
  ? process.env.CLIENT_URL.split(',').map((s) => s.trim().replace(/\/+$/, ''))
  : true;
const io = new Server(server, { cors: { origin } });
app.set('io', io);
app.set('trust proxy', 1);

// Socket auth: only logged-in users receive realtime events
io.use((socket, next) => {
  try { jwt.verify(socket.handshake.auth.token, process.env.JWT_SECRET); next(); } catch { next(new Error('unauthorized')); }
});

app.use(helmet({ crossOriginResourcePolicy: false, contentSecurityPolicy: false }));
app.use(cors({ origin }));
app.use(compression());
app.use(express.json({ limit: '1mb' }));
if (process.env.NODE_ENV !== 'test') app.use(morgan('tiny'));

app.use('/api/auth', require('./routes/auth'));
app.use('/api/users', require('./routes/users'));
app.use('/api/truckers', require('./routes/truckers'));
app.use('/api/loads', require('./routes/loads'));
app.use('/api/invoices', require('./routes/invoices'));
app.get('/api/health', (req, res) => res.json({ ok: true }));

// Serve built React app in production (single deployable)
const dist = path.join(__dirname, '../../frontend/dist');
if (fs.existsSync(dist)) {
  app.use(express.static(dist));
  app.get(/^(?!\/api|\/socket\.io).*/, (req, res) => res.sendFile(path.join(dist, 'index.html')));
}

app.use((err, req, res, next) => {
  console.error(err);
  const bad = ['ValidationError', 'MulterError', 'CastError'].includes(err.name);
  res.status(err.status || (bad ? 400 : 500)).json({ message: err.message || 'Server error' });
});
process.on('unhandledRejection', (e) => console.error('unhandledRejection', e));

mongoose.connect(process.env.MONGO_URI).then(() => {
  const port = process.env.PORT || 5000;
  server.listen(port, () => console.log('Livosol ERP running on :' + port));
}).catch((e) => { console.error('MongoDB connection failed', e.message); process.exit(1); });