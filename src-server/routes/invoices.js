import { Router } from 'express';
import { SELLER } from '../constants/seller.js';
import { verifyAdmin } from '../middleware/auth.js';
import { requireDatabase } from '../config/database.js';
import {
  createInvoice,
  listInvoices,
  getInvoice,
  exportInvoiceExcel,
  setInvoiceTestArchive,
} from '../controllers/invoiceController.js';

const router = Router();

// Authenticate before attempting a database connection.
router.use(verifyAdmin);
router.get('/seller-profile', (_req, res) => {
  const { name, gstin, address, stateCode, tagline, email, phone } = SELLER;
  res.set('Cache-Control', 'no-store');
  res.json({ seller: { name, gstin, address, stateCode, tagline, email, phone } });
});
router.use(requireDatabase);
router.get('/',          listInvoices);
router.post('/',         createInvoice);
router.get('/:id/excel', exportInvoiceExcel);
router.patch('/:id/test-archive', setInvoiceTestArchive);
router.get('/:id',       getInvoice);

export default router;
