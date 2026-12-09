// The archive is private. Deploy only the validated, aggregate JSON in a
// server-side variable scoped to this project. Never commit real report data.
export function readExportArchiveReport(raw = process.env.SWAMY_EXPORT_ARCHIVE_REPORT) {
  if (!raw || typeof raw !== 'string' || raw.length > 16000) return null;
  try {
    const report = JSON.parse(raw);
    const months = report?.documentsByMonth;
    if (!Array.isArray(months) || months.length < 1 || months.length > 240) return null;
    const documentsByMonth = [];
    const seen = new Set();
    for (const { month, count } of months) {
      if (typeof month !== 'string' || !/^(?:19|20)\d{2}-(?:0[1-9]|1[0-2])$/.test(month) || seen.has(month)) return null;
      if (!Number.isSafeInteger(count) || count < 1 || count > 10000) return null;
      seen.add(month);
      documentsByMonth.push({ month, count });
    }
    documentsByMonth.sort((a, b) => a.month.localeCompare(b.month));
    return {
      documentsByMonth,
      docsDated: documentsByMonth.reduce((total, { count }) => total + count, 0),
    };
  } catch {
    return null;
  }
}
