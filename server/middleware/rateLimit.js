const { rateLimit, ipKeyGenerator } = require('express-rate-limit');
const clientIp = require('../utils/clientIp');

const limiter = (minutes, limit, options) => rateLimit({
  windowMs: minutes * 60 * 1000,
  limit,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: req => ipKeyGenerator(clientIp(req)),
  message: { error: 'Too many attempts. Please try again later.' },
  ...options,
});

exports.login = limiter(15, 10, { skipSuccessfulRequests: true });
exports.forgotPassword = limiter(60, 5);
exports.verifyOtp = limiter(15, 10);
exports.resetPassword = limiter(15, 10);
// Generous, because a mobile network can put many visitors behind one address.
exports.like = limiter(10, 150);
exports.view = limiter(10, 600);
