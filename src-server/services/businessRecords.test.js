import { describe, expect, it } from 'vitest';
import { buildGstInvoiceWorkbook } from '../utils/gstInvoiceWorkbook.js';
import { collectInvoiceCustomers, isBoundedXlsx, isoDate, previewHistoricalWorkbook,
  validateCustomerNames, validateHistoricalInvoice, activeInvoiceFilter } from './businessRecords.js';

describe('invoice archive business records', () => {
  it('deduplicates spelling punctuation without inventing contacts', () => {
    const result = validateCustomerNames({ names: ['M/S. Example Stone', 'Example Stone', 'P.R. Example', 'PR Example'] });
    expect(result.records).toHaveLength(2);
    expect(Object.keys(result.records[0])).toEqual(['_id', 'name']);
    expect(validateCustomerNames({ names: ['example@example.test'] }).error).toBeTruthy();
    expect(validateCustomerNames({ names: ['Example'], phone: '+919999999999' }).error).toBeTruthy();
  });
  it('groups private directory names from all sources without customer contact data', () => {
    expect(collectInvoiceCustomers(['Example Stone'], ['EXAMPLE STONE'], ['New Stone'])).toEqual([
      { name: 'Example Stone', sources: ['Historical archive', 'GST invoice'] },
      { name: 'New Stone', sources: ['Imported invoice'] },
    ]);
    expect(activeInvoiceFilter).toEqual({ archivedAt: null });
  });
  it('validates original metadata and uses a stable identity without altering the original number', () => {
    const body = { confirmed: true, invoiceNumber: 'A/2024', invoiceDate: '2024-07-09', buyerName: 'Example Buyer', grandTotal: 120.55, sourceFormat: 'XLSX' };
    const saved = validateHistoricalInvoice(body).record;
    expect(saved.invoiceNumber).toBe('A/2024');
    expect(saved.grandTotal).toBe(120.55);
    expect(validateHistoricalInvoice({ ...body, invoiceNumber: ' a/2024 ' }).record._id).toBe(saved._id);
    expect(validateHistoricalInvoice({ ...body, invoiceDate: '2025-07-09' }).record._id).not.toBe(saved._id);
    expect(validateHistoricalInvoice({ ...body, confirmed: false }).error).toBeTruthy();
    expect(validateHistoricalInvoice({ ...body, grandTotal: -1 }).error).toBeTruthy();
    expect(validateHistoricalInvoice({ ...body, invoiceDate: '2024-02-30' }).error).toBeTruthy();
    expect(isoDate('09-07-2024')).toBe('2024-07-09');
    expect(isBoundedXlsx(Buffer.from('not an XLSX'))).toBe(false);
  });
  it('extracts only review fields from the current GST workbook and rejects an invalid file', async () => {
    const invoice = { invoiceNumber: 'QA/2024', invoiceDate: '2024-07-09', seller: { name: 'SWAMY SLABS INDUSTRIES' },
      buyer: { name: 'Example Buyer', address: 'Private address not retained' },
      consignee: { name: 'Not the buyer' }, lineItems: [{ description: 'Stone', qty: 1, unit: 'Sqm', rate: 100, amount: 100 }],
      grandTotal: 118, taxableValue: 100, taxType: 'IGST', taxRate: 18, taxAmount: 18, amountInWords: 'Example',
    };
    const bytes = Buffer.from(await buildGstInvoiceWorkbook(invoice).xlsx.writeBuffer());
    expect(isBoundedXlsx(bytes)).toBe(true);
    expect(await previewHistoricalWorkbook(bytes)).toEqual({ invoiceNumber: 'QA/2024', invoiceDate: '2024-07-09', buyerName: 'Example Buyer', grandTotal: 118, sourceFormat: 'XLSX' });
    await expect(previewHistoricalWorkbook(Buffer.from('not a workbook'))).rejects.toThrow();
  });
});
