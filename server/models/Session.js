const mongoose = require('mongoose');

const schema = new mongoose.Schema({
  adminId: { type: mongoose.Schema.Types.ObjectId, ref: 'Admin', required: true },
  valid: { type: Boolean, default: true },
  ip: { type: String },
  userAgent: { type: String },
  createdAt: { type: Date, default: Date.now, expires: '7d' }, // MongoDB deletes the record (it holds an IP) after 7 days
  lastSeenAt: { type: Date, default: Date.now },
});

module.exports = mongoose.model('Session', schema);
