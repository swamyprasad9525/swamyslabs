import assert from 'node:assert/strict';
import express from 'express';
import { chromium } from 'playwright';
import { createSeoHandler } from '../api/seo.js';
import { composeCatalog, publicCatalog } from '../src-server/services/catalogProducts.js';

const catalog = publicCatalog(composeCatalog([]));
const app = express();
app.get('/api/catalog/products', (_req, res) => res.json(catalog));
app.get('/sitemap.xml', createSeoHandler({ loadCatalog: async () => catalog }));
app.use(express.static('dist', { index: false }));
app.get('/admin/*', (_req, res) => res.sendFile('index.html', { root: 'dist' }));
app.use(createSeoHandler({ loadCatalog: async () => catalog }));
const server = app.listen(0, '127.0.0.1');
await new Promise(resolve => server.once('listening', resolve));
const origin = 'http://127.0.0.1:' + server.address().port;
let browser;
try {
  browser = await chromium.launch({ headless: true, ...(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {}) });
  const staticPage = await browser.newPage({ javaScriptEnabled: false, viewport: { width: 390, height: 844 } });
  const productPath = '/stones/' + catalog.items[0].slug;
  for (const path of ['/', '/about', '/stones', productPath, '/bethamcherla-stones']) {
    assert.equal((await staticPage.goto(origin + path)).status(), 200);
    assert.ok(await staticPage.locator('h1').isVisible(), path);
    assert.equal(await staticPage.locator('link[rel=canonical]').getAttribute('href'), 'https://swamyslabs.vercel.app' + path);
  }
  assert.equal((await staticPage.goto(origin + '/not-a-real-page')).status(), 404);
  assert.equal((await staticPage.goto(origin + '/sitemap.xml')).status(), 200);
  await staticPage.close();
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  // Fonts/analytics are external; no external requests are needed for regression.
  await page.route('**/*', route => route.request().url().startsWith(origin) ? route.continue() : route.abort());
  await page.goto(origin + productPath);
  await page.getByRole('heading', { name: catalog.items[0].name, level: 1 }).waitFor();
  await page.getByRole('button', { name: 'Add to project selection' }).click();
  await page.getByRole('heading', { name: /project selection/i }).waitFor();
  assert.equal(await page.locator('link[rel=canonical]').count(), 1);
  assert.deepEqual(errors, []);
  console.log('SEO browser smoke passed: actual SSR HTML without JavaScript, mobile product interaction and HTTP status.');
} finally {
  await browser?.close();
  await new Promise(resolve => server.close(resolve));
}
