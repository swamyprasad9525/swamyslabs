import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { validateInvoiceInput } from '../src-server/utils/validation.js';
import { computeTotals, deriveTaxType, amountInWords } from '../src-server/utils/invoiceHelpers.js';

const origin = 'http://127.0.0.1:4173';
const seller = { name: 'QA Seller (synthetic)', gstin: '37ABCDE1234F1Z5', stateCode: '37', state: 'ANDHRA PRADESH', address: 'QA address' };
const browser = await chromium.launch({ headless: true });
const waitText = async (locator, expected) => {
  await locator.waitFor({ state: 'visible' });
  assert.match(await locator.innerText(), expected);
};

try {
  for (const mobile of [false, true]) {
    const context = await browser.newContext({ viewport: mobile ? { width: 390, height: 844 } : { width: 1440, height: 900 }, reducedMotion: 'reduce' });
    let posted = null;
    let invoice = null;
    let unexpected = [];
    await context.route('**/*', async route => {
      const request = route.request();
      const url = new URL(request.url());
      // All API requests are mocked; nothing is sent to a live service.
      if (url.origin !== origin) return route.abort();
      if (!url.pathname.startsWith('/api/')) return route.continue();
      const path = url.pathname;
      if (path === '/api/admin/login' && request.method() === 'POST') return route.fulfill({ json: { token: 'qa-token-only' } });
      if (path === '/api/invoices/seller-profile') return route.fulfill({ json: { seller } });
      if (path === '/api/catalog/products') return route.fulfill({ status: 503, json: { error: 'Use static catalog fallback' } });
      if (path === '/api/invoices' && request.method() === 'POST') {
        posted = request.postDataJSON();
        const validation = validateInvoiceInput(posted);
        if (validation.error) return route.fulfill({ status: 400, json: validation });
        const totals = computeTotals(posted.lineItems, posted.taxRate);
        invoice = { ...posted, ...totals, _id: 'qa-invoice', invoiceNumber: 'QA/2026', seller,
          taxType: deriveTaxType(posted.placeOfSupplyStateCode, seller.stateCode), amountInWords: amountInWords(totals.grandTotal) };
        return route.fulfill({ status: 201, json: { invoice } });
      }
      if (path === '/api/invoices/qa-invoice' && invoice) return route.fulfill({ json: { invoice } });
      unexpected.push(path);
      return route.fulfill({ status: 404, json: { error: 'Unexpected mock API request' } });
    });
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));

    await page.goto(origin + '/admin/invoices/new');
    await page.getByRole('heading', { name: 'Staff sign-in' }).waitFor();
    assert.match(page.url(), /\/admin\/login$/);
    await page.getByLabel('Admin password').fill('qa-only-password');
    await page.getByRole('button', { name: 'Sign in to workspace' }).click();
    await page.getByText(seller.name, { exact: true }).waitFor();
    if (mobile) await page.getByRole('button', { name: 'Open admin navigation' }).click();
    const nav = page.getByRole('navigation', { name: 'Primary admin navigation' });
    await nav.getByRole('link', { name: 'Products', exact: true }).waitFor();
    assert.equal(await nav.getByText('More tools', { exact: true }).count(), 0);
    assert.equal(await nav.getByRole('link', { name: 'Inventory', exact: true }).count(), 0);
    if (mobile) await page.getByRole('dialog', { name: 'Admin navigation' }).getByRole('button', { name: 'Close admin navigation' }).click();

    await page.getByLabel('Buyer name').fill('QA buyer');
    await page.getByRole('button', { name: 'Continue to items' }).click();
    await waitText(page.getByRole('alert'), /place of supply/i);
    await page.getByLabel('Place of supply (state)').selectOption(mobile ? 'ANDHRA PRADESH' : 'KARNATAKA');
    await page.getByLabel('Buyer GSTIN').fill('29ABCDE1234F1Z5');
    await page.getByRole('button', { name: 'Continue to items' }).click();
    await waitText(page.getByRole('alert'), /GSTIN/i);
    await page.getByLabel('Buyer GSTIN').fill('37ABCDE1234F1Z5');
    await page.getByRole('button', { name: 'Continue to items' }).click();
    await page.getByLabel('Description of goods').fill('QA stone');
    await page.getByLabel('Quantity', { exact: true }).fill('2');
    await page.getByLabel('Unit rate (₹)').fill('100');
    await page.getByLabel('HSN code').fill('123');
    await page.getByRole('button', { name: 'Continue to review' }).click();
    await waitText(page.getByRole('alert'), /HSN/i);
    await page.getByLabel('HSN code').fill('6802');
    await page.getByRole('button', { name: 'Continue to review' }).click();
    await waitText(page.getByRole('alert'), /GST rate/i);
    await page.getByLabel('GST rate (%)').fill('18');
    await page.getByRole('button', { name: 'Add line item' }).click();
    await page.getByRole('button', { name: 'Remove item 2' }).click();
    await page.getByRole('button', { name: 'Continue to review' }).click();
    await waitText(page.locator('.gst-studio__totals'), mobile ? /CGST \+ SGST/ : /IGST/);
    assert.match(await page.locator('.gst-studio__total-amount').innerText(), /236\.00/);
    await page.getByRole('button', { name: 'Preview A4' }).click();
    await page.getByRole('heading', { name: 'Draft A4 preview' }).waitFor();
    const doc = page.getByRole('region', { name: 'GST invoice draft preview' });
    await waitText(doc, /QA stone/);
    await page.getByRole('button', { name: 'Return to editor' }).click();
    await page.getByRole('button', { name: 'Preview A4' }).click();
    await page.getByRole('button', { name: 'Save invoice' }).click();
    await page.getByRole('region', { name: 'Invoice document' }).waitFor();
    assert.equal(posted.placeOfSupplyStateCode, mobile ? '37' : '29');
    assert.equal(invoice.taxType, mobile ? 'CGST_SGST' : 'IGST');
    assert.equal(invoice.grandTotal, 236);
    assert.equal(posted.lineItems.length, 1);
    assert.deepEqual(errors, []);
    assert.deepEqual(unexpected, []);
    console.log((mobile ? 'Mobile' : 'Desktop') + ' GST sign-in, navigation, validation, total, preview and mocked save PASS');
    await context.close();
  }
  console.log('Isolated browser smoke tests passed; no production API was called.');
} finally {
  await browser.close();
}
