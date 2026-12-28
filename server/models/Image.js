const { Schema, model } = require('mongoose');

const CATEGORIES = ['skies', 'architecture', 'miniatures', 'railways', 'streets', 'nature', ''];

const ImageSchema = new Schema({
  title:     { type: String, required: true, trim: true },
  imageUrl:  { type: String, required: true },
  fileId:    { type: String, default: '' }, // ImageKit fileId for deletion
  createdAt: { type: Date, default: Date.now },
  // No defaults: older photos have none of these, and the API returns null for them
  category:  { type: String, enum: CATEGORIES },
  location:  { type: String, trim: true },
  featured:  { type: Boolean },
  order:     { type: Number, default: 0 }, // highest first
  width:     { type: Number },
  height:    { type: Number },
  coords: { // where it was taken, for the map
    type: new Schema({ lat: Number, lng: Number }, { _id: false }),
  },
  camera: {
    type: new Schema({
      make: String, model: String, aperture: String, shutter: String, iso: String, focalLength: String,
    }, { _id: false }),
  },
});

module.exports = model('Image', ImageSchema);
module.exports.CATEGORIES = CATEGORIES;
