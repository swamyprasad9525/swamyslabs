const MONTH_KEY = /^(?:19|20)\d{2}-(?:0[1-9]|1[0-2])$/;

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
  const workbooksReviewed = archiveCount(value.workbooksReviewed);
  const pdfsReviewed = archiveCount(value.pdfsReviewed);
  const officeFilesSkipped = archiveCount(value.officeFilesSkipped);
  const docsDated = archiveCount(value.docsDated);
  const families = Array.isArray(value.families)
    ? value.families.reduce((rows, row) => {
      const material = typeof row?.material === 'string' ? row.material.trim() : '';
      const mentions = archiveCount(row?.mentions);
      if (material && mentions !== null && !rows.some((item) => item.material === material)) rows.push({ material, mentions });
      return rows;
    }, []).sort((a, b) => b.mentions - a.mentions || a.material.localeCompare(b.material))
    : [];
  const documentsByMonth = Array.isArray(value.documentsByMonth)
    ? value.documentsByMonth.reduce((rows, row) => {
      const month = typeof row?.month === 'string' && MONTH_KEY.test(row.month) ? row.month : '';
      const count = archiveCount(row?.count);
      if (month && count !== null && !rows.some((item) => item.month === month)) rows.push({ month, count });
      return rows;
    }, []).sort((a, b) => a.month.localeCompare(b.month))
    : [];
  if (workbooksReviewed === null && pdfsReviewed === null && officeFilesSkipped === null && !families.length && !documentsByMonth.length) return null;
  return { workbooksReviewed, pdfsReviewed, officeFilesSkipped, docsDated, families, documentsByMonth };
}
