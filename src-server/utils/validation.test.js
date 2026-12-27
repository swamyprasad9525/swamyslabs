import { describe, expect, it } from 'vitest';
import { parseInvoiceListQuery, validateEnquiry, validateInvoiceInput, validatePublicEnquiry } from './validation.js';
import { getInvoice } from '../controllers/invoiceController.js';

describe('request validation helpers', () => {
  it('applies invoice pagination defaults', () => {
    expect(parseInvoiceListQuery({}).value).toMatchObject({ page: 1, limit: 20 });
  });

  it('rejects out-of-range pagination', () => {
    expect(parseInvoiceListQuery({ page: '0', limit: '20' }).error).toBeTruthy();
    expect(parseInvoiceListQuery({ page: '1', limit: '101' }).error).toBeTruthy();
    expect(parseInvoiceListQuery({ page: 'abc', limit: '20' }).error).toBeTruthy();
  });

  it('validates invoice line item quantities and rates', () => {
    const base = { buyer: { name: 'Buyer' }, consignee: { name: 'Receiver' } };
    expect(validateInvoiceInput({ ...base, lineItems: [{ description: 'Stone', qty: 0, rate: 10 }] }).error).toBeTruthy();
    expect(validateInvoiceInput({ ...base, lineItems: [{ description: 'Stone', qty: 1, rate: 10 }] }).error).toBeUndefined();
  });

  it('validates explicit supply state, rate and optional GST identifiers', () => {
    const valid = { buyer: { name: 'Buyer', stateCode: '37', gstin: '37ABCDE1234F1Z5' },
      consignee: { name: 'Receiver' }, placeOfSupply: 'KARNATAKA', placeOfSupplyStateCode: '29', taxRate: 18,
      lineItems: [{ description: 'Stone', qty: 1, rate: 10, hsnCode: '6802' }] };
    expect(validateInvoiceInput(valid).error).toBeUndefined();
    expect(validateInvoiceInput({ ...valid, placeOfSupplyStateCode: '37' }).error).toMatch(/supply/i);
    expect(validateInvoiceInput({ ...valid, taxRate: '' }).error).toMatch(/rate/i);
    expect(validateInvoiceInput({ ...valid, buyer: { ...valid.buyer, gstin: '29ABCDE1234F1Z5' } }).error).toMatch(/GSTIN/i);
    expect(validateInvoiceInput({ ...valid, lineItems: [{ ...valid.lineItems[0], hsnCode: 'ABC' }] }).error).toMatch(/HSN/i);
  });

  it('preserves bounded stone and project context for an enquiry', () => {
    const result = validateEnquiry({
      customerName: 'Architect',
      email: 'architect@example.com',
      phoneNumber: '+919999999999',
      productName: 'Tandur Yellow Limestone',
      productId: '1',
      productSlug: 'tandur-yellow-limestone',
      productUrl: '/stones/tandur-yellow-limestone',
      selectedFinish: 'Tumbled',
      company: 'Studio',
      projectLocation: 'Hyderabad',
      quantity: '2000 sq.ft',
    });

    expect(result.error).toBeUndefined();
    expect(result.value).toMatchObject({
      productId: '1',
      productSlug: 'tandur-yellow-limestone',
      productUrl: '/stones/tandur-yellow-limestone',
      selectedFinish: 'Tumbled',
      company: 'Studio',
      projectLocation: 'Hyderabad',
    });
  });

  const tradeQuote = {
    requestType: 'TRADE_QUOTE', source: 'STONE_ENQUIRY', customerName: 'Trade buyer',
    company: 'Example Stone Outlet', email: 'PURCHASING@example.com',
    productName: 'Tandur Yellow Limestone', quantity: '82.5', quantityUnit: 'm²',
    destinationCountry: 'United Kingdom', destinationPort: 'Felixstowe',
    format: 'Paving, 600 × 400 mm', selectedFinish: 'Tumbled', thickness: '20 mm',
  };

  it('accepts an email-only trade quote and retains the buyer specification', () => {
    const result = validatePublicEnquiry(tradeQuote);
    expect(result.error).toBeUndefined();
    expect(result.value).toMatchObject({
      source: 'STONE_ENQUIRY',
      contact: { company: 'Example Stone Outlet', email: 'purchasing@example.com', phone: '' },
      project: { location: 'United Kingdom · Felixstowe', destinationCountry: 'United Kingdom', destinationPort: 'Felixstowe', sourcePage: '/contact' },
      materialContext: { stoneName: 'Tandur Yellow Limestone', format: 'Paving, 600 × 400 mm', quantity: '82.5', quantityUnit: 'm²', finish: 'Tumbled', thickness: '20 mm' },
    });
  });

  it.each([
    ['company', ''], ['email', 'missing-at'], ['quantity', '0'],
    ['quantity', '1e4'], ['quantity', '1.0001'], ['quantityUnit', 'unknown'],
    ['phoneNumber', 'not-a-number'], ['destinationCountry', ''],
    ['source', 'PROJECT_PLANNER'], ['stage', 'READY_FOR_QUOTATION'],
  ])('rejects malformed or unauthorized quote field %s', (field, value) => {
    expect(validatePublicEnquiry({ ...tradeQuote, [field]: value }).error).toBeTruthy();
  });

  it('keeps a phone requirement for non-trade enquiry clients', () => {
    const legacy = { ...tradeQuote, requestType: undefined, phoneNumber: '' };
    expect(validatePublicEnquiry(legacy).error).toMatch(/phone/i);
    expect(validatePublicEnquiry({ ...legacy, phoneNumber: '+441234567890' }).error).toBeUndefined();
  });

  it('returns 400 for malformed invoice IDs without querying MongoDB', async () => {
    const response = {
      statusCode: 200,
      payload: null,
      status(code) { this.statusCode = code; return this; },
      json(payload) { this.payload = payload; return this; },
    };
    await getInvoice({ params: { id: 'not-an-object-id' } }, response);
    expect(response.statusCode).toBe(400);
    expect(response.payload.error).toMatch(/Invalid invoice ID/);
  });
});
