const express = require('express');
const { requireAdmin } = require('../middleware/auth');
const router = express.Router();
const packageController = require('../controllers/packageController');

router.get('/', packageController.getAllPackages);
router.get('/:id', packageController.getPackageById);
router.post('/', requireAdmin, packageController.createPackage);
router.put('/:id', requireAdmin, packageController.updatePackage);
router.delete('/:id', requireAdmin, packageController.deletePackage);

module.exports = router;
