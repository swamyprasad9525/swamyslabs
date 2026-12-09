import { describe, expect, it } from 'vitest';
import { parseArchiveUpload } from './archiveUpload';
const good = { month: '2000-01', count: 3 };
describe('staff archive summary file', () => {
  it('normalizes dated counts for load preview', () => {
    expect(parseArchiveUpload(JSON.stringify({ documentsByMonth: [{ month: '2000-02', count: 2 }, good] })).documentsByMonth[0]).toEqual(good);
  });
  it('rejects unsafe or non-aggregate fields before API submission', () => {
    for (const data of [
      { documentsByMonth: [good, good] }, { documentsByMonth: [{ ...good, count: 0 }] }, { documentsByMonth: [{ ...good, month: 2 }] },
      { documentsByMonth: [{ ...good, arbitrary: 'not a summary' }] }, { documentsByMonth: [good], arbitrary: ['not a summary'] },
      { documentsByMonth: [] },
    ]) expect(() => parseArchiveUpload(JSON.stringify(data))).toThrow();
    expect(() => parseArchiveUpload('not json')).toThrow();
  });
});
