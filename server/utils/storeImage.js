const imagekit = require('./imagekit');
const { detectType, safeFileName } = require('./imageFile');

// Check an uploaded file and send it to ImageKit. Returns { stored } or { status, error }.
exports.storeImage = async (file, folder) => {
  if (!file) return { status: 400, error: 'No file provided' };
  const type = detectType(file.buffer);
  if (!type) return { status: 400, error: 'Only JPEG, PNG, WebP, AVIF and HEIC images are allowed' };

  try {
    const stored = await imagekit.upload({
      file: file.buffer,
      fileName: safeFileName(file.originalname, type),
      folder,
      responseFields: ['metadata'],
    });
    return { stored };
  } catch (err) {
    console.error('ImageKit upload failed:', err.message);
    return { status: 502, error: 'Image storage is not responding. Please try again.' };
  }
};
