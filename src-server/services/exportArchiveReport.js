import ExportArchiveReport from '../models/ExportArchiveReport.js';

const reportId = 'export-archive-monthly-report';
const monthPattern = /^(?:19|20)\d{2}-(?:0[1-9]|1[0-2])$/;
const isRecord = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);

function normalizeMonthlyReport(report, { strict = false } = {}) {
  if (!isRecord(report) || !Object.hasOwn(report, 'documentsByMonth')) return null;
  if (strict && Object.keys(report).length !== 1) return null;
  const months = report.documentsByMonth;
  if (!Array.isArray(months) || months.length < 1 || months.length > 240) return null;

  const documentsByMonth = [];
  const seen = new Set();
  for (const row of months) {
    if (!isRecord(row) || !Object.hasOwn(row, 'month') || !Object.hasOwn(row, 'count')
        || (strict && Object.keys(row).length !== 2)) return null;
    const { month, count } = row;
    if (typeof month !== 'string' || month.length !== 7 || !monthPattern.test(month) || seen.has(month)) return null;
    if (!Number.isSafeInteger(count) || count < 1 || count > 10000) return null;
    seen.add(month);
    documentsByMonth.push({ month, count });
  }
  documentsByMonth.sort((a, b) => a.month.localeCompare(b.month));
  return {
    documentsByMonth,
    docsDated: documentsByMonth.reduce((total, { count }) => total + count, 0),
  };
}

// Backward-compatible private, server-only configuration. Legacy extra keys are
// discarded; strict validation is enforced for anything a staff upload saves.
export function readExportArchiveReport(raw = process.env.SWAMY_EXPORT_ARCHIVE_REPORT) {
  if (!raw || typeof raw !== 'string' || raw.length > 16000) return null;
  try { return normalizeMonthlyReport(JSON.parse(raw)); }
  catch { return null; }
}

export function validateExportArchiveUpload(body) {
  return normalizeMonthlyReport(body, { strict: true });
}

export async function readSavedExportArchiveReport({ model = ExportArchiveReport } = {}) {
  const stored = await model.findById(reportId).select({ documentsByMonth: 1, _id: 0 }).lean();
  return normalizeMonthlyReport(stored);
}

export async function saveExportArchiveReport(report, { model = ExportArchiveReport } = {}) {
  const validated = validateExportArchiveUpload({ documentsByMonth: report?.documentsByMonth });
  if (!validated) throw new Error('Invalid archive aggregate.');

  const saved = await model.findOneAndUpdate(
    { _id: reportId },
    { $set: { documentsByMonth: validated.documentsByMonth } },
    { upsert: true, returnDocument: 'after', runValidators: true },
  ).select({ documentsByMonth: 1, _id: 0 }).lean();

  const result = normalizeMonthlyReport(saved);
  if (!result) throw new Error('Archive aggregate not confirmed.');
  return result;
}

// The first import must never replace a configured or previously stored report.
// MongoDB's unique singleton _id makes the create atomic, even if two staff
// sessions both see the empty state or a previous database read was unavailable.
export async function createExportArchiveReport(report, { model = ExportArchiveReport, configured = readExportArchiveReport() } = {}) {
  const validated = validateExportArchiveUpload({ documentsByMonth: report?.documentsByMonth });
  if (!validated) throw new Error('Invalid archive aggregate.');
  if (configured) return null;
  try {
    const saved = await model.create({ _id: reportId, documentsByMonth: validated.documentsByMonth });
    const result = normalizeMonthlyReport(typeof saved?.toObject === 'function' ? saved.toObject() : saved);
    if (!result) throw new Error('Archive aggregate not confirmed.');
    return result;
  } catch (error) {
    if (error?.code === 11000) return null;
    throw error;
  }
}
