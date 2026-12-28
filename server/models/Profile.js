const { Schema, model } = require('mongoose');

// The About section photo. There is only ever one record.
const ProfileSchema = new Schema({
  _id:      { type: String, default: 'profile' },
  imageUrl: { type: String, required: true },
  fileId:   { type: String, default: '' }, // ImageKit fileId for deletion
});

module.exports = model('Profile', ProfileSchema);
