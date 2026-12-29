import assert from 'node:assert/strict';
import { createSeoHandler } from '../api/seo.js';
import { composeCatalog, publicCatalog } from '../src-server/services/catalogProducts.js';
import { PUBLIC_PATHS, SITE_URL } from '../src-server/seo/routes.js';

const catalog = publicCatalog(composeCatalog([]));
assert.equal(catalog.items.length, 21);
const serve = createSeoHandler({ loadCatalog: async () => catalog });
async function request(path, handler = serve, method = 'GET') {
  const response = {
    statusCode: 200, headers: {}, body: '',
    setHeader(key, val) { this.headers[key.toLowerCase()] = val; return this; },
    status(code) { this.statusCode = code; return this; },
    send(body) { this.body = body; return this; },
    end(body = '') { this.body = body; return this; },
  };
  await handler({ method, url: path }, response);
  return response;
}
const links = [...PUBLIC_PATHS, ...catalog.items.map(item => '/stones/' + item.slug)];
const titles = new Set();
for (const path of links) {
  const res = await request(path);
  assert.equal(res.statusCode, 200, path);
  assert.match(res.headers['content-type'], /text\/html/);
  assert.ok(res.body.includes('<h1'), path);
  assert.ok(res.body.includes('name="google-site-verification"'), path);
  assert.equal((res.body.match(/rel="canonical"/g) || []).length, 1, path);
  assert.ok(res.body.includes(`href="${SITE_URL}${path}"`), path);
  assert.equal((res.body.match(/<title\b/g) || []).length, 1, path);
  assert.equal((res.body.match(/name="description"/g) || []).length, 1, path);
  const title = res.body.match(/<title[^>]*>(.*?)<\/title>/)[1];
  assert.ok(!titles.has(title), 'duplicate title: ' + title);
  titles.add(title);
  if (path.startsWith('/stones/')) {
    const jsonLd = [...res.body.matchAll(/<script[^>]+type="application\/ld\+json"[^>]*>(.*?)<\/script>/gs)].flatMap(match => JSON.parse(match[1]));
    assert.ok(jsonLd.some(item => item['@type'] === 'Product'));
    assert.ok(jsonLd.some(item => item['@type'] === 'BreadcrumbList'));
    assert.ok(jsonLd.every(item => !item.offers && !item.aggregateRating));
  }
}
const sitemap = await request('/sitemap.xml');
assert.equal(sitemap.statusCode, 200);
assert.match(sitemap.headers['content-type'], /application\/xml/);
assert.equal((sitemap.body.match(/<loc>/g) || []).length, links.length);
for (const path of links) assert.ok(sitemap.body.includes('<loc>' + SITE_URL + path + '</loc>'));
for (const path of ['/unlisted-page', '/stones/not-a-stone', '/collection/not-valid']) {
  const res = await request(path);
  assert.equal(res.statusCode, 404, path);
  assert.equal(res.headers['x-robots-tag'], 'noindex, nofollow');
  assert.ok(!res.body.includes('rel="canonical"'));
}
assert.equal((await request('/collection')).headers.location, '/stones');
assert.equal((await request('/stones/')).headers.location, '/stones');
assert.equal((await request('/api/seo.js?__seoPath=/about')).statusCode, 200);
const first = catalog.items[0];
const archived = createSeoHandler({ loadCatalog: async () => publicCatalog(composeCatalog([{slug:first.slug,status:'ARCHIVED'}])) });
assert.equal((await request('/stones/' + first.slug, archived)).statusCode, 404);
assert.ok(!(await request('/sitemap.xml', archived)).body.includes('/stones/' + first.slug + '</loc>'));
const exactSlugs = new Set(catalog.items.map(item => item.slug));
const firstAlias = catalog.items.flatMap(item => item.aliases.map(alias => ({ alias, slug: item.slug }))).find(item => !exactSlugs.has(item.alias));
if (firstAlias) {
  const alias = await request('/stones/' + firstAlias.alias);
  assert.equal(alias.statusCode, 308);
  assert.equal(alias.headers.location, '/stones/' + firstAlias.slug);
}
const outage = createSeoHandler({ loadCatalog: async () => { throw Error('synthetic outage'); } });
for (const path of ['/', '/sitemap.xml', '/stones/' + first.slug]) {
  const res = await request(path, outage);
  assert.equal(res.statusCode, 503, path);
  assert.equal(res.headers['retry-after'], '60');
}
assert.equal((await request('/about', outage)).statusCode, 200);
assert.equal((await request('/', serve, 'POST')).statusCode, 405);
console.log(`SEO regression passed: ${links.length} public URLs (21 products), unique metadata, schema, sitemap, redirects, 404s, archives and outage handling.`);
