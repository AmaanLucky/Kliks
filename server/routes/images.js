const express = require('express');
const router = express.Router();
const images = require('../controllers/imageController');
const stats = require('../controllers/statsController');
const profile = require('../controllers/profileController');
const authCtrl = require('../controllers/authController');
const auth = require('../middleware/auth');
const limit = require('../middleware/rateLimit');
const { wrap } = require('../middleware/errors');

router.post('/auth/login', limit.login, wrap(authCtrl.login));
router.post('/auth/forgot-password', limit.forgotPassword, wrap(authCtrl.forgotPassword));
router.post('/auth/verify-otp', limit.verifyOtp, wrap(authCtrl.verifyOtp));
router.post('/auth/reset-password', limit.resetPassword, wrap(authCtrl.resetPassword));
router.post('/auth/logout', wrap(authCtrl.logout));

router.get('/images', wrap(images.getImages));
router.put('/images/order', auth, wrap(images.reorderImages)); // keep above /images/:id
router.get('/images/:id', wrap(images.getImage));
router.patch('/images/:id', auth, wrap(images.updateImage));
router.delete('/images/:id', auth, wrap(images.deleteImage));

router.post('/images/:id/like', limit.like, wrap(stats.like));
router.get('/likes/live', limit.view, wrap(stats.live));
router.post('/images/:id/view', limit.view, wrap(stats.view));
router.post('/visit', limit.view, wrap(stats.visit));
router.get('/stats', auth, wrap(stats.getStats));

router.get('/profile', wrap(profile.getProfile));
router.put('/profile', auth, images.upload, wrap(profile.updateProfile));
router.post('/upload', auth, images.upload, wrap(images.uploadImage));

module.exports = router;
