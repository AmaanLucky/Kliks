const { Schema, model } = require('mongoose');

// Totals per day only: nothing about who was looking is ever stored.
const DailyCountSchema = new Schema({
  day:   { type: String, required: true },                      // 2025-01-31, India time
  image: { type: Schema.Types.ObjectId, ref: 'Image', default: null }, // null = visits to the site
  count: { type: Number, default: 0 },
});
DailyCountSchema.index({ day: 1, image: 1 }, { unique: true });

module.exports = model('DailyCount', DailyCountSchema);
