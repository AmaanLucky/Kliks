const multer = require('multer');

// Express 4 does not catch rejected promises; without this one bad request kills the process.
exports.wrap = fn => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

exports.notFound = (req, res) => res.status(404).json({ error: 'Not found' });

exports.errorHandler = (err, req, res, next) => {
  if (res.headersSent) return next(err);

  if (err instanceof multer.MulterError) {
    if (err.code === 'LIMIT_FILE_SIZE') return res.status(413).json({ error: 'Image is too large. The limit is 25 MB.' });
    return res.status(400).json({ error: 'Upload one image in the "image" field.' });
  }
  if (err.status === 413) return res.status(413).json({ error: 'Request is too large.' });
  // malformed JSON, broken multipart, bad URL encoding
  if (err.status >= 400 && err.status < 500) {
    return res.status(400).json({ error: 'Invalid request.' });
  }

  console.error(`${req.method} ${req.path} failed:`, err);
  res.status(500).json({ error: 'Something went wrong. Please try again.' });
};
