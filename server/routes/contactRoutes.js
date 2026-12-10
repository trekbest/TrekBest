const express = require('express');
const { requireAdmin } = require('../middleware/auth');
const { publicFormLimit } = require('../middleware/limits');
const router = express.Router();
const contactController = require('../controllers/contactController');

router.get('/', requireAdmin, contactController.getAllMessages);
router.post('/', publicFormLimit, contactController.createMessage);

module.exports = router;
