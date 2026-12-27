import { describe, expect, it } from 'vitest';
import { firstGstError, gstInvoicePayload, gstItem, initialGstForm } from './gstStudioData';

const issuer = { stateCode: '37' };
const filled = () => {
  const form = initialGstForm();
  form.buyer = { ...form.buyer, name: 'Sample buyer' };
  form.placeOfSupply = 'ANDHRA PRADESH';
  form.taxRate = '18';
  form.lineItems = [{ ...gstItem(10), description: ' Sample stone ', qty: '2', rate: '100' }];
  return form;
};

describe('GST studio invoice workflow', () => {
  it('validates each step without requiring later inputs', () => {
    const state = filled();
    state.lineItems[0].rate = '';
    expect(firstGstError(state, issuer, 0)).toBeNull();
    expect(firstGstError(state, issuer, 1)).toMatchObject({ field: 'gst-item-10-rate', step: 1 });
    state.sameAsbuyer = false;
    expect(firstGstError(state, issuer, 2)).toMatchObject({ field: 'gst-consignee-name', step: 0 });
    expect(firstGstError(state, null)).toMatchObject({ field: 'gst-seller-status' });
  });

  it('does not let the user advance with empty or out-of-range GST', () => {
    const state = filled();
    for (const value of ['', -1, 101]) {
      state.taxRate = value;
      expect(firstGstError(state, issuer, 2)).toMatchObject({ field: 'gst-tax-rate' });
    }
    state.taxRate = 0;
    expect(firstGstError(state, issuer, 2)).toBeNull();
  });

  it('requires explicit supply state and validates optional IDs', () => {
    const state = filled();
    state.placeOfSupply = '';
    expect(firstGstError(state, issuer, 0)).toMatchObject({ field: 'gst-supply-place' });
    state.placeOfSupply = 'KARNATAKA';
    expect(gstInvoicePayload(state)).toMatchObject({ placeOfSupply: 'KARNATAKA', placeOfSupplyStateCode: '29' });
    state.buyer.gstin = '29ABCDE1234F1Z5';
    expect(firstGstError(state, issuer, 0)).toMatchObject({ field: 'gst-buyer-gstin' });
    state.buyer.gstin = '37ABCDE1234F1Z5';
    state.lineItems[0].hsnCode = '680';
    expect(firstGstError(state, issuer, 1)).toMatchObject({ field: 'gst-item-10-hsn' });
    state.lineItems[0].hsnCode = '6802';
    expect(firstGstError(state, issuer, 2)).toBeNull();
  });

  it('keeps custom numbers, shipping and transport payloads compatible', () => {
    const state = filled();
    state.customInvoice = true;
    expect(firstGstError(state, issuer, 2)).toMatchObject({ step: 2, field: 'gst-custom-number' });
    state.invoiceNumber = ' TEST-ONLY/2026 ';
    state.partB.mode = 'Rail';
    const body = gstInvoicePayload(state);
    expect(body).toMatchObject({ invoiceNumber: 'TEST-ONLY/2026', transportMode: 'By Rail', consignee: state.buyer });
    expect(body.lineItems[0]).toMatchObject({ description: 'Sample stone', hsnCode: '' });
    expect(body.lineItems[0]).not.toHaveProperty('key');
    expect(body).not.toHaveProperty('customInvoice');
    state.sameAsbuyer = false;
    state.consignee.name = 'Separate consignee';
    expect(gstInvoicePayload(state).consignee.name).toBe('Separate consignee');
  });
});
