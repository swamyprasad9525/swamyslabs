import { Router } from 'express';
import multer from 'multer';
import DirectoryContact from '../models/DirectoryContact.js';
import { parseContact } from '../services/customerContact.js';
import Invoice from '../models/Invoice.js';
import InvoiceCustomer from '../models/InvoiceCustomer.js';
import HistoricalInvoice from '../models/HistoricalInvoice.js';
import ExportDraft from '../models/ExportDraft.js';
import { verifyAdmin } from '../middleware/auth.js';
import { requireDatabase } from '../config/database.js';
import { escapeRegex } from '../utils/security.js';
import {
  activeInvoiceFilter, collectInvoiceCustomers, validateCustomerNames,
  validateHistoricalInvoice, previewHistoricalWorkbook,
} from '../services/businessRecords.js';

const router = Router();
router.use((_req, res, next) => { res.set('Cache-Control', 'no-store'); next(); });
router.use(verifyAdmin);
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 1024 * 1024, files: 1, fields: 0 } });

// Preview only. No source file or personal contact details are stored.
router.post('/invoice-preview', upload.single('file'), async (req, res) => {
  if (!req.file || !/\.xlsx$/i.test(req.file.originalname)) return res.status(400).json({ error: 'Choose an XLSX invoice workbook.' });
  try { return res.json({ preview: await previewHistoricalWorkbook(req.file.buffer) }); }
  catch { return res.status(400).json({ error: 'Unable to read the original GST workbook. You may enter the details manually.' }); }
});
router.use(requireDatabase);
async function invoiceCustomers() {
  const [archive, issued, imported] = await Promise.all([
    InvoiceCustomer.distinct('name'),
    Invoice.distinct('buyer.name', activeInvoiceFilter),
    HistoricalInvoice.distinct('buyerName'),
  ]);
  return collectInvoiceCustomers(archive, issued, imported);
}
const fail = (res) => res.status(500).json({ error: 'Business records are temporarily unavailable.' });

const conflict = (res) => res.status(409).json({ error: 'Contact changed. Refresh and check the latest details.' });

router.put('/customers/contact', async (req, res) => {
  const { name, revision } = req.body || {};
  const fields = parseContact(req.body);
  if (!fields || typeof name !== 'string' || !Number.isSafeInteger(revision) || revision < 0) {
    return res.status(400).json({ error: 'Check the phone number and email address.' });
  }
  try {
    if (!(await invoiceCustomers()).some(row => row.name === name)) {
      return res.status(404).json({ error: 'Customer unavailable. Refresh the directory.' });
    }
    const saved = await DirectoryContact.findOneAndUpdate(
      { _id: name, revision }, { $set: fields, $inc: { revision: 1 } },
      { upsert: revision === 0, new: true }
    );
    if (!saved) return conflict(res);
    return res.json({ ...fields, revision: saved.revision });
  } catch (error) { return error?.code === 11000 ? conflict(res) : fail(res); }
});

router.get('/customers', async (req, res) => {
  try {
    const [customers, contacts, buyers] = await Promise.all([
      invoiceCustomers(), DirectoryContact.find().lean(),
      Invoice.find(activeInvoiceFilter, 'buyer.name buyer.phone buyer.email').sort({ createdAt: -1 }).lean(),
    ]);
    const directory = new Map(contacts.map(c => [c._id, { phone: c.phone, email: c.email, revision: c.revision }]));
    for (const { buyer } of buyers) {
      if (!buyer || directory.has(buyer.name)) continue;
      const phone = parseContact({ phone: buyer.phone, email: '' })?.phone || '';
      const email = parseContact({ phone: '', email: buyer.email })?.email || '';
      if (phone || email) directory.set(buyer.name, { phone, email, revision: 0 });
    }
    for (const row of customers) Object.assign(row, directory.get(row.name));
    const query = String(req.query.search || '').slice(0, 160).toLowerCase();
    return res.json({ customers: customers.filter((row) => row.name.toLowerCase().includes(query)), total: customers.length });
  } catch { return fail(res); }
});
router.post('/customers/import', async (req, res) => {
  const parsed = validateCustomerNames(req.body);
  if (parsed.error) return res.status(400).json({ error: parsed.error });
  try {
    const outcome = await InvoiceCustomer.bulkWrite(parsed.records.map(({ _id, name }) => ({
      updateOne: { filter: { _id }, update: { $setOnInsert: { name } }, upsert: true },
    })), { ordered: false, timestamps: false });
    return res.status(201).json({ added: outcome.upsertedCount, alreadyPresent: parsed.records.length - outcome.upsertedCount });
  } catch { return fail(res); }
});

router.get('/historical-invoices', async (req, res) => {
  try {
    const query = String(req.query.search || '').slice(0, 120);
    const page = Math.min(10000, Math.max(1, Math.trunc(Number(req.query.page) || 1)));
    const filter = query ? { $or: [{ invoiceNumber: { $regex: escapeRegex(query), $options: 'i' } }, { buyerName: { $regex: escapeRegex(query), $options: 'i' } }] } : {};
    const [records, total] = await Promise.all([
      HistoricalInvoice.find(filter).sort({ invoiceDate: -1, _id: 1 }).skip((page - 1) * 20).limit(20).lean(),
      HistoricalInvoice.countDocuments(filter),
    ]);
    return res.json({ records, total, page, pages: Math.max(1, Math.ceil(total / 20)) });
  } catch { return fail(res); }
});
router.post('/historical-invoices', async (req, res) => {
  const parsed = validateHistoricalInvoice(req.body);
  if (parsed.error) return res.status(400).json({ error: parsed.error });
  try {
    const { invoiceNumber } = parsed.record;
    if (await Invoice.exists({ invoiceNumber: { $regex: `^${escapeRegex(invoiceNumber)}$`, $options: 'i' } })) {
      return res.status(409).json({ error: 'This invoice number already exists in the issued GST register. No record was changed.' });
    }
    await HistoricalInvoice.create(parsed.record);
    return res.status(201).json({ success: true });
  } catch (error) {
    if (error?.code === 11000) return res.status(409).json({ error: 'This historical invoice already exists. No record was changed.' });
    return fail(res);
  }
});
router.get('/overview', async (_req, res) => {
  try {
    const [issued, imported, customers, drafts, months] = await Promise.all([
      Invoice.aggregate([{ $match: activeInvoiceFilter }, { $group: { _id: null, count: { $sum: 1 }, billed: { $sum: '$grandTotal' } } }]),
      HistoricalInvoice.countDocuments(),
      invoiceCustomers(),
      ExportDraft.countDocuments(),
      Invoice.aggregate([{ $match: activeInvoiceFilter }, { $group: {
        _id: { $dateToString: { format: '%Y-%m', date: '$invoiceDate', timezone: 'Asia/Kolkata' } }, count: { $sum: 1 },
      } }, { $sort: { _id: 1 } }]),
    ]);
    return res.json({ issued: issued[0]?.count || 0, billed: issued[0]?.billed || 0, imported,
      customers: customers.length, drafts, months: months.map(({ _id, count }) => ({ month: _id, count })) });
  } catch { return fail(res); }
});
export default router;
