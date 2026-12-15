const mongoose = require('mongoose');
const { Schema } = mongoose;

const User = mongoose.model('User', new Schema({
  name: { type: String, required: true, trim: true },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  password: { type: String, required: true },
  role: { type: String, enum: ['admin', 'sales', 'dispatcher'], required: true },
  active: { type: Boolean, default: true },
}, { timestamps: true }));

const docSchema = new Schema({
  label: { type: String, default: 'Document' },
  originalName: String,
  mimeType: String,
  size: Number,
  filename: String, // stored file name on disk
  uploadedBy: { type: Schema.Types.ObjectId, ref: 'User' },
  uploadedByRole: String,
}, { timestamps: true });

const Trucker = mongoose.model('Trucker', new Schema({
  name: { type: String, required: true, trim: true },
  companyName: { type: String, required: true, trim: true },
  phone: { type: String, required: true },
  address: { type: String, required: true },
  email: { type: String, required: true, lowercase: true },
  dispatchPercentage: { type: Number, required: true, min: 0, max: 100 },
  invoicePrefix: { type: String, uppercase: true, trim: true },
  createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  dispatcher: { type: Schema.Types.ObjectId, ref: 'User', default: null },
  documents: [docSchema],
}, { timestamps: true }));

const Load = mongoose.model('Load', new Schema({
  date: { type: Date, required: true, index: true },
  trucker: { type: Schema.Types.ObjectId, ref: 'Trucker', required: true, index: true },
  dispatcher: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  loadNumber: { type: String, required: true, trim: true },
  origin: { type: String, required: true, trim: true },
  destination: { type: String, required: true, trim: true },
  amount: { type: Number, required: true, min: 0 },
  percentage: { type: Number, required: true, min: 0, max: 100 },
  fee: { type: Number, required: true, min: 0 },
  invoice: { type: Schema.Types.ObjectId, ref: 'Invoice', default: null },
}, { timestamps: true }));

const Invoice = mongoose.model('Invoice', new Schema({
  invoiceNumber: { type: String, required: true, unique: true },
  trucker: { type: Schema.Types.ObjectId, ref: 'Trucker', required: true, index: true },
  truckerName: String,
  companyName: String,
  address: String,
  phone: String,
  issueDate: Date,
  dueDate: Date,
  lines: [{
    loadId: { type: Schema.Types.ObjectId, ref: 'Load' },
    loadNumber: String, origin: String, destination: String,
    amount: Number, percentage: Number, fee: Number,
  }],
  subtotal: Number,
  dispatchDue: Number,
  total: Number,
  pdfFile: String,
  pages: Number,
  showSummary: { type: Boolean, default: false },
  createdBy: { type: Schema.Types.ObjectId, ref: 'User' },
}, { timestamps: true }));

const Counter = mongoose.model('Counter', new Schema({
  _id: String, seq: { type: Number, default: 0 },
}));

module.exports = { User, Trucker, Load, Invoice, Counter };
