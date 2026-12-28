import { createHash } from 'node:crypto';
import ExcelJS from 'exceljs';

export const activeInvoiceFilter = Object.freeze({ archivedAt: null });

const hash = (value) => createHash('sha256').update(value).digest('hex');
export function customerKey(value) {
  return String(value ?? '').normalize('NFKC').toUpperCase()
    .replace(/^[\s]*(?:M\s*\/\s*S\.?|M\/S\.)\s*/i, '')
    .replace(/[^\p{L}\p{N}]/gu, '');
}
function safeText(value, max) {
  return typeof value === 'string' && value.trim().length > 0 && value.trim().length <= max &&
    !Array.from(value).some((character) => character.charCodeAt(0) < 32 || character.charCodeAt(0) === 127) ? value.trim() : null;
}
export function validateCustomerNames(body) {
  if (!body || Object.keys(body).some((key) => key !== 'names') || !Array.isArray(body.names) ||
      body.names.length < 1 || body.names.length > 500) {
    return { error: 'Provide a JSON summary containing 1–500 customer names only.' };
  }
  const unique = new Map();
  for (const raw of body.names) {
    const name = safeText(raw, 160);
    if (!name || !customerKey(name) || /[@\d]{8,}|@/.test(name)) return { error: 'Use buyer names only, without email or phone details.' };
    const key = customerKey(name);
    if (!unique.has(key)) unique.set(key, { _id: hash(key), name });
  }
  return { records: [...unique.values()] };
}
export function collectInvoiceCustomers(archiveNames, issuedNames, importedNames) {
  const result = new Map();
  for (const [names, source] of [[archiveNames, 'Historical archive'], [issuedNames, 'GST invoice'], [importedNames, 'Imported invoice']]) {
    for (const name of names) {
      const key = customerKey(name);
      if (!key || !name?.trim()) continue;
      if (!result.has(key)) result.set(key, { name: name.trim(), sources: [] });
      const row = result.get(key);
      if (!row.sources.includes(source)) row.sources.push(source);
    }
  }
  return [...result.values()].sort((a, b) => a.name.localeCompare(b.name, 'en'));
}
export function isoDate(value) {
  if (value instanceof Date && !Number.isNaN(value.getTime())) return value.toISOString().slice(0, 10);
  if (typeof value !== 'string') return null;
  const text = value.trim();
  let result = text;
  const dmy = /^(\d{1,2})[./-](\d{1,2})[./-](\d{4})$/.exec(text);
  if (dmy) result = `${dmy[3]}-${dmy[2].padStart(2, '0')}-${dmy[1].padStart(2, '0')}`;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(result)) return null;
  const date = new Date(`${result}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === result ? result : null;
}
export function financialYear(date) {
  const year = Number(date.slice(0, 4));
  return Number(date.slice(5, 7)) < 4 ? year - 1 : year;
}
export function validateHistoricalInvoice(body) {
  if (!body || body.confirmed !== true || Object.keys(body).some((k) =>
    !['confirmed', 'invoiceNumber', 'invoiceDate', 'buyerName', 'grandTotal', 'sourceFormat'].includes(k))) {
    return { error: 'Review the original document and confirm the invoice details.' };
  }
  const invoiceNumber = safeText(body.invoiceNumber, 80);
  const buyerName = safeText(body.buyerName, 160);
  const invoiceDate = isoDate(body.invoiceDate);
  const grandTotal = body.grandTotal;
  if (!invoiceNumber || !buyerName || !invoiceDate || typeof grandTotal !== 'number' ||
      !Number.isFinite(grandTotal) || grandTotal < 0 || grandTotal > 1e12 ||
      !['XLSX', 'MANUAL'].includes(body.sourceFormat)) return { error: 'Enter a valid original invoice number, date, buyer, and total.' };
  if (invoiceDate > new Date().toISOString().slice(0, 10)) return { error: 'Existing invoices cannot have a future date.' };
  return { record: {
    _id: hash(`${financialYear(invoiceDate)}:${invoiceNumber.replace(/\s+/g, '').toUpperCase()}`),
    invoiceNumber, invoiceDate, buyerName, grandTotal: Math.round(grandTotal * 100) / 100,
    sourceFormat: body.sourceFormat,
  } };
}
// Bound the ZIP central directory before loading an XLSX. Reject ZIP64, excessive
// entry counts, corrupt offsets and uncompressed sizes. No formula evaluation.
export function isBoundedXlsx(buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.length < 22 || buffer.length > 1024 * 1024 ||
      buffer.readUInt32LE(0) !== 0x04034b50) return false;
  let e = buffer.length - 22;
  while (e >= Math.max(0, buffer.length - 65557) && buffer.readUInt32LE(e) !== 0x06054b50) e--;
  if (e < 0 || e < buffer.length - 65557 || e + 22 + buffer.readUInt16LE(e + 20) !== buffer.length) return false;
  if (buffer.readUInt16LE(e + 4) || buffer.readUInt16LE(e + 6)) return false;
  const entries = buffer.readUInt16LE(e + 10);
  const size = buffer.readUInt32LE(e + 12);
  let pos = buffer.readUInt32LE(e + 16);
  if (!entries || entries > 128 || pos + size !== e) return false;
  let total = 0;
  for (let i = 0; i < entries; i++) {
    if (pos + 46 > e || buffer.readUInt32LE(pos) !== 0x02014b50) return false;
    const expanded = buffer.readUInt32LE(pos + 24);
    if (expanded > 5 * 1024 * 1024 || (total += expanded) > 8 * 1024 * 1024) return false;
    pos += 46 + buffer.readUInt16LE(pos + 28) + buffer.readUInt16LE(pos + 30) + buffer.readUInt16LE(pos + 32);
  }
  return pos === e;
}
function value(cell) {
  const v = cell.value;
  if (v && typeof v === 'object' && !(v instanceof Date)) {
    if ('result' in v) return v.result;
    if (Array.isArray(v.richText)) return v.richText.map((t) => t.text).join('');
    return null;
  }
  return v;
}
export async function previewHistoricalWorkbook(buffer) {
  if (!isBoundedXlsx(buffer)) throw new Error('Choose a valid XLSX file under 1 MB.');
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(buffer);
  const sheet = wb.worksheets.find((s) => /^GST\s+INVOICE$/i.test(String(value(s.getCell('A1')) || '').trim()) &&
    /^SWAMY\s+SLABS\s+INDUSTRIES$/i.test(String(value(s.getCell('A2')) || '').trim()) &&
    /^NAME\s*:?$/i.test(String(value(s.getCell('A16')) || '').trim()));
  if (!sheet) throw new Error('This is not the recognised Swamy Slabs domestic GST workbook layout.');
  const invoiceNumber = String(value(sheet.getCell('C8')) ?? '').trim();
  const invoiceDate = isoDate(value(sheet.getCell('C10'))) || '';
  const buyerName = String(value(sheet.getCell('C16')) ?? '').trim().split(/\r?\n/)[0];
  const totals = new Set();
  for (let r = 24; r <= Math.min(sheet.rowCount, 300); r++) {
    const label = [value(sheet.getCell(`J${r}`)), value(sheet.getCell(`K${r}`))];
    if (!label.some((v) => String(v || '').trim().toUpperCase() === 'TOTAL')) continue;
    const amount = value(sheet.getCell(`L${r}`));
    if (typeof amount === 'number' && Number.isFinite(amount) && amount >= 0) totals.add(amount);
  }
  return { invoiceNumber, invoiceDate, buyerName, grandTotal: totals.size === 1 ? [...totals][0] : null, sourceFormat: 'XLSX' };
}
