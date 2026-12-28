import { Router } from 'express';
import mongoose from 'mongoose';
import { exportLayoutFields } from '../../src/lib/exportLayoutFields.js';
import { exportSellerFields, EXPORT_SELLER_FIELDS } from '../../src/lib/invoiceSeller.js';
import { SELLER } from '../constants/seller.js';
import ExportDraft from '../models/ExportDraft.js';
import { verifyAdmin } from '../middleware/auth.js';
import { connectDB, requireDatabase } from '../config/database.js';
import {
  createExportArchiveReport, readExportArchiveReport, readSavedExportArchiveReport, saveExportArchiveReport, validateExportArchiveUpload,
} from '../services/exportArchiveReport.js';
import { computeDraftTotals, validateExportDraft } from '../services/exportDrafts.js';

const router = Router();
router.use((req, res, next) => { res.set('Cache-Control', 'no-store'); next(); });
router.use(verifyAdmin);

const exposeDraft = data => {
  const { __v: _version, ...draft } = typeof data.toObject === 'function' ? data.toObject() : data;
  const sellerDefaults = Object.keys(EXPORT_SELLER_FIELDS).some(key => draft[key]) ? {} : exportSellerFields(SELLER);
  return { ...draft, ...sellerDefaults, totals: computeDraftTotals(draft) };
};

const archiveReferenceFamilies = [
  { material: 'Tandur Yellow limestone', mentions: 64, examples: 'Calibrated paving, French Opus, cobbles and bullnose coping' },
  { material: 'Napa stone / slabs', mentions: 52, examples: 'Machine-cut slabs; recorded 15 mm and 22 mm examples' },
  { material: 'Tandur Grey limestone', mentions: 22, examples: 'Calibrated paving, cobbles and bullnose pieces' },
  { material: 'Black limestone (unspecified)', mentions: 18, examples: 'Mixed patterns and black antique formats; confirm identity' },
  { material: 'Kadapa / Cuddapah black limestone', mentions: 17, examples: 'Machine-cut pieces and French Opus paving' },
];

const archiveResponse = (report, reportSource) => ({
  families: archiveReferenceFamilies,
  documentsByMonth: report?.documentsByMonth || [],
  docsDated: report?.docsDated ?? null,
  reportSource,
});

router.get('/archive-summary', async (_req, res) => {
  try {
    await connectDB();
    const saved = await readSavedExportArchiveReport();
    if (saved) return res.json(archiveResponse(saved, 'saved'));
  } catch { /* If storage is unavailable, use the server-only configured fallback. */ }

  const configured = readExportArchiveReport();
  return res.json(archiveResponse(configured, configured ? 'configured' : null));
});

router.put('/archive-summary', async (req, res) => {
  const report = validateExportArchiveUpload(req.body);
  if (!report) return res.status(400).json({ error: 'Upload only unique YYYY-MM months with positive whole-number document counts. No other fields are allowed.' });
  try {
    await connectDB();
    const createOnly = req.get('If-None-Match') === '*';
    const saved = createOnly ? await createExportArchiveReport(report) : await saveExportArchiveReport(report);
    if (!saved) return res.status(409).json({ error: 'A monthly archive report already exists. Nothing was replaced. Refresh to review it.' });
    return res.json(archiveResponse(saved, 'saved'));
  } catch {
    return res.status(503).json({ error: 'Report storage is unavailable. Nothing was confirmed saved; please try again.' });
  }
});

router.use(requireDatabase);
const sendError = res => res.status(500).json({ error: 'Export draft could not be processed. Try again.' });
router.get('/', async (req, res) => {
  const raw = req.query.page ?? '1';
  if (typeof raw !== 'string' || !/^[1-9]\d{0,4}$/.test(raw)) return res.status(400).json({ error: 'Select a valid page.' });
  const page = Number(raw), pageSize = 40;
  try {
    const [records, total] = await Promise.all([
      ExportDraft.find({}).sort({ updatedAt: -1, _id: -1 }).skip((page - 1) * pageSize).limit(pageSize).lean(),
      ExportDraft.countDocuments(),
    ]);
    const drafts = records.map(({ items, buyerAddress: _buyerAddress, deliveryAddress: _deliveryAddress, notes: _notes, ...record }) => {
      const row = { ...record };
      for (const [name] of exportLayoutFields) delete row[name];
      const { __v: _version, ...listRow } = row;
      return { ...listRow, itemCount: items.length, totals: computeDraftTotals({ ...row, items }) };
    });
    return res.json({ drafts, page, total, pages: Math.max(1, Math.ceil(total / pageSize)) });
  } catch { return sendError(res); }
});
router.post('/', async (req, res) => {
  const input = validateExportDraft(req.body);
  if (input.error) return res.status(400).json({ error: input.error });
  try { return res.status(201).json({ draft: exposeDraft(await ExportDraft.create({ ...input.value, ...exportSellerFields(SELLER) })) }); }
  catch { return sendError(res); }
});
router.get('/:id', async (req, res) => {
  if (!mongoose.isObjectIdOrHexString(req.params.id)) return res.status(400).json({ error: 'Invalid draft ID.' });
  try {
    const draft = await ExportDraft.findById(req.params.id).lean();
    return draft ? res.json({ draft: exposeDraft(draft) }) : res.status(404).json({ error: 'Draft not found.' });
  } catch { return sendError(res); }
});
router.patch('/:id', async (req, res) => {
  if (!mongoose.isObjectIdOrHexString(req.params.id)) return res.status(400).json({ error: 'Invalid draft ID.' });
  const input = validateExportDraft(req.body);
  if (input.error) return res.status(400).json({ error: input.error });
  try {
    const draft = await ExportDraft.findByIdAndUpdate(req.params.id, { $set: input.value }, { returnDocument: 'after', runValidators: true }).lean();
    return draft ? res.json({ draft: exposeDraft(draft) }) : res.status(404).json({ error: 'Draft not found.' });
  } catch { return sendError(res); }
});
export default router;
