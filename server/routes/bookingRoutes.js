const express = require('express');
const { requireAdmin } = require('../middleware/auth');
const { publicFormLimit } = require('../middleware/limits');
const router = express.Router();
const bookingController = require('../controllers/bookingController');

router.get('/', requireAdmin, bookingController.getAllBookings);
router.post('/', publicFormLimit, bookingController.createBooking);
router.patch('/:id', requireAdmin, bookingController.updateBookingStatus);
router.delete('/:id', requireAdmin, bookingController.deleteBooking);

module.exports = router;
