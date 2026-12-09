import { describe, expect, it } from 'vitest';
import { displayAmount, draftForm, newItem, serializeDraft } from './exportDraftFormSupport';

const item = { description: 'Cut stone', hsn: '6802', unit: 'SQM', quantity: '3.5', unitPrice: '12.75' };
const draft = overrides => ({ ...draftForm({}), items: [item], ...overrides });

describe('export draft form data', () => {
  it('starts with no currency or confirmed treatment', () => {
    const data = draftForm();
    expect(data.invoiceDate).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(data.currency).toBe('');
    expect(data.taxTreatment).toBe('UNCONFIRMED');
  });

  it('drops blank rows, preserves HSN digits, and sends quantities as numbers', () => {
    const form = draft({ currency: ' usd ', items: [newItem(), { ...item, hsn: '012345' }] });
    expect(serializeDraft(form)).toMatchObject({
      currency: 'USD',
      items: [{ description: 'Cut stone', hsn: '012345', unit: 'SQM', quantity: 3.5, unitPrice: 12.75 }],
    });
  });

  it('lets staff defer an HSN but rejects malformed codes and partial lines', () => {
    expect(serializeDraft(draft({ items: [{ ...item, hsn: '', unitPrice: '0' }] }))).toMatchObject({
      items: [{ hsn: '', unitPrice: 0 }],
    });
    expect(() => serializeDraft(draft({ items: [{ ...item, hsn: '68023' }] }))).toThrow(/HSN/);
    expect(() => serializeDraft(draft({ items: [{ ...item, quantity: '' }] }))).toThrow(/Line 1/);
    expect(() => serializeDraft(draft({ items: [{ ...item, quantity: '100000001' }] }))).toThrow(/quantity/i);
    expect(() => serializeDraft(draft({ items: [{ ...item, unitPrice: '-1' }] }))).toThrow(/price/i);
    expect(() => serializeDraft(draft({ currency: 'US1' }))).toThrow(/currency/);
  });

  it('loads previously saved drafts and retains new optional layout fields', () => {
    const fromServer = draftForm({ items: [{ ...item, size: '600 × 400 mm' }], containerNumber: 'QA-CONT', grossWeight: '120 kg' });
    expect(serializeDraft(fromServer)).toMatchObject({ containerNumber: 'QA-CONT', grossWeight: '120 kg', items: [{ size: '600 × 400 mm' }] });
    expect(draftForm({}).containerNumber).toBe('');
    expect(draftForm({items: [item]}).items[0].size).toBe('');
  });
  it('does not fabricate tax totals or currencies', () => {
    expect(displayAmount(null, 'USD')).toBe('Not calculated');
    expect(displayAmount(0, 'USD')).toBe('USD 0.00');
    expect(displayAmount(12, '')).toContain('currency not set');
  });
});
