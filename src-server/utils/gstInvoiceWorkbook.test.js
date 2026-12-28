import { describe, expect, it } from 'vitest';
import ExcelJS from 'exceljs';
import { buildGstInvoiceWorkbook } from './gstInvoiceWorkbook.js';
import { gstInvoiceDate, gstTaxSummary } from '../../src/lib/gstInvoiceLayout.js';

const synthetic = {
  invoiceNumber: 'TEST-ONLY/2000', invoiceDate: '2000-01-08',
  copyType: 'DUPLICATE FOR TRANSPORTER', poNumber: 'PO-DEMO',
  transportMode: 'By Road', vehicleNumber: 'DEMO VEHICLE', placeOfSupply: 'Example town',
  seller: { name: 'Example Stone Exporter', gstin: 'SAMPLE', address: 'Example district' },
  buyer: { name: 'Example Buyer', gstin: 'TEST' }, consignee: { name: 'Example Consignee', gstin: 'SAMPLE SHIP' },
  lineItems: [{ description: '=literal example', hsnCode: '012345', qty: 12, rate: 50, amount: 600, unit: 'Sqm' }],
  packing: { totalCrates: 3 }, taxType: 'IGST', taxRate: 18, taxableValue: 600, taxAmount: 108,
  grandTotal: 708, amountInWords: 'SEVEN HUNDRED EIGHT RUPEES ONLY',
};

describe('GST reference layout workbook', () => {
  it('mirrors the boxed worksheet and preserves editable saved data through XLSX serialization', async () => {
    const reread = new ExcelJS.Workbook();
    await reread.xlsx.load(await buildGstInvoiceWorkbook(synthetic).xlsx.writeBuffer());
    const s = reread.getWorksheet('Invoice');
    for (const [cell, value] of Object.entries({
      A1: 'GST INVOICE', N1: 'DUPLICATE', C8: synthetic.invoiceNumber, C10: '08-01-2000',
      A14: 'Details of Receiver (Billed To)', H14: 'Details of Consignee (Shipped To)',
      K20: 'SAMPLE SHIP', A22: 'Description of Goods', E22: 'Qty\n(Sqm)',
      J22: 'SGST', L22: 'CGST', N22: 'IGST', A24: '=literal example', D24: '012345',
      I24: 600, A39: 'TOTAL 3 CRTS', I39: 600, N39: '18%', O39: 108,
      C41: synthetic.amountInWords, K41: 'TOTAL', L41: 708, M45: 'Proprietor',
    })) expect(s.getCell(cell).value, cell).toBe(value);
    expect(s.getCell('N24').value).toBe('');
    expect(s.pageSetup.printArea).toBe('A1:O45');
    expect(s.pageSetup.paperSize).toBe(9);
    expect(s.pageSetup.fitToWidth).toBe(1);
    expect(s.getCell('A22').fill?.pattern).not.toBe('solid');
  });

  it('keeps extra items and mixed units without overwriting GST totals', () => {
    const many = Array.from({length: 22}, (_, i) => ({ ...synthetic.lineItems[0], description: `Item ${i + 1}`, unit: i ? 'Sqm' : 'Pcs' }));
    const s = buildGstInvoiceWorkbook({ ...synthetic, lineItems: many, taxType: 'CGST_SGST' }).getWorksheet('Invoice');
    expect(s.getCell('E22').value).toBe('Qty');
    expect(s.getCell('E24').value).toBe('12\nPcs');
    expect(s.getCell('A45').value).toBe('Item 22');
    expect(s.getCell('A46').value).toBe('TOTAL 3 CRTS');
    expect(s.getCell('K46').value).toBe(54);
    expect(s.getCell('M46').value).toBe(54);
    expect(s.getCell('O46').value).toBe('');
  });

  it.each([
    ['ORIGINAL FOR RECIPIENT', 'ORIGINAL'],
    ['DUPLICATE FOR TRANSPORTER', 'DUPLICATE'],
    ['TRIPLICATE FOR SUPPLIER', 'TRIPLICATE'],
  ])('reconciles odd-paise tax and preserves all four borders for %s', async (copyType, label) => {
    const invoice = { ...synthetic, copyType, taxType: 'CGST_SGST',
      lineItems: [{ ...synthetic.lineItems[0], qty: 1, rate: 100.05, amount: 100.05 }],
      taxableValue: 100.05, taxAmount: 18.01, grandTotal: 118.06 };
    const reread = new ExcelJS.Workbook();
    await reread.xlsx.load(await buildGstInvoiceWorkbook(invoice).xlsx.writeBuffer());
    const sheet = reread.getWorksheet('Invoice');
    expect(sheet.getCell('N1').value).toBe(label);
    expect(sheet.getCell('A2').value).toBe(invoice.seller.name);
    expect(sheet.getCell('A3').value).toBe('GSTIN : ' + invoice.seller.gstin);
    expect(sheet.getCell('A5').value).toBe(invoice.seller.address);
    expect(sheet.getCell('K39').value).toBe(9);
    expect(sheet.getCell('M39').value).toBe(9.01);
    expect(Math.round((sheet.getCell('K39').value + sheet.getCell('M39').value) * 100)).toBe(1801);
    expect(sheet.getCell('L41').value).toBe(118.06);
    for (const col of 'ABCDEFGHIJKLMNO') {
      expect(sheet.getCell(col + '1').border?.top?.style, col + '1 top').toBe('medium');
      expect(sheet.getCell(col + '45').border?.bottom?.style, col + '45 bottom').toBe('medium');
    }
    for (let row = 1; row <= 45; row++) {
      expect(sheet.getCell('A' + row).border?.left?.style, 'A' + row + ' left').toBe('medium');
      expect(sheet.getCell('O' + row).border?.right?.style, 'O' + row + ' right').toBe('medium');
    }
  });

  it('splits persisted tax in whole paise without changing the total', () => {
    for (const paise of [0, 1, 2, 3, 1800, 1801, 9999999]) {
      const [, sgst, , cgst] = gstTaxSummary({ taxType: 'CGST_SGST', taxRate: 18, taxAmount: paise / 100 });
      expect(Math.round(sgst * 100) + Math.round(cgst * 100)).toBe(paise);
      expect(Math.round(cgst * 100) - Math.round(sgst * 100)).toBe(paise % 2);
    }
    expect(gstTaxSummary({ taxType: 'IGST', taxRate: 18, taxAmount: 18.01 })).toEqual([null, null, null, null, '18%', 18.01]);
  });

  it('formats the date in India and does not assume missing tax', () => {
    expect(gstInvoiceDate('2000-04-01T00:00:00+05:30')).toBe('01-04-2000');
    expect(gstTaxSummary({ taxType: 'IGST' })).toEqual(Array(6).fill(null));
  });
});
