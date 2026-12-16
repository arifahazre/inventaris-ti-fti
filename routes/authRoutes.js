const express = require('express');
const rateLimit = require('express-rate-limit');
const router = express.Router();
const authController = require('../controllers/authController');

// Batasi percobaan login hanya pada POST /login: maksimal 10 kali per 15 menit per IP
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  handler: (req, res) => {
    const oldUsername = req.body && typeof req.body.username === 'string'
      ? req.body.username.trim()
      : '';

    return res.status(429).render('auth/login', {
      title: 'Login',
      error: 'Terlalu banyak percobaan login. Coba lagi beberapa menit lagi.',
      oldUsername
    });
  }
});

router.get('/login', authController.showLogin);
router.post('/login', loginLimiter, authController.login);
router.post('/logout', authController.logout);

module.exports = router;
