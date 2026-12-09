const MONTH_KEY = /^(?:19|20)\d{2}-(?:0[1-9]|1[0-2])$/;
const YEAR_KEY = /^(?:19|20)\d{2}$/;

function archiveCount(value) {
  return Number.isSafeInteger(value) && value >= 0 ? value : null;
}

export function archiveMonthIndex(month) {
  if (typeof month !== 'string' || !MONTH_KEY.test(month)) return null;
  const [year, monthNumber] = month.split('-').map(Number);
  return year * 12 + monthNumber - 1;
}

export function formatArchiveMonth(month, short = false) {
  if (typeof month !== 'string' || !MONTH_KEY.test(month)) return '';
  return new Intl.DateTimeFormat('en', {
    month: short ? 'short' : 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(`${month}-01T00:00:00Z`));
}

export function readArchiveDashboard(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  if (!Array.isArray(value.families) && !Array.isArray(value.documentsByMonth)) return null;

  const familyRows = new Map();
  for (const row of Array.isArray(value.families) ? value.families : []) {
    const material = typeof row?.material === 'string' ? row.material.trim() : '';
    const mentions = archiveCount(row?.mentions);
    if (material && mentions !== null && !familyRows.has(material)) familyRows.set(material, { material, mentions });
  }
  const monthRows = new Map();
  for (const row of Array.isArray(value.documentsByMonth) ? value.documentsByMonth : []) {
    const month = typeof row?.month === 'string' && MONTH_KEY.test(row.month) ? row.month : '';
    const count = archiveCount(row?.count);
    if (month && count !== null && !monthRows.has(month)) monthRows.set(month, { month, count });
  }
  return {
    docsDated: archiveCount(value.docsDated),
    families: [...familyRows.values()].sort((a, b) => b.mentions - a.mentions || a.material.localeCompare(b.material)),
    documentsByMonth: [...monthRows.values()].sort((a, b) => a.month.localeCompare(b.month)),
  };
}

export function getArchivePeriod(documents, selection = '') {
  const years = [...new Set(documents.map(({ month }) => month.slice(0, 4)))].sort().reverse();
  const year = YEAR_KEY.test(selection) && years.includes(selection) ? selection : '';
  const rows = year ? documents.filter(({ month }) => month.startsWith(year + '-')) : documents;
  const start = year ? `${year}-01` : rows[0]?.month;
  const end = year ? `${year}-12` : rows.at(-1)?.month;
  return {
    year,
    years,
    rows,
    start,
    end,
    total: rows.reduce((sum, { count }) => sum + count, 0),
    monthCount: rows.length ? archiveMonthIndex(end) - archiveMonthIndex(start) + 1 : 0,
  };
}

export function getArchiveAxis(peak) {
  if (!Number.isSafeInteger(peak) || peak <= 0) return [0, 1];
  const rough = peak / 4;
  const unit = Math.max(1, 10 ** Math.floor(Math.log10(rough)));
  const step = [1, 2, 5, 10].find((candidate) => candidate * unit >= rough) * unit;
  const steps = Math.ceil(peak / step);
  return Array.from({ length: steps + 1 }, (_, index) => index * step);
}

export function archiveMonthCsv(documents) {
  return ['month,documents', ...documents
    .filter((row) => typeof row?.month === 'string' && MONTH_KEY.test(row.month) && archiveCount(row.count) !== null)
    .map(({ month, count }) => `${month},${count}`)].join('\r\n') + '\r\n';
}
