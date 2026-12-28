const mongoose = require('mongoose');

const schema = new mongoose.Schema({
  username: { type: String, required: true, unique: true },
  password: { type: String, required: true }, // bcrypt hash
  passwordChangedAt: { type: Date },
  // Password reset state. Kept here, not in memory, so limits survive restarts.
  reset: {
    otpHash:     { type: String },
    expiresAt:   { type: Date },
    attempts:    { type: Number },
    sentAt:      { type: Date },
    dayStart:    { type: Date },   // start of the current 24h window
    sentToday:   { type: Number }, // OTPs sent in that window
    tokenId:     { type: String }, // id of the one reset token that may still be used
  },
});

module.exports = mongoose.model('Admin', schema);
