const express = require('express');
const { publicFormLimit } = require('../middleware/limits');
const router = express.Router();
const reviewController = require('../controllers/reviewController');

router.get('/', reviewController.getAllReviews);
router.post('/', publicFormLimit, reviewController.createReview);

module.exports = router;
