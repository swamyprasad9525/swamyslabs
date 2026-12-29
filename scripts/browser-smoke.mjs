import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { chromium } from 'playwright';
import ExcelJS from 'exceljs';
import { buildGstInvoiceWorkbook } from '../src-server/utils/gstInvoiceWorkbook.js';
import { validateInvoiceInput } from '../src-server/utils/validation.js';
import { computeTotals, deriveTaxType, amountInWords } from '../src-server/utils/invoiceHelpers.js';

const origin = 'http://127.0.0.1:4173';
const seller = { name: 'QA Seller (synthetic)', gstin: '37ABCDE1234F1Z5', stateCode: '37', state: 'ANDHRA PRADESH', address: 'QA address' };
const browser = await chromium.launch({ headless: true, ...(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {}) });
const waitText = async (locator, expected) => {
  await locator.waitFor({ state: 'visible' });
  assert.match(await locator.innerText(), expected);
};

const copies = [
  ['ORIGINAL FOR RECIPIENT', 'ORIGINAL'],
  ['DUPLICATE FOR TRANSPORTER', 'DUPLICATE'],
  ['TRIPLICATE FOR SUPPLIER', 'TRIPLICATE'],
];
async function assertSheet(sheet, mobile) {
  await waitText(sheet.locator('.gst-sheet__seller'), /QA Seller/);
  assert.equal(await sheet.locator('.gst-sheet__gstin').innerText(), 'GSTIN : ' + seller.gstin);
  await sheet.getByText(seller.address, { exact: true }).waitFor();
  const cells = await sheet.locator('.gst-sheet__subtotal td').allTextContents();
  assert.deepEqual(cells.slice(4), mobile
    ? ['9%', '9', '9%', '9.01', '', '']
    : ['', '', '', '', '18%', '18.01']);
  await assertBorders(sheet);
}
async function assertBorders(sheet) {
  await sheet.waitFor({ state: 'visible' });
  const borders = await sheet.evaluate(async el => {
    // Layout selection can remount the paper; measure after it has painted.
    const read = () => {
      const style = getComputedStyle(el);
      return ['Top', 'Right', 'Bottom', 'Left'].map(side => [
        side, style['border' + side + 'Style'], style['border' + side + 'Width'], style['border' + side + 'Color'],
      ]);
    };
    let edges = read();
    for (let i = 0; i < 30 && edges.some(([, style, width, color]) =>
      style !== 'solid' || !(parseFloat(width) > 0) || color !== 'rgb(0, 0, 0)'); i++) {
      await new Promise(requestAnimationFrame);
      edges = read();
    }
    return edges;
  });
  for (const [side, style, width, color] of borders) {
    const details = await sheet.getAttribute('class') + ': ' + JSON.stringify(borders);
    assert.equal(style, 'solid', side + ' border style: ' + details);
    // At fractional device scales, Chromium can report subpixel widths;
    // require a visible nonzero solid black edge, not a particular CSS width.
    assert.ok(parseFloat(width) > 0, side + ' border width: ' + details);
    assert.equal(color, 'rgb(0, 0, 0)', side + ' border color: ' + details);
  }
}

