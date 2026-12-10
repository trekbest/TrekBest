const express = require('express');
const { requireAdmin } = require('../middleware/auth');
const router = express.Router();

// Every invoice route is admin-only.
router.use(requireAdmin);
const invoiceController = require('../controllers/invoiceController');

router.get('/', invoiceController.getAllInvoices);
router.get('/:id', invoiceController.getInvoiceById);
router.post('/', invoiceController.createInvoice);
router.post('/:id/email', invoiceController.sendEmailToClient);
router.put('/:id', invoiceController.updateInvoice);
router.delete('/:id', invoiceController.deleteInvoice);

module.exports = router;
