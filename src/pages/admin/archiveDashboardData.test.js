import { describe, expect, it } from 'vitest';
import { archiveMonthCsv, archiveMonthIndex, formatArchiveMonth, getArchiveAxis, getArchivePeriod, readArchiveDashboard } from './archiveDashboardData';

describe('private archive dashboard data', () => {
  it('retains only supported aggregate fields and sorts material and monthly series', () => {
    const archive = readArchiveDashboard({
      docsDated: 8,
      workbooksReviewed: 32,
      pdfsReviewed: 1,
      officeFilesSkipped: 2,
      details: 'Do not render this',
      families: [{ material: 'Grey', mentions: 3, details: 'omit' }, { material: 'Yellow', mentions: 9 }],
      documentsByMonth: [{ month: '2026-03', count: 2 }, { month: '2026-01', count: 6 }, { month: '2026-02', count: 0 }],
    });
    expect(archive).toEqual({
      docsDated: 8,
      families: [{ material: 'Yellow', mentions: 9 }, { material: 'Grey', mentions: 3 }],
      documentsByMonth: [{ month: '2026-01', count: 6 }, { month: '2026-02', count: 0 }, { month: '2026-03', count: 2 }],
    });
  });

  it('does not coerce unknown counts, malformed dates, or duplicate series entries', () => {
    expect(readArchiveDashboard({
      workbooksReviewed: '32',
      pdfsReviewed: -1,
      officeFilesSkipped: 0,
      families: [{ material: 'Grey', mentions: 3 }, { material: 'Grey', mentions: 3 }, { material: 'Yellow', mentions: null }],
      documentsByMonth: [{ month: '2026-02-12', count: 5 }, { month: '2026-01', count: 2 }, { month: '2026-01', count: 2 }],
    })).toEqual({
      docsDated: null,
      families: [{ material: 'Grey', mentions: 3 }],
      documentsByMonth: [{ month: '2026-01', count: 2 }],
    });
    expect(readArchiveDashboard({ error: 'No archive' })).toBeNull();
    expect(formatArchiveMonth('2026-12')).toBe('December 2026');
    expect(archiveMonthIndex('2026-02') - archiveMonthIndex('2025-12')).toBe(2);
    expect(archiveMonthIndex('2026-13')).toBeNull();
  });

  it('scopes the document total to the chosen calendar year without inventing missing months', () => {
    const docs = [{ month: '2025-12', count: 2 }, { month: '2026-02', count: 7 }, { month: '2026-04', count: 0 }];
    expect(getArchivePeriod(docs, '2026')).toEqual({ year: '2026', years: ['2026', '2025'], rows: docs.slice(1), start: '2026-01', end: '2026-12', total: 7, monthCount: 12 });
    expect(getArchivePeriod(docs, '1999')).toEqual({ year: '', years: ['2026', '2025'], rows: docs, start: '2025-12', end: '2026-04', total: 9, monthCount: 5 });
  });

  it('exports only validated observed data; a reported zero is distinct from a missing row', () => {
    const rows = [{ month: '2026-02', count: 0 }, { month: '2026-05', count: 8 }, { month: '=1+1', count: 5 }, { month: '2026-06', count: '=2' }];
    expect(archiveMonthCsv(rows)).toBe('month,documents\r\n2026-02,0\r\n2026-05,8\r\n');
    expect(getArchiveAxis(0)).toEqual([0, 1]);
    expect(getArchiveAxis(3)).toEqual([0, 1, 2, 3]);
    expect(getArchiveAxis(17)).toEqual([0, 5, 10, 15, 20]);
  });
});
