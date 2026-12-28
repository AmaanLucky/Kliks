const { Schema, model } = require('mongoose');

// _id is a hash of the photo and the visitor's random id, so one visitor counts once per
// photo, and nobody can read from the database which photos the same person liked.
const LikeSchema = new Schema({
  _id:   { type: String, required: true },
  image: { type: Schema.Types.ObjectId, ref: 'Image', required: true, index: true },
});

// Counted from the records each time, so the number can never drift away from them.
LikeSchema.statics.countByImage = async function () {
  const rows = await this.aggregate([{ $group: { _id: '$image', count: { $sum: 1 } } }]);
  return new Map(rows.map(row => [String(row._id), row.count]));
};

module.exports = model('Like', LikeSchema);
