import { indiaInvoiceDate } from '../../../src-server/utils/invoiceHelpers.js';
import { gstStateByName, isOptionalGstinValid, isOptionalHsnValid, isExplicitTaxRateValid } from '../../../src-server/utils/gstInvoiceFields.js';

export const GST_STUDIO_STEPS = ['Buyer', 'Items', 'Review'];
const LOCAL_PARTY = { name: '', gstin: '', address: '', state: 'ANDHRA PRADESH', stateCode: '37' };

export const gstItem = key => ({ key, description: '', hsnCode: '', qty: '', unit: 'Sqm', rate: '' });

export function initialGstForm() {
  const date = indiaInvoiceDate();
  return {
    docType: 'Tax Invoice', invoiceNumber: '', customInvoice: false, invoiceDate: date,
    transactionType: 'Regular', copyType: 'ORIGINAL FOR RECIPIENT', poNumber: '', placeOfSupply: '',
    dispatchFrom: { address1: '31 KURNOOL ROAD', address2: 'BUGGANAPALLIBETAMCHE', place: 'Kurnool', pincode: '518599', state: 'ANDHRA PRADESH' },
    buyer: { ...LOCAL_PARTY }, sameAsbuyer: true,
    consignee: { ...LOCAL_PARTY, place: '', pincode: '' },
    lineItems: [gstItem(0)], packing: { totalCrates: '1', piecesPerCrate: '100' }, taxRate: '',
    partB: { mode: 'Road', vehicleType: 'Regular', vehicleNumber: '', docNoDate: date }, notes: '',
  };
}

export function firstGstError(form, seller, through = 2) {
  if (!seller) return { step: 0, field: 'gst-seller-status', message: 'Load the company billing details before continuing.' };
  if (!form.invoiceDate) return { step: 0, field: 'gst-invoice-date', message: 'Enter the invoice date.' };
  if (!form.buyer.name.trim()) return { step: 0, field: 'gst-buyer-name', message: 'Enter the buyer name.' };
  if (!form.sameAsbuyer && !form.consignee.name.trim()) return { step: 0, field: 'gst-consignee-name', message: 'Enter the name of the consignee receiving the goods.' };
  if (!isOptionalGstinValid(form.buyer.gstin, form.buyer.stateCode)) return { step: 0, field: 'gst-buyer-gstin', message: 'Enter a valid buyer GSTIN matching the selected state, or leave it blank if not applicable.' };
  if (!form.sameAsbuyer && !isOptionalGstinValid(form.consignee.gstin, form.consignee.stateCode)) return { step: 0, field: 'gst-consignee-gstin', message: 'Enter a valid consignee GSTIN matching the selected state, or leave it blank if not applicable.' };
  if (!gstStateByName(form.placeOfSupply)) return { step: 0, field: 'gst-supply-place', message: 'Confirm the place of supply state before continuing.' };
  if (through < 1) return null;
  for (const [index, item] of form.lineItems.entries()) {
    const message = 'Item ' + (index + 1) + ': ';
    const field = 'gst-item-' + item.key + '-';
    if (!item.description.trim()) return { step: 1, field: field + 'description', message: message + 'enter the product description.' };
    if (!isOptionalHsnValid(item.hsnCode)) return { step: 1, field: field + 'hsn', message: message + 'enter a verified 4, 6 or 8 digit HSN code, or leave it blank if not applicable.' };
    if (!Number.isFinite(Number(item.qty)) || Number(item.qty) <= 0) return { step: 1, field: field + 'qty', message: message + 'enter a quantity greater than zero.' };
    if (!Number.isFinite(Number(item.rate)) || Number(item.rate) <= 0) return { step: 1, field: field + 'rate', message: message + 'enter a unit rate greater than zero.' };
  }
  if (!isExplicitTaxRateValid(form.taxRate)) {
    return { step: 1, field: 'gst-tax-rate', message: 'Enter a GST rate between 0 and 100.' };
  }
  if (through < 2) return null;
  if (form.customInvoice && !form.invoiceNumber.trim()) return { step: 2, field: 'gst-custom-number', message: 'Enter your custom invoice number or use automatic numbering.' };
  return null;
}

export function gstInvoicePayload(form) {
  const { customInvoice, sameAsbuyer, ...data } = form;
  return {
    ...data,
    invoiceNumber: customInvoice ? form.invoiceNumber.trim() : '',
    transportMode: 'By ' + form.partB.mode,
    vehicleNumber: form.partB.vehicleNumber,
    dispatchFrom: {
      ...form.dispatchFrom,
      address: [form.dispatchFrom.address1, form.dispatchFrom.address2].map(value => value.trim()).filter(Boolean).join(', '),
    },
    placeOfSupply: form.placeOfSupply,
    placeOfSupplyStateCode: gstStateByName(form.placeOfSupply)?.code || '',
    lineItems: form.lineItems.map(({ key: _key, ...item }) => ({ ...item, description: item.description.trim() })),
    consignee: sameAsbuyer ? { ...form.buyer } : { ...form.consignee },
  };
}
