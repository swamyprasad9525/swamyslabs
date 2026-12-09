import { exportLayoutFields, exportSizeLimit } from '../../src/lib/exportLayoutFields.js';

const lengths = {
  ...Object.fromEntries(exportLayoutFields.map(([name, , max]) => [name, max])), buyerName: 160, buyerAddress: 500, deliveryAddress: 500, destinationCountry: 100, reference: 60, notes: 2000, invoiceDate: 10, currency: 3, taxTreatment: 16 };
const itemFields = new Set(['description', 'size', 'hsn', 'unit', 'quantity', 'unitPrice']);
const taxModes = new Set(['UNCONFIRMED', 'LUT', 'IGST']);
const isRecord = value => value != null && typeof value === 'object' && !Array.isArray(value);

const textField = (value, max, label) => {
  if (value == null) return '';
  if (typeof value !== 'string' || value.length > max) throw Error(`${label} must be text no longer than ${max} characters.`);
  return value.trim();
};

function decimal(value, min, max, label) {
  if (typeof value !== 'number' && (typeof value !== 'string' || value.trim() === '')) throw Error(`${label} is required.`);
  const n = Number(value);
  if (!Number.isFinite(n) || n < min || n > max) throw Error(`${label} is outside the permitted range.`);
  return n;
}

export function validateExportDraft(body) {
  try {
    if (!isRecord(body)) throw Error('Draft details are required.');
    if (Object.keys(body).some(key => !Object.hasOwn(lengths, key) && key !== 'items')) throw Error('Only export draft fields can be saved here.');
    const value = Object.fromEntries(Object.entries(lengths).map(([key, max]) => [key, textField(body[key], max, key)]));
    value.taxTreatment ||= 'UNCONFIRMED';
    if (!taxModes.has(value.taxTreatment)) throw Error('Choose a draft tax treatment from the list.');
    value.currency = value.currency.toUpperCase();
    if (value.currency && !/^[A-Z]{3}$/.test(value.currency)) throw Error('Currency must be a three-letter currency code.');
    if (value.invoiceDate) {
      const iso = /^\d{4}-\d{2}-\d{2}$/.test(value.invoiceDate) && Date.parse(`${value.invoiceDate}T00:00:00Z`);
      if (iso === false || !Number.isFinite(iso) || new Date(iso).toISOString().slice(0, 10) !== value.invoiceDate) throw Error('Enter a valid proposed invoice date.');
    }
    const items = body.items ?? [];
    if (!Array.isArray(items) || items.length > 100) throw Error('Use up to 100 draft items.');
    value.items = items.map((item, index) => {
      const row = `Item ${index + 1}`;
      if (!isRecord(item) || Object.keys(item).some(key => !itemFields.has(key))) throw Error(`${row} has an unsupported field.`);
      const clean = {
        description: textField(item.description, 240, `${row} description`),
        size: textField(item.size, exportSizeLimit, `${row} size`),
        hsn: textField(item.hsn, 8, `${row} HSN`), unit: textField(item.unit, 20, `${row} unit`),
        quantity: decimal(item.quantity, 0.000001, 1e8, `${row} quantity`),
        unitPrice: decimal(item.unitPrice, 0, 1e9, `${row} unit price`),
      };
      if (!clean.description || !clean.unit) throw Error(`${row} needs a description and unit.`);
      if (clean.hsn && !/^(?:\d{4}|\d{6}|\d{8})$/.test(clean.hsn)) throw Error(`${row} HSN must contain 4, 6 or 8 digits, or be blank for review.`);
      return clean;
    });
    const approx = value.items.reduce((sum, line) => sum + line.quantity * line.unitPrice, 0);
    if (approx > 1e12) throw Error('Draft total is outside the supported range.');
    return { value };
  } catch (error) { return { error: error.message }; }
}

export function computeDraftTotals(draft) {
  // Commercial estimate only. Do not apply a guessed exchange rate, GST rate, or INR valuation.
  // Leave unconfirmed and IGST-paid totals unset; this form cannot issue an invoice.
  const raw = (draft.items || []).reduce((sum, line) => sum + line.quantity * line.unitPrice, 0);
  const subtotal = Number(raw.toPrecision(15));
  const tax = draft.taxTreatment === 'LUT' ? 0 : null;
  return { subtotal, tax, total: tax === 0 ? subtotal : null };
}
