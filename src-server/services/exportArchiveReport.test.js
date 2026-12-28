import { describe, expect, it, vi } from 'vitest';
import {
  createExportArchiveReport, readExportArchiveReport, readSavedExportArchiveReport, saveExportArchiveReport, validateExportArchiveUpload,
} from './exportArchiveReport.js';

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

describe('strict upload and singleton persistence', () => {
  const aggregate = { documentsByMonth: [{ month: '2042-02', count: 2 }, { month: '2041-12', count: 10 }] };

  it('accepts strictly shaped, unsorted observed months and computes the total', () => {
    expect(validateExportArchiveUpload(aggregate)).toEqual({
      documentsByMonth: [{ month: '2041-12', count: 10 }, { month: '2042-02', count: 2 }],
      docsDated: 12,
    });
  });

  it('rejects extra fields at both levels and rejects invalid month/count boundaries before storage', () => {
    for (const input of [
      { ...aggregate, docsDated: 12 },
      { documentsByMonth: [{ month: '2041-12', count: 12, invoiceNumber: 'synthetic' }] },
      { documentsByMonth: [{ month: '2041-12\n', count: 12 }] },
      { documentsByMonth: [{ month: '2041-00', count: 1 }] },
      { documentsByMonth: [{ month: '2100-01', count: 1 }] },
      { documentsByMonth: [{ month: '2041-12', count: 10001 }] },
      { documentsByMonth: [{ month: '2041-12', count: 1.1 }] },
      { documentsByMonth: [{ month: '2041-12', count: 12 }, { month: '2041-12', count: 1 }] },
      { documentsByMonth: Array.from({ length: 241 }, (_, i) => ({ month: '2041-01', count: i + 1 })) },
    ]) expect(validateExportArchiveUpload(input)).toBeNull();
  });

  it('does not perform an invalid write and stores only monthly counts under a fixed key', async () => {
    let existing;
    const query = (value) => ({ select: () => ({ lean: async () => value }) });
    const model = {
      findById: vi.fn(() => query(existing)),
      findOneAndUpdate: vi.fn((filter, command) => {
        existing = command.$set;
        return query(existing);
      }),
    };
    await expect(saveExportArchiveReport({ documentsByMonth: [{ month: '2041-00', count: 5 }] }, { model }))
      .rejects.toThrow('Invalid archive aggregate.');
    expect(model.findOneAndUpdate).not.toHaveBeenCalled();
    await expect(saveExportArchiveReport({ ...aggregate, docsDated: 99 }, { model })).resolves.toMatchObject({ docsDated: 12 });
    expect(model.findOneAndUpdate).toHaveBeenCalledWith(
      { _id: 'export-archive-monthly-report' },
      { $set: { documentsByMonth: [{ month: '2041-12', count: 10 }, { month: '2042-02', count: 2 }] } },
      { upsert: true, returnDocument: 'after', runValidators: true },
    );
    await expect(readSavedExportArchiveReport({ model })).resolves.toMatchObject({ docsDated: 12 });
  });
});

describe('non-overwriting initial report import', () => {
  const aggregate = { documentsByMonth: [{ month: '2042-02', count: 2 }] };
  it('inserts only the validated singleton aggregate when empty', async () => {
    const model = { create: vi.fn(async (record) => ({ toObject: () => record })), findOneAndUpdate: vi.fn() };
    await expect(createExportArchiveReport(aggregate, { model, configured: null })).resolves.toEqual({ ...aggregate, docsDated: 2 });
    expect(model.create).toHaveBeenCalledWith({ _id: 'export-archive-monthly-report', ...aggregate });
    expect(model.findOneAndUpdate).not.toHaveBeenCalled();
  });
  it('leaves a configured report untouched and never issues a write', async () => {
    const model = { create: vi.fn(), findOneAndUpdate: vi.fn() };
    await expect(createExportArchiveReport(aggregate, { model, configured: aggregate })).resolves.toBeNull();
    expect(model.create).not.toHaveBeenCalled();
    expect(model.findOneAndUpdate).not.toHaveBeenCalled();
  });
  it('leaves any existing singleton untouched on duplicate-key conflict', async () => {
    const model = { create: vi.fn().mockRejectedValue(Object.assign(new Error('duplicate'), { code: 11000 })), findOneAndUpdate: vi.fn() };
    await expect(createExportArchiveReport(aggregate, { model, configured: null })).resolves.toBeNull();
    expect(model.findOneAndUpdate).not.toHaveBeenCalled();
  });
  it('rejects invalid data and propagates database failures rather than pretending to save', async () => {
    const model = { create: vi.fn().mockRejectedValue(new Error('storage unavailable')) };
    await expect(createExportArchiveReport({ documentsByMonth: [] }, { model, configured: null })).rejects.toThrow('Invalid archive aggregate.');
    expect(model.create).not.toHaveBeenCalled();
    await expect(createExportArchiveReport(aggregate, { model, configured: null })).rejects.toThrow('storage unavailable');
  });
});
