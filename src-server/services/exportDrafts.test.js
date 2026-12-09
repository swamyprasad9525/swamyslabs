import { describe, expect, it } from 'vitest';
import { computeDraftTotals, validateExportDraft } from './exportDrafts.js';

describe('export drafts', () => {
  it('can be started without asserting a tax treatment or generating invoice identifiers', () => {
    const { value } = validateExportDraft({});
    expect(value.taxTreatment).toBe('UNCONFIRMED');
    expect(value).not.toHaveProperty('invoiceNumber');
    expect(computeDraftTotals(value)).toEqual({ subtotal: 0, tax: null, total: null });
  });
  it('keeps commercial subtotal separate from unverified IGST', () => {
    const item = { description: 'Paving example', hsn: '6802', unit: 'm²', quantity: 4, unitPrice: '125.30' };
    const { value } = validateExportDraft({ taxTreatment: 'IGST', currency: 'usd', items: [item] });
    expect(value.currency).toBe('USD');
    expect(computeDraftTotals(value)).toEqual({ subtotal: 501.2, tax: null, total: null });
    expect(computeDraftTotals({ ...value, taxTreatment: 'LUT' })).toEqual({ subtotal: 501.2, tax: 0, total: 501.2 });
  });
  it('keeps layout details editable without creating statutory values', () => {
    const { value } = validateExportDraft({
      exporterName: 'Sample business', exporterAddress: 'Example industrial estate',
      consigneeName: 'Example consignee', buyerOrderNumber: 'PO-SAMPLE', grossWeight: '120 kg',
      loadingPort: 'Example port', items: [{ description: 'Sample stone', size: '600 × 400 mm', unit: 'SQM', quantity: 3, unitPrice: 5 }],
    });
    expect(value).toMatchObject({
      exporterName: 'Sample business', exporterAddress: 'Example industrial estate', consigneeName: 'Example consignee',
      buyerOrderNumber: 'PO-SAMPLE', grossWeight: '120 kg', loadingPort: 'Example port', items: [{ size: '600 × 400 mm' }],
    });
    expect(value).not.toHaveProperty('invoiceNumber');
    expect(value).not.toHaveProperty('irn');
    expect(validateExportDraft({ buyerOrderNumber: 'X'.repeat(81) }).error).toMatch(/buyerOrderNumber/);
  });
  it('rejects final invoice data, private contact fields, invalid dates, and invalid lines', () => {
    for (const input of [
      { invoiceNumber: 'INV-1' }, { status: 'ISSUED' }, { irn: 'test' }, { email: 'qa@example.com' },
      { invoiceDate: '2026-02-31' }, { currency: '12X' }, { taxTreatment: 'CGST' },
      { items: [{ description: 'Sample', unit: 'piece', quantity: 0, unitPrice: 1 }] },
      { items: [{ description: 'Sample', unit: 'piece', hsn: '11111', quantity: 1, unitPrice: 1 }] },
    ]) expect(validateExportDraft(input).error).toBeTruthy();
  });
});
