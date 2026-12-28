const multer = require('multer');
const Image = require('../models/Image');
const imagekit = require('../utils/imagekit');
const { detectType, safeFileName, readCamera, readSize } = require('../utils/imageFile');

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

const isId = value => typeof value === 'string' && /^[0-9a-f]{24}$/i.test(value);

const toJson = doc => ({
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
  if ((fields.title || '').length > MAX_TEXT || (fields.location || '').length > MAX_TEXT) {
    return { error: `Title and location can be up to ${MAX_TEXT} characters` };
  }
  return { fields };
};

// GET /api/images?page=1&limit=20
exports.getImages = async (req, res) => {
  const page = Math.min(1e6, Math.max(1, parseInt(req.query.page) || 1));
  const limit = Math.min(MAX_PAGE_SIZE, Math.max(1, parseInt(req.query.limit) || PAGE_SIZE));

  const [images, total] = await Promise.all([
    Image.find().sort({ order: -1, createdAt: -1, _id: -1 }).skip((page - 1) * limit).limit(limit).lean(),
    Image.countDocuments(),
  ]);

  res.json({ images: images.map(toJson), total, page, pages: Math.ceil(total / limit) });
};

// GET /api/images/:id
exports.getImage = async (req, res) => {
  const doc = isId(req.params.id) && await Image.findById(req.params.id).lean();
  if (!doc) return res.status(404).json({ error: 'Image not found' });
  res.json(toJson(doc));
};

// POST /api/upload  (requires auth + multer middleware)
exports.uploadImage = async (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'No file provided' });

  const { title = '', category = '', location = '', featured = 'false' } = req.body;
  const { fields, error } = readFields({
    title, category, location,
    featured: { true: true, false: false, '': false }[featured] ?? null,
  });
  if (error) return res.status(400).json({ error });

  const type = detectType(req.file.buffer);
  if (!type) return res.status(400).json({ error: 'Only JPEG, PNG, WebP, AVIF and HEIC images are allowed' });

  let ikResponse;
  try {
    ikResponse = await imagekit.upload({
      file:   req.file.buffer,
      fileName: safeFileName(req.file.originalname, type),
      folder: '/KliksImages',
      responseFields: ['metadata'],
    });
  } catch (err) {
    console.error('ImageKit upload failed:', err.message);
    return res.status(502).json({ error: 'Image storage is not responding. Please try again.' });
  }

  // one above the current highest, so a new photo comes first even after a reorder
  const top = await Image.findOne().sort({ order: -1 }).select('order').lean();

  const doc = await Image.create({
    ...fields,
    imageUrl: ikResponse.url,
    fileId:   ikResponse.fileId,
    order:    (top?.order ?? 0) + 1,
    ...readSize(ikResponse),
    camera:   readCamera(ikResponse.metadata),
  });

  res.status(201).json(toJson(doc));
};

// PATCH /api/images/:id  (requires auth)
exports.updateImage = async (req, res) => {
  const { fields, error } = readFields(req.body);
  if (error) return res.status(400).json({ error });
  if (!Object.keys(fields).length) return res.status(400).json({ error: 'Nothing to update' });

  const doc = isId(req.params.id) && await Image.findByIdAndUpdate(req.params.id, { $set: fields }, { new: true }).lean();
  if (!doc) return res.status(404).json({ error: 'Image not found' });
  res.json(toJson(doc));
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
  res.json({ message: 'Deleted successfully' });
};
