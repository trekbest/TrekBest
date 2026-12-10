const express = require('express');
const { requireAdmin } = require('../middleware/auth');
const router = express.Router();
const statsController = require('../controllers/statsController');

router.get('/', requireAdmin, statsController.getDashboardStats);

module.exports = router;
