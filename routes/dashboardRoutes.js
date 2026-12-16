const express = require('express');
const router = express.Router();
const requireAuth = require('../middleware/authMiddleware');
const requireRole = require('../middleware/roleMiddleware');
const dashboardController = require('../controllers/dashboardController');

// Semua route dashboard wajib login terlebih dahulu
router.get('/dashboard', requireAuth, dashboardController.redirectByRole);
router.get('/dashboard/admin', requireAuth, requireRole('Admin'), dashboardController.showAdminDashboard);
router.get('/dashboard/user', requireAuth, requireRole('User'), dashboardController.showUserDashboard);

module.exports = router;
