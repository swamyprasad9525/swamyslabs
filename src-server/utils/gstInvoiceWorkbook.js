import ExcelJS from 'exceljs';
import {
  GST_GOODS_ROW_SLOTS, GST_PARTY_FIELDS, GST_TAX_LABELS,
  gstCommonUnit, gstCopyLabel, gstInvoiceDate, gstTaxSummary,
} from '../../src/lib/gstInvoiceLayout.js';

const line = { style: 'thin', color: { argb: 'FF000000' } };
const edge = { style: 'medium', color: { argb: 'FF000000' } };
const box = { top: line, bottom: line, left: line, right: line };
const thinGrid = 'A B C D E F G H I J K L M N O'.split(' ');
const num = '0.##';
const font = (size = 10, bold = false) => ({ name: 'Arial', size, bold, color: { argb: 'FF000000' } });
// Rough line-count budget for editable Excel cells with a fixed column width.
const linesFor = (value, width) => String(value ?? '').split('\n')
  .reduce((n, text) => n + Math.max(1, Math.ceil(text.length / width)), 0);

export function buildGstInvoiceWorkbook(invoice) {
  const wb = new ExcelJS.Workbook();
  const { seller = {}, buyer = {}, consignee = {}, lineItems = [] } = invoice;
  const sheet = wb.addWorksheet('Invoice', {
    views: [{ showGridLines: false }],
    pageSetup: { paperSize: 9, orientation: 'portrait', fitToPage: true,
      fitToWidth: 1, fitToHeight: 0, horizontalCentered: true, printTitlesRow: '22:23',
      margins: { left: .47, right: .47, top: .43, bottom: .43, header: 0, footer: 0 } },
  });
  // Preserve the original worksheet's A:O geometry and merged-cell positions.
  sheet.columns = [2.4, 8.5, 19, 9.8, 6.7, 5.9, .8, .2, 8.1, 4.2, 6.3, 6.3, 6.2, 4.9, 7.1].map(width => ({ width }));
  const put = (range, value, opts = {}) => {
    if (range.includes(':')) sheet.mergeCells(range);
    const c = sheet.getCell(range.split(':')[0]);
    // Primitive values here are literal strings or numbers, never Excel formulas.
    c.value = value ?? '';
    c.font = font(opts.size, opts.bold);
    c.alignment = { vertical: opts.vertical ?? 'middle', horizontal: opts.align ?? 'left', wrapText: true };
    if (opts.grid) c.border = box;
    if (opts.number) c.numFmt = opts.number === 'precise' ? '0.##########' : num;
    if (opts.bottom) c.border = { ...c.border, bottom: opts.bottom };
    return c;
  };
  const height = (row, value) => { sheet.getRow(row).height = value; };
  const center = { align: 'center' };
  const centerBox = { align: 'center', grid: true };
  const fill = { grid: true };
  const digits = { grid: true, align: 'right', number: true };
  const addressHeight = Math.max(37, 12 * Math.max(linesFor(buyer.address, 37), linesFor(consignee.address, 25)));

  put('A1:M1', 'GST INVOICE', { ...center, bold: true, size: 17 }); height(1, 24);
  put('N1:O1', gstCopyLabel(invoice.copyType), { ...center, size: 10 });
  put('A2:O2', seller.name, { ...center, bold: true, size: 18 }); height(2, 25);
  put('A3:O3', `GSTIN : ${seller.gstin || ''}`, { ...center, bold: true });
  put('A4:O4', seller.tagline, center);
  put('A5:O5', seller.address, center);
  put('A6:O6', [seller.email && `email: ${seller.email}`, seller.phone && `Cell : ${seller.phone}`].filter(Boolean).join(' , '), { ...center, bottom: { style: 'double' } });
  height(7, 13); height(9, 5); height(11, 5); height(13, 10);
  for (const [r, label, value, transport, detail] of [
    [8, 'Invoice NO', invoice.invoiceNumber, 'Transport Mode', invoice.transportMode],
    [10, 'DATE', gstInvoiceDate(invoice.invoiceDate), 'Vehicle Number', invoice.vehicleNumber],
    [12, 'P.O. No', invoice.poNumber, 'Place of Supply', invoice.placeOfSupply],
  ]) {
    height(r, Math.max(14, 11 * Math.max(linesFor(value, 24), linesFor(detail, 17))));
    put(`A${r}:B${r}`, label);
    put(`C${r}:D${r}`, value, centerBox);
    put(`J${r}:L${r}`, transport);
    put(`M${r}:O${r}`, detail, fill);
  }

  put('A14:G14', 'Details of Receiver (Billed To)', { ...centerBox, bold: true });
  put('H14:O14', 'Details of Consignee (Shipped To)', { ...centerBox, bold: true });
  put('A15:O15', '', fill); height(15, 7);
  GST_PARTY_FIELDS.forEach(([label, key], index) => {
    const row = index + 16;
    const bold = key === 'name';
    height(row, key === 'address' ? addressHeight : bold ? Math.max(32, 11 * Math.max(linesFor(buyer.name, 37), linesFor(consignee.name, 25))) : 13);
    put(`A${row}:B${row}`, label, centerBox);
    put(`C${row}:G${row}`, buyer[key], { ...fill, bold, vertical: key === 'address' ? 'top' : 'middle' });
    put(`H${row}:J${row}`, label, centerBox);
    put(`K${row}:O${row}`, consignee[key], { ...fill, bold, vertical: key === 'address' ? 'top' : 'middle' });
  });
  height(21, 3);

  const unit = gstCommonUnit(lineItems);
  for (const [range, label] of [
    ['A22:C23', 'Description of Goods'], ['D22:D23', 'HSN Code'],
    ['E22:E23', unit ? `Qty\n(${unit})` : 'Qty'], ['F22:H23', 'Rate'], ['I22:I23', 'Taxable\nValue'],
  ]) put(range, label, { ...centerBox, bold: true });
  GST_TAX_LABELS.forEach((tax, i) => {
    const [left, right] = thinGrid.slice(9 + i * 2, 11 + i * 2);
    put(`${left}22:${right}22`, tax, { ...centerBox, bold: true });
    put(`${left}23`, 'Rate', { ...centerBox, bold: true, size: 9 });
    put(`${right}23`, 'Amount', { ...centerBox, bold: true, size: 9 });
  });
  height(22, 23); height(23, 21);

  let row = 24;
  const bodySlots = Math.max(GST_GOODS_ROW_SLOTS, lineItems.length);
  for (let index = 0; index < bodySlots; index++, row++) {
    const it = lineItems[index];
    height(row, it ? Math.max(26, linesFor(it.description, 27) * 11) : 13);
    put(`A${row}:C${row}`, it?.description, { ...fill, bold: true, vertical: 'bottom' });
    put(`D${row}`, it?.hsnCode == null ? '' : String(it.hsnCode), { ...fill, vertical: 'top' });
    const showUnit = !unit && it?.unit;
    put(`E${row}`, showUnit ? `${it.qty}\n${it.unit}` : it?.qty, { ...digits, number: 'precise', bold: true, vertical: 'bottom' });
    put(`F${row}:H${row}`, it?.rate, { ...digits, number: 'precise', bold: true, vertical: 'bottom' });
    put(`I${row}`, it?.amount, { ...digits, bold: true, vertical: 'bottom' });
    thinGrid.slice(9).forEach(col => put(`${col}${row}`, '', fill));
  }

  height(row, 16);
  put(`A${row}:C${row}`, Number(invoice.packing?.totalCrates) > 0 ? `TOTAL ${invoice.packing.totalCrates} CRTS` : 'TOTAL', { ...centerBox, bold: true });
  put(`D${row}`, '', fill); put(`E${row}`, '', fill); put(`F${row}:H${row}`, '', fill);
  put(`I${row}`, invoice.taxableValue, { ...digits, bold: true });
  gstTaxSummary(invoice).forEach((value, index) => put(`${thinGrid[9 + index]}${row}`, value, { ...digits, bold: true, align: 'center' }));
  height(++row, 11); put(`A${row}:O${row}`, '', fill);
  height(++row, Math.max(31, linesFor(invoice.amountInWords, 53) * 13));
  put(`A${row}:B${row}`, '', fill);
  put(`C${row}:J${row}`, invoice.amountInWords, fill);
  put(`K${row}`, 'TOTAL', centerBox);
  put(`L${row}:O${row}`, invoice.grandTotal, { ...centerBox, number: true, bold: true, size: 15 });
  height(++row, 8);
  put(`K${++row}:O${row}`, `For :${seller.name ? ' ' + seller.name : ''}`, { align: 'right' });
  height(++row, 10);
  put(`M${++row}:O${row}`, 'Proprietor', center);
  // Merged cells share styles. Clone each edge cell's style before decorating
  // it, retaining its internal borders and existing corner borders.
  const outerEdge = (cell, side) => {
    cell.style = { ...cell.style, border: { ...cell.border, [side]: edge } };
  };
  for (let r = 1; r <= row; r++) {
    outerEdge(sheet.getCell(`A${r}`), 'left');
    outerEdge(sheet.getCell(`O${r}`), 'right');
  }
  for (const col of thinGrid) {
    outerEdge(sheet.getCell(`${col}1`), 'top');
    outerEdge(sheet.getCell(`${col}${row}`), 'bottom');
  }
  sheet.pageSetup.printArea = `A1:O${row}`;
  return wb;
}
