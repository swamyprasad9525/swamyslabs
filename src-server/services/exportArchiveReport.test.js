import { describe, expect, it } from 'vitest';
import { readExportArchiveReport } from './exportArchiveReport.js';

describe('private archive report', () => {
  it('returns only allowlisted monthly fields and keeps missing months unknown', () => {
    expect(readExportArchiveReport(JSON.stringify({
      source: 'synthetic only',
      documentsByMonth: [{ month: '2000-03', count: 7, privateDetail: 'discard' }, { month: '2000-01', count: 3 }],
    }))).toEqual({ documentsByMonth: [{ month: '2000-01', count: 3 }, { month: '2000-03', count: 7 }], docsDated: 10 });
  });

  it('rejects invalid shapes, duplicate months, zeroes and partial aggregates', () => {
    for (const fields of [[], [null], [{ month: '2000-13', count: 2 }], [{ month: '2000-01', count: 0 }],
      [{ month: '2000-01', count: '5' }], [{ month: '2000-01', count: 2 }, { month: '2000-01', count: 3 }]]) {
      expect(readExportArchiveReport(JSON.stringify({ documentsByMonth: fields }))).toBeNull();
    }
    expect(readExportArchiveReport('{ nope')).toBeNull();
  });
});
