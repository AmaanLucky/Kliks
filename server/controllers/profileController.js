const Profile = require('../models/Profile');
const imagekit = require('../utils/imagekit');
const rebuildSite = require('../utils/rebuildSite');
const { storeImage } = require('../utils/storeImage');

// GET /api/profile — src is null until a photo has been uploaded
exports.getProfile = async (req, res) => {
  const doc = await Profile.findById('profile').lean();
  res.json({ src: doc?.imageUrl ?? null });
};

// PUT /api/profile  (requires auth + multer middleware)
exports.updateProfile = async (req, res) => {
  const { stored, status, error } = await storeImage(req.file, '/KliksImages/profile');
  if (error) return res.status(status).json({ error });

  const previous = await Profile.findOneAndUpdate(
    { _id: 'profile' },
    { imageUrl: stored.url, fileId: stored.fileId },
    { upsert: true }
  );

  if (previous?.fileId) {
    try {
      await imagekit.deleteFile(previous.fileId);
    } catch (err) {
      console.error('ImageKit delete failed:', err.message);
    }
  }
  rebuildSite();
  res.json({ src: stored.url });
};