const exportFailures = [];
try {
  for (const mobile of [false, true]) {
    const context = await browser.newContext({ viewport: mobile ? { width: 390, height: 844 } : { width: 1440, height: 900 }, reducedMotion: 'reduce' });
    let posted = null;
    let invoice = null;
    let unexpected = [];
    let mockProduct = null;
    let expired = false;
    let testArchived = false;
    const invoiceCustomerNames = [];
    const historicalRecords = [];
    const productWrites = [];
    const archive = {
      docsDated: 10,
      families: [{ material: 'QA limestone', mentions: 6 }, { material: 'QA granite', mentions: 2 }],
      documentsByMonth: [{ month: '2025-12', count: 3 }, { month: '2026-01', count: 5 }, { month: '2026-03', count: 2 }],
    };
    await context.route('**/*', async route => {
      const request = route.request();
      const url = new URL(request.url());
      // All API requests are mocked; nothing is sent to a live service.
      if (url.origin !== origin) return route.abort();
      if (!url.pathname.startsWith('/api/')) return route.continue();
      const path = url.pathname;
      if (path === '/api/admin/login' && request.method() === 'POST') return route.fulfill({ json: { token: 'qa-token-only' } });
      if (path === '/api/admin/business-records/overview') {
        assert.equal(request.headers().authorization, 'Bearer qa-token-only');
        if (expired) return route.fulfill({ status: 401, json: { error: 'Expired synthetic session' } });
        return route.fulfill({ json: { issued: invoice && !testArchived ? 1 : 0, billed: !testArchived ? invoice?.grandTotal || 0 : 0, imported: historicalRecords.length, customers: invoiceCustomerNames.length, drafts: 2, months: [] } });
      }
      if (path === '/api/admin/export-drafts/archive-summary') {
        assert.equal(request.method(), 'GET');
        assert.equal(request.headers().authorization, 'Bearer qa-token-only');
        if (expired) return route.fulfill({ status: 401, json: { error: 'Expired synthetic session' } });
        return route.fulfill({ json: archive });
      }
      if (path === '/api/admin/products' || path === '/api/admin/products/qa-only-product') {
        assert.equal(request.headers().authorization, 'Bearer qa-token-only');
        const method = request.method();
        if (method === 'GET' && path === '/api/admin/products') return route.fulfill({ json: { items: mockProduct ? [mockProduct] : [] } });
        const data = request.postDataJSON();
        productWrites.push({ method, data });
        if (method === 'POST' && path === '/api/admin/products') {
          assert.equal(data.slug, 'qa-only-product');
          assert.equal(data.status, 'DRAFT');
          mockProduct = { ...data, id: 'qa-only-id', revision: 1, historical: [], aliases: [] };
        } else if (mockProduct && data.revision === mockProduct.revision && path.endsWith('/qa-only-product')) {
          mockProduct = {
            ...mockProduct, ...(method === 'DELETE' ? { status: 'ARCHIVED' } : data), revision: mockProduct.revision + 1,
          };
        } else {
          return route.fulfill({ status: 409, json: { error: 'Unexpected synthetic product revision' } });
        }
        return route.fulfill({ status: method === 'POST' ? 201 : 200, json: { item: mockProduct } });
      }
      if (path === '/api/admin/customers') return route.fulfill({ json: { customers: [], total: 0, pages: 0 } });
      if (path === '/api/admin/business-records/customers/contact') {
        const { phone, email } = request.postDataJSON();
        return route.fulfill({ json: { phone, email, revision: 1 } });
      }
      if (path === '/api/admin/business-records/customers') return route.fulfill({ json: { customers: invoiceCustomerNames.map(name => ({ name, sources: ['Historical archive'] })), total: invoiceCustomerNames.length } });
      if (path === '/api/admin/business-records/customers/import') {
        assert.equal(request.headers().authorization, 'Bearer qa-token-only');
        assert.deepEqual(request.postDataJSON(), { names: ['QA Archive Buyer'] });
        invoiceCustomerNames.push('QA Archive Buyer');
        return route.fulfill({ status: 201, json: { added: 1, alreadyPresent: 0 } });
      }
      if (path === '/api/admin/business-records/invoice-preview') {
        assert.match(request.headers()['content-type'], /^multipart\/form-data; boundary=/i);
        return route.fulfill({ json: { preview: { invoiceNumber: 'OLD-QA/2024', invoiceDate: '2024-05-01', buyerName: 'QA Historical Buyer', grandTotal: 112, sourceFormat: 'XLSX' } } });
      }
      if (path === '/api/admin/business-records/historical-invoices') {
        if (request.method() === 'GET') return route.fulfill({ json: { records: historicalRecords, total: historicalRecords.length, page: 1, pages: 1 } });
        const body = request.postDataJSON();
        assert.deepEqual(body, { invoiceNumber: 'OLD-QA/2024', invoiceDate: '2024-05-01', buyerName: 'QA Historical Buyer', grandTotal: 112, sourceFormat: 'XLSX', confirmed: true });
        historicalRecords.push({ ...body, _id: 'qa-existing' });
        return route.fulfill({ status: 201, json: { success: true } });
      }
      if (path === '/api/invoices' && request.method() === 'GET') {
        const invoices = invoice && (url.searchParams.get('archived') === 'true') === testArchived ? [invoice] : [];
        return route.fulfill({ json: { invoices, total: invoices.length, pages: 1 } });
      }
      if (path === '/api/invoices/qa-invoice/test-archive') {
        assert.deepEqual(request.postDataJSON(), { invoiceNumber: invoice.invoiceNumber, buyerName: invoice.buyer.name, archived: true });
        testArchived = true;
        return route.fulfill({ json: { success: true } });
      }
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
      if (path === '/api/invoices/qa-invoice/excel' && invoice) {
        const bytes = await buildGstInvoiceWorkbook(invoice).xlsx.writeBuffer();
        return route.fulfill({ body: Buffer.from(bytes), contentType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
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
    await page.getByText('Sign in with your admin password to manage products, invoices and reports.', { exact: true }).waitFor();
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
    await page.getByLabel('Quantity', { exact: true }).fill('1');
    await page.getByLabel('Unit rate (₹)').fill('100.05');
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
    assert.match(await page.locator('.gst-studio__total-amount').innerText(), /118\.06/);
    await page.getByRole('button', { name: 'Preview A4' }).click();
    await page.getByRole('heading', { name: 'Draft A4 preview' }).waitFor();
    const doc = page.getByRole('region', { name: 'GST invoice draft preview' });
    await waitText(doc, /QA stone/);
    await assertSheet(doc.locator('.gst-sheet'), mobile);
    await page.getByRole('button', { name: 'Return to editor' }).click();
    await page.getByRole('button', { name: 'Preview A4' }).click();
    await page.getByRole('button', { name: 'Save invoice' }).click();
    await page.getByRole('region', { name: 'Invoice document' }).waitFor();
    assert.equal(posted.placeOfSupplyStateCode, mobile ? '37' : '29');
    assert.equal(invoice.taxType, mobile ? 'CGST_SGST' : 'IGST');
    assert.equal(invoice.taxAmount, 18.01);
    assert.equal(invoice.grandTotal, 118.06);
    assert.equal(posted.lineItems.length, 1);

    // Exercise all three issued-copy labels via a synthetic saved record.
    // Print media is checked before Chromium renders each A4 PDF.
    for (const [copyType, label] of copies) {
      invoice = { ...invoice, copyType };
      await page.reload();
      const savedDoc = page.getByRole('region', { name: 'Invoice document' });
      const sheet = savedDoc.locator('.gst-sheet');
      await waitText(sheet.locator('.gst-sheet__banner span'), new RegExp('^' + label + '$'));
      await assertSheet(sheet, mobile);
      await page.emulateMedia({ media: 'print' });
      await assertSheet(sheet, mobile);
      const pdf = await page.pdf({ format: 'A4', preferCSSPageSize: true, printBackground: true });
      assert.equal(pdf.subarray(0, 5).toString(), '%PDF-');
      assert.ok(pdf.length > 1000);
      await page.emulateMedia({ media: 'screen' });

      const [download] = await Promise.all([
        page.waitForEvent('download'),
        page.getByRole('button', { name: 'Download Excel' }).click(),
      ]);
      assert.match(download.suggestedFilename(), /\.xlsx$/);
      assert.equal(await download.failure(), null);
      const workbook = new ExcelJS.Workbook();
      await workbook.xlsx.readFile(await download.path());
      const worksheet = workbook.getWorksheet('Invoice');
      assert.equal(worksheet.getCell('N1').value, label);
      assert.equal(worksheet.getCell('A2').value, seller.name);
      assert.equal(worksheet.getCell('L41').value, 118.06);
      assert.equal(worksheet.getCell('A1').border.top.style, 'medium');
      assert.equal(worksheet.getCell('A1').border.left.style, 'medium');
      assert.equal(worksheet.getCell('O45').border.right.style, 'medium');
      assert.equal(worksheet.getCell('O45').border.bottom.style, 'medium');
      if (mobile) {
        assert.equal(worksheet.getCell('K39').value, 9);
        assert.equal(worksheet.getCell('M39').value, 9.01);
      } else assert.equal(worksheet.getCell('O39').value, 18.01);
      await download.delete();
      console.log((mobile ? 'Mobile' : 'Desktop') + ' ' + label + ' GST print/PDF and XLSX PASS');
    }

    // Catalog browsing uses the existing static fallback and local reference
    // photo; no third-party image or live catalog API is requested.
    await page.goto(origin + '/stones');
    await page.getByRole('searchbox', { name: 'Search materials' }).fill('Tandur Yellow Limestone');
    await page.getByRole('link', { name: 'Explore Tandur Yellow Limestone', exact: true }).click();
    await page.getByRole('heading', { name: 'Tandur Yellow Limestone', exact: true }).waitFor();
    const photo = page.getByRole('img', { name: 'Tandur Yellow Limestone reference photo', exact: true });
    await photo.waitFor();
    assert.ok(await photo.evaluate(async el => { await el.decode(); return el.naturalWidth > 0; }));
    await page.getByRole('button', { name: 'Add to project selection' }).click();
    await page.getByRole('button', { name: 'Review project selection' }).waitFor();
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), 'Public detail viewport overflow');

    try {
      await page.goto(origin + '/admin/export-drafts/new');
      await page.getByRole('button', { name: 'Preview invoice layout' }).click();
      const exportPreview = page.getByRole('region', { name: 'Legacy export invoice draft preview' });
      await waitText(exportPreview, /DRAFT \/ NOT FOR ISSUE/);
      await assertBorders(exportPreview.locator('.gst-sheet--export'));
      await exportPreview.getByLabel('Print layout').selectOption('commercial');
      await assertBorders(exportPreview.locator('.legacy-export-draft-paper'));
      console.log((mobile ? 'Mobile' : 'Desktop') + ' export draft grid and commercial preview borders PASS');
    } catch (error) {
      exportFailures.push((mobile ? 'Mobile: ' : 'Desktop: ') + error.message);
      console.error(exportFailures.at(-1));
    }

    // All staff product writes below are intercepted; even archive/restore
    // operates on a single in-memory record, never the existing catalogue.
    await page.goto(origin + '/admin/products');
    await page.getByText('No products match those filters.').waitFor();
    await page.getByRole('button', { name: 'Add product', exact: true }).click();
    await page.getByLabel('Product name', { exact: true }).fill('QA Only Product');
    await page.getByLabel('Material family', { exact: true }).fill('Limestone');
    assert.equal(await page.getByLabel('URL slug').inputValue(), 'qa-only-product');
    await page.getByLabel('Short description').fill('Synthetic listing only');
    await page.getByRole('button', { name: 'Create product' }).click();
    await page.getByText('Saved as a private draft.', { exact: true }).waitFor();
    assert.equal(mockProduct.revision, 1);
    await page.getByLabel('Product name', { exact: true }).fill('QA Only Product Edited');
    await page.getByLabel('Visibility').selectOption('LIVE');
    await page.getByRole('button', { name: 'Save changes' }).click();
    await page.getByText('Saved and published.', { exact: true }).waitFor();
    assert.equal(mockProduct.name, 'QA Only Product Edited');
    assert.equal(mockProduct.slug, 'qa-only-product');
    assert.equal(mockProduct.status, 'LIVE');
    await page.getByRole('searchbox', { name: 'Search products' }).fill('QA Only Product Edited');
    await page.getByRole('button', { name: 'Edit QA Only Product Edited' }).waitFor();
    page.once('dialog', dialog => dialog.accept());
    await page.getByRole('button', { name: 'Archive', exact: true }).click();
    await page.getByText('Archived; hidden from the storefront.', { exact: true }).waitFor();
    assert.equal(mockProduct.status, 'ARCHIVED');
    await page.getByRole('button', { name: 'Restore as draft' }).click();
    await page.getByText('Saved as a private draft.', { exact: true }).waitFor();
    assert.equal(mockProduct.status, 'DRAFT');
    assert.equal(mockProduct.revision, 4);
    assert.deepEqual(productWrites.map(({ method, data }) => [method, data.revision ?? null]),
      [['POST', null], ['PATCH', 1], ['DELETE', 2], ['PATCH', 3]]);
    console.log((mobile ? 'Mobile' : 'Desktop') + ' admin product create, edit, publish, archive and restore (mocked) PASS');

    // Private imports and archive controls on the actual mobile/desktop UI.
    await page.goto(origin + '/admin/customers');
    await page.getByRole('heading', { name: 'Invoice customers' }).waitFor();
    await page.getByText('Import historical customer names', { exact: true }).click();
    await page.getByLabel('Customer-names JSON').setInputFiles({ name: 'qa-customers.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify({ names: ['QA Archive Buyer'] })) });
    await page.getByRole('button', { name: 'Import names' }).click();
    await page.getByText('1 customer names added; 0 already present. Existing records were kept.', { exact: true }).waitFor();
    await page.getByRole('button', { name: 'Add contact' }).click();
    await page.getByLabel('Phone', { exact: true }).fill('+44 20 7946 0000');
    await page.getByLabel('Email', { exact: true }).fill('buyer@example.org');
    await page.getByRole('button', { name: 'Save contact' }).click();
    await page.locator('a[href="tel:+442079460000"]').waitFor();
    await page.getByLabel('Search invoice customers').fill('buyer@example');
    await page.locator('a[href="mailto:buyer@example.org"]').waitFor();
    await page.goto(origin + '/admin/invoices');
    await page.getByText('Upload existing invoice', { exact: true }).click();
    await page.getByLabel('Original GST invoice workbook (.xlsx)').setInputFiles({ name: 'qa-invoice.xlsx', mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', buffer: Buffer.from('mock XLSX preview fixture') });
    await page.getByLabel('Original invoice number').waitFor();
    await page.getByText('Workbook read. Verify every field against the original invoice before saving.', { exact: true }).waitFor();
    await page.getByLabel('I verified these details against a previously issued domestic GST invoice.').check();
    await page.getByRole('button', { name: 'Save existing invoice' }).click();
    await page.getByText('OLD-QA/2024', { exact: true }).waitFor();
    await page.getByRole('button', { name: 'Archive test', exact: true }).click();
    await page.getByRole('button', { name: 'Confirm archive test', exact: true }).click();
    await page.getByText('Test invoice archived. Original record and number retained.', { exact: true }).waitFor();
    await page.getByRole('button', { name: 'View archived test invoices' }).click();
    await page.getByRole('button', { name: 'Restore', exact: true }).waitFor();
    assert.equal(testArchived, true);
    console.log((mobile ? 'Mobile' : 'Desktop') + ' customer import, existing invoice preview/save, reversible test archive UI (mocked) PASS');

    // Verify the actual chart/filter/export UI using synthetic historical data.
    await page.goto(origin + '/admin/dashboard');
    await page.getByRole('heading', { name: 'Staff overview' }).waitFor();
    const monthly = page.getByRole('region', { name: 'Documents by month' });
    await waitText(page.getByRole('link', { name: /Imported GST references/ }), /Imported GST references\s*1/);
    await waitText(page.getByRole('link', { name: /Invoice customer names/ }), /Invoice customer names\s*1/);
    await waitText(page.getByRole('link', { name: /Issued domestic GST invoices/ }), /Issued domestic GST invoices\s*0/);
    await waitText(monthly.locator('.monthly-report__measures'), /Dated documents · all years\s*10/);
    await page.getByText('QA limestone', { exact: true }).waitFor();
    await monthly.getByLabel('Calendar year').selectOption('2026');
    await waitText(monthly.locator('.monthly-report__measures'), /Dated documents · 2026\s*7/);
    await monthly.getByText('View monthly counts', { exact: false }).click();
    await monthly.getByRole('row', { name: 'January 2026 5' }).waitFor();
    await monthly.getByRole('row', { name: 'March 2026 2' }).waitFor();
    const [csv] = await Promise.all([
      page.waitForEvent('download'), monthly.getByRole('button', { name: 'Download monthly CSV' }).click(),
    ]);
    assert.equal(csv.suggestedFilename(), 'swamy-invoice-archive-2026.csv');
    const csvText = await readFile(await csv.path(), 'utf8');
    assert.equal(csvText, 'month,documents\r\n2026-01,5\r\n2026-03,2\r\n');
    await csv.delete();
    console.log((mobile ? 'Mobile' : 'Desktop') + ' dashboard totals, year filter, chart data and CSV (mocked) PASS');

    await page.goto(origin + '/admin/export-archive');
    await page.getByText('Existing monthly archive data is preserved. Import is disabled to prevent overwriting it.', { exact: true }).waitFor();
    assert.equal(await page.getByRole('button', { name: 'Save private report' }).count(), 0);
    await page.goto(origin + '/admin/dashboard');
    await page.getByRole('heading', { name: 'Staff overview' }).waitFor();
    await page.getByRole('region', { name: 'Documents by month' }).waitFor();
    console.log((mobile ? 'Mobile' : 'Desktop') + ' existing archive import protection PASS');

    expired = true;
    await page.reload();
    await page.getByRole('heading', { name: 'Staff sign-in' }).waitFor();
    assert.match(page.url(), /\/admin\/login$/);
    console.log((mobile ? 'Mobile' : 'Desktop') + ' expired admin session redirect PASS');

    assert.deepEqual(errors, []);
    assert.deepEqual(unexpected, []);
    console.log((mobile ? 'Mobile' : 'Desktop') + ' GST sign-in, navigation, validation, total, preview, mocked save and public catalogue PASS');
    await context.close();
  }
  assert.deepEqual(exportFailures, [], 'Export draft border checks failed');
  console.log('Isolated browser smoke tests passed; no production API was called.');
} finally {
  await browser.close();
}

