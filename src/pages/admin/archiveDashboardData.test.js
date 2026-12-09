import { describe, expect, it } from 'vitest';
import { archiveMonthIndex, formatArchiveMonth, readArchiveDashboard } from './archiveDashboardData';

describe('private archive dashboard data', () => {
  it('retains only supported aggregate fields and sorts material and monthly series', () => {
    const archive = readArchiveDashboard({
      workbooksReviewed: 32,
      pdfsReviewed: 1,
      officeFilesSkipped: 2,
      docsDated: 8,
      details: 'Do not render this',
      families: [{ material: 'Grey', mentions: 3, details: 'omit' }, { material: 'Yellow', mentions: 9 }],
      documentsByMonth: [{ month: '2026-03', count: 2 }, { month: '2026-01', count: 6 }, { month: '2026-02', count: 0 }],
    });
    expect(archive).toEqual({
      workbooksReviewed: 32, pdfsReviewed: 1, officeFilesSkipped: 2, docsDated: 8,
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
      workbooksReviewed: null, pdfsReviewed: null, officeFilesSkipped: 0, docsDated: null,
      families: [{ material: 'Grey', mentions: 3 }],
      documentsByMonth: [{ month: '2026-01', count: 2 }],
    });
    expect(readArchiveDashboard({ error: 'No archive' })).toBeNull();
    expect(formatArchiveMonth('2026-12')).toBe('December 2026');
    expect(formatArchiveMonth('2026-13')).toBe('');
    expect(archiveMonthIndex('2026-02') - archiveMonthIndex('2025-12')).toBe(2);
    expect(archiveMonthIndex('2026-13')).toBeNull();
  });
});
