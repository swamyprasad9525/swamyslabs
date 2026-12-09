// Validate the small summary format locally. The server validates it again.
export const maxArchiveFileSize = 16000;
export function parseArchiveUpload(raw) {
  const invalid = () => new Error('Choose the aggregate archive summary JSON, not the original ZIP or individual invoices.');
  if (typeof raw !== 'string' || raw.length > maxArchiveFileSize) throw invalid();
  let value;
  try { value = JSON.parse(raw); } catch { throw invalid(); }
  if (Object.keys(value ?? {}).length !== 1 || !Array.isArray(value?.documentsByMonth)
      || value.documentsByMonth.length < 1 || value.documentsByMonth.length > 240) throw invalid();
  const months = new Set();
  const rows = value.documentsByMonth.map(row => {
    if (!row || Object.keys(row).length !== 2 || typeof row.month !== 'string'
        || !/^(?:19|20)\d{2}-(?:0[1-9]|1[0-2])$/.test(row.month)
        || !Number.isSafeInteger(row.count) || row.count < 1 || row.count > 10000 || months.has(row.month)) throw invalid();
    months.add(row.month);
    return { month: row.month, count: row.count };
  }).sort((a,b) => a.month.localeCompare(b.month));
  return { documentsByMonth: rows };
}
