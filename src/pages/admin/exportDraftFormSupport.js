import { exportLayoutFields } from '../../lib/exportLayoutFields';

export const EXPORT_DRAFTS_PATH = '/admin/export-drafts';
export const EXPORT_DRAFTS_API = '/api/admin/export-drafts';

export const TAX_OPTIONS = [
  ['UNCONFIRMED', 'Not confirmed'],
  ['LUT', 'LUT or bond · without payment of IGST'],
  ['IGST', 'With payment of IGST'],
];

export const newItem = () => ({ description: '', size: '', hsn: '', unit: '', quantity: '', unitPrice: '' });

export function todayInIndia() {
  const parts = new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit',
  }).formatToParts();
  return ['year', 'month', 'day'].map(key => parts.find(part => part.type === key)?.value).join('-');
}

export function draftFields(draft) {
  return draft?.fields && typeof draft.fields === 'object' ? draft.fields : draft || {};
}

const toText = value => value == null ? '' : String(value);

export function draftForm(draft) {
  const fields = draftFields(draft);
  return {
    ...Object.fromEntries(exportLayoutFields.map(([name]) => [name, toText(fields[name])])),
    invoiceDate: toText(fields.invoiceDate).slice(0, 10) || (draft ? '' : todayInIndia()),
    buyerName: toText(fields.buyerName),
    buyerAddress: toText(fields.buyerAddress),
    deliveryAddress: toText(fields.deliveryAddress),
    destinationCountry: toText(fields.destinationCountry),
    currency: toText(fields.currency).toUpperCase(),
    taxTreatment: TAX_OPTIONS.some(([value]) => value === fields.taxTreatment) ? fields.taxTreatment : 'UNCONFIRMED',
    reference: toText(fields.reference),
    notes: toText(fields.notes),
    items: Array.isArray(fields.items) && fields.items.length
      ? fields.items.map(item => Object.fromEntries(Object.keys(newItem()).map(key => [key, toText(item?.[key])])))
      : [newItem()],
  };
}

export function serializeDraft(form) {
  const fields = Object.fromEntries(
    Object.entries(form)
      .filter(([key]) => key !== 'items')
      .map(([key, value]) => [key, toText(value).trim()]),
  );
  fields.currency = fields.currency.toUpperCase();
  if (fields.currency && !/^[A-Z]{3}$/.test(fields.currency)) {
    throw new Error('Enter a three-letter currency code, such as USD or INR.');
  }
  fields.items = form.items.flatMap((row, index) => {
    const parts = Object.fromEntries(Object.keys(newItem()).map(key => [key, toText(row[key]).trim()]));
    const { description, size, hsn, unit, quantity, unitPrice } = parts;
    if (!Object.values(parts).some(Boolean)) return [];
    if (!description || !unit || !quantity || !unitPrice) {
      throw new Error(`Line ${index + 1}: enter a description, unit, quantity and unit price, or remove the line.`);
    }
    if (hsn && !/^\d{4}(?:\d{2})?(?:\d{2})?$/.test(hsn)) {
      throw new Error(`Line ${index + 1}: enter a 4-, 6-, or 8-digit HSN confirmed for this product.`);
    }
    const units = Number(quantity);
    const price = Number(unitPrice);
    if (!Number.isFinite(units) || units <= 0 || units > 100_000_000 || !Number.isFinite(price) || price < 0 || price > 1_000_000_000) {
      throw new Error(`Line ${index + 1}: quantity must be above zero and at most 100,000,000; unit price must be between zero and 1,000,000,000.`);
    }
    return [{ description, size, hsn, unit, quantity: units, unitPrice: price }];
  });
  return fields;
}

export function displayAmount(amount, currency) {
  if (amount === '' || amount == null || !Number.isFinite(Number(amount))) return 'Not calculated';
  const formatted = new Intl.NumberFormat('en-IN', {
    minimumFractionDigits: 2, maximumFractionDigits: 4,
  }).format(Number(amount));
  return currency ? `${currency} ${formatted}` : `${formatted} (currency not set)`;
}
