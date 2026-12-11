const express = require('express');

const authController = require('../controllers/authController');
const { requireAuth } = require('../middlewares/auth');
const { validateSignup, validateLogin } = require('../middlewares/validate');
const { signupLimiter, loginLimiter } = require('../middlewares/rateLimiter');

const router = express.Router();

// Order: rate limit -> validate input -> controller
router.post('/signup', signupLimiter, validateSignup, authController.signup);
router.post('/login', loginLimiter, validateLogin, authController.login);

// Protected: need "Authorization: Bearer <token>"
router.post('/logout', requireAuth, authController.logout);
router.get('/me', requireAuth, authController.me);

module.exports = router;
