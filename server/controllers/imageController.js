const multer = require('multer');
const Image = require('../models/Image');
const Like = require('../models/Like');
const DailyCount = require('../models/DailyCount');
const imagekit = require('../utils/imagekit');
const isId = require('../utils/isId');
const rebuildSite = require('../utils/rebuildSite');
const { readCamera, readSize } = require('../utils/imageFile');
const { storeImage } = require('../utils/storeImage');

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 25 * 1024 * 1024, files: 1, fields: 10, fieldSize: 10 * 1024 },
});
exports.upload = (req, res, next) => upload.single('image')(req, res, err => {
  if (err && !(err instanceof multer.MulterError)) err.status = 400; // broken multipart body
  next(err);
});

const PAGE_SIZE = 20;
const MAX_PAGE_SIZE = 100;
const MAX_TEXT = 200;

const toJson = (doc, likes = 0) => ({
  id:        doc._id,
  src:       doc.imageUrl,
  title:     doc.title,
  createdAt: doc.createdAt,
  category:  doc.category ?? null, // null = never set (older photos)
  location:  doc.location ?? null,
  featured:  doc.featured ?? null,
  order:     doc.order ?? 0,
  width:     doc.width ?? null,
  height:    doc.height ?? null,
  camera:    doc.camera ?? null,
  coords:    doc.coords ?? null,
  likes,
});

// Check the editable fields that are present. Returns { fields } or { error }.
const readFields = body => {
  const fields = {};
  if (body.title !== undefined) {
    if (typeof body.title !== 'string' || !body.title.trim()) return { error: 'Title is required' };
    fields.title = body.title.trim();
  }
  if (body.category !== undefined) {
    if (!Image.CATEGORIES.includes(body.category)) return { error: 'Unknown category' };
    fields.category = body.category;
  }
  if (body.location !== undefined) {
    if (typeof body.location !== 'string') return { error: 'Location must be text' };
    fields.location = body.location.trim();
  }
  if (body.featured !== undefined) {
    if (typeof body.featured !== 'boolean') return { error: 'Featured must be true or false' };
    fields.featured = body.featured;
  }
  if (body.coords !== undefined) { // null clears it
    const { lat, lng } = body.coords ?? {};
    if (body.coords !== null && !(Math.abs(lat) <= 90 && Math.abs(lng) <= 180 && typeof lat === 'number' && typeof lng === 'number')) {
      return { error: 'Map position must be a latitude and longitude' };
    }
    fields.coords = body.coords && { lat, lng };
  }
  if ((fields.title || '').length > MAX_TEXT || (fields.location || '').length > MAX_TEXT) {
    return { error: `Title and location can be up to ${MAX_TEXT} characters` };
  }
  return { fields };
};

// GET /api/images?page=1&limit=20
exports.getImages = async (req, res) => {
  const page = Math.min(1e6, Math.max(1, parseInt(req.query.page) || 1));
  const limit = Math.min(MAX_PAGE_SIZE, Math.max(1, parseInt(req.query.limit) || PAGE_SIZE));

  const [images, total, likes] = await Promise.all([
    Image.find().sort({ order: -1, createdAt: -1, _id: -1 }).skip((page - 1) * limit).limit(limit).lean(),
    Image.countDocuments(),
    Like.countByImage(),
  ]);

  res.json({ images: images.map(doc => toJson(doc, likes.get(String(doc._id)))), total, page, pages: Math.ceil(total / limit) });
};

// GET /api/images/:id
exports.getImage = async (req, res) => {
  const doc = isId(req.params.id) && await Image.findById(req.params.id).lean();
  if (!doc) return res.status(404).json({ error: 'Image not found' });
  res.json(toJson(doc, await Like.countDocuments({ image: doc._id })));
};

// POST /api/upload  (requires auth + multer middleware)
exports.uploadImage = async (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'No file provided' });

  const { title = '', category = '', location = '', featured = 'false', lat, lng } = req.body;
  const { fields, error } = readFields({
    title, category, location,
    featured: { true: true, false: false, '': false }[featured] ?? null,
    coords: lat && lng ? { lat: Number(lat), lng: Number(lng) } : null,
  });
  if (error) return res.status(400).json({ error });

  const { stored, status, error: storeError } = await storeImage(req.file, '/KliksImages');
  if (storeError) return res.status(status).json({ error: storeError });

  // one above the current highest, so a new photo comes first even after a reorder
  const top = await Image.findOne().sort({ order: -1 }).select('order').lean();

  const doc = await Image.create({
    ...fields,
    imageUrl: stored.url,
    fileId:   stored.fileId,
    order:    (top?.order ?? 0) + 1,
    ...readSize(stored),
    camera:   readCamera(stored.metadata),
  });

  rebuildSite();
  res.status(201).json(toJson(doc));
};

// PATCH /api/images/:id  (requires auth)
exports.updateImage = async (req, res) => {
  const { fields, error } = readFields(req.body);
  if (error) return res.status(400).json({ error });
  if (!Object.keys(fields).length) return res.status(400).json({ error: 'Nothing to update' });

  const doc = isId(req.params.id) && await Image.findByIdAndUpdate(req.params.id, { $set: fields }, { new: true }).lean();
  if (!doc) return res.status(404).json({ error: 'Image not found' });
  rebuildSite();
  res.json(toJson(doc, await Like.countDocuments({ image: doc._id })));
};

// PUT /api/images/order  (requires auth) — ids is the full list in display order
exports.reorderImages = async (req, res) => {
  const { ids } = req.body;
  if (!Array.isArray(ids) || !ids.length || !ids.every(isId)) {
    return res.status(400).json({ error: 'ids must be a list of image ids' });
  }

  const wanted = new Set(ids.map(id => id.toLowerCase()));
  const existing = await Image.find().select('_id').lean();
  if (wanted.size !== ids.length || existing.length !== ids.length || !existing.every(doc => wanted.has(String(doc._id)))) {
    return res.status(400).json({ error: 'The photo list has changed. Reload the page and try again.' });
  }

  await Image.bulkWrite(ids.map((id, i) => ({
    updateOne: { filter: { _id: id }, update: { $set: { order: ids.length - i } } },
  })));
  rebuildSite();
  res.json({ message: 'Order saved' });
};

// DELETE /api/images/:id  (requires auth)
exports.deleteImage = async (req, res) => {
  const doc = isId(req.params.id) && await Image.findById(req.params.id);
  if (!doc) return res.status(404).json({ error: 'Image not found' });

  if (doc.fileId) {
    try {
      await imagekit.deleteFile(doc.fileId);
    } catch (err) {
      console.error('ImageKit delete failed:', err.message);
    }
  }

  await doc.deleteOne();
  await Promise.all([Like.deleteMany({ image: doc._id }), DailyCount.deleteMany({ image: doc._id })]);
  rebuildSite();
  res.json({ message: 'Deleted successfully' });
};
