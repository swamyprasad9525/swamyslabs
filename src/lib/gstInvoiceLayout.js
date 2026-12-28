// Visual structure transcribed from the sample grid, never its business values.
export const GST_GOODS_ROW_SLOTS = 15;
export const GST_GRID_WIDTHS = [165, 54, 38, 37, 45, 25, 35, 35, 34, 28, 39];
export const GST_TAX_LABELS = ['SGST', 'CGST', 'IGST'];
export const GST_PARTY_FIELDS = [
  ['Name', 'name'], ['Address', 'address'], ['State', 'state'], ['State Code', 'stateCode'], ['GSTIN', 'gstin'],
];

const indiaDate = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Asia/Kolkata', day: '2-digit', month: '2-digit', year: 'numeric',
});

export function gstInvoiceDate(value) {
  if (!value) return '';
  if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)) return value.split('-').reverse().join('-');
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '' : indiaDate.format(date).replaceAll('/', '-');
}

export function gstCopyLabel(copyType) {
  if (copyType === 'DUPLICATE FOR TRANSPORTER') return 'DUPLICATE';
  if (copyType === 'TRIPLICATE FOR SUPPLIER') return 'TRIPLICATE';
  return 'ORIGINAL';
}

export function gstCommonUnit(items = []) {
  const units = [...new Set(items.map(item => item.unit || 'Sqm'))];
  return units.length > 1 ? '' : units[0] || 'Sqm';
}

export function gstAmount(value, maximumFractionDigits = 2) {
  if (value === null || value === undefined || value === '' || !Number.isFinite(Number(value))) return '';
  return new Intl.NumberFormat('en-IN', { useGrouping: false, maximumFractionDigits }).format(Number(value));
}

export function gstTaxSummary({ taxType, taxRate, taxAmount }) {
  const rate = Number(taxRate);
  const amount = Number(taxAmount);
  if (taxRate == null || taxAmount == null || !Number.isFinite(rate) || !Number.isFinite(amount)) return [null, null, null, null, null, null];
  if (taxType === 'CGST_SGST') {
    // Split the recorded tax in whole paise so the printed components add up
    // to the recorded total. Allocate an odd paise to CGST consistently.
    // Neither the persisted tax total nor the grand total is changed.
    const paise = Math.round(amount * 100);
    if (!Number.isSafeInteger(paise)) return Array(6).fill(null);
    const sgstPaise = Math.floor(paise / 2);
    const cgstPaise = paise - sgstPaise;
    return [`${rate / 2}%`, sgstPaise / 100, `${rate / 2}%`, cgstPaise / 100, null, null];
  }
  if (taxType === 'IGST') return [null, null, null, null, `${rate}%`, amount];
  return [null, null, null, null, null, null];
}
