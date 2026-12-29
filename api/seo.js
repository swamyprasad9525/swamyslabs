import { readFile } from 'node:fs/promises';
import { connectDB } from '../src-server/config/database.js';
import { listCatalog, publicCatalog } from '../src-server/services/catalogProducts.js';
import { assembleHtml, buildSitemap, EMPTY_CATALOG, requiresCatalog, resolvePublicPath } from '../src-server/seo/routes.js';

const templatePath = new URL('../seo-dist/template.html', import.meta.url);

async function loadPublicCatalog() {
  await connectDB();
  return publicCatalog(await listCatalog());
}

export function createSeoHandler({ loadCatalog = loadPublicCatalog } = {}) {
  return async function handler(req, res) {
    if (!['GET', 'HEAD'].includes(req.method)) {
      res.setHeader('Allow', 'GET, HEAD');
      return res.status(405).end();
    }
    res.setHeader('Cache-Control', 'no-store');
    const url = new URL(req.url, 'https://swamyslabs.vercel.app');
    const routePath = url.pathname;
    // Vercel routing may expose either the original request or the function URL.
    const path = /^\/api\/seo(?:\.js)?$/.test(routePath) ? url.searchParams.get('__seoPath') || '/' : routePath;
    if (!path.startsWith('/') || path.startsWith('//') || /[\r\n\\]/.test(path)) return res.status(400).end();
    let catalog = EMPTY_CATALOG;
    let available = true;
    try {
      if (requiresCatalog(path)) {
        try {
          catalog = await loadCatalog();
        } catch {
          available = false;
        }
      }
      if (path === '/sitemap.xml') {
        if (!available) {
          res.setHeader('Retry-After', '60');
          return res.status(503).send('Sitemap temporarily unavailable.');
        }
        res.setHeader('Content-Type', 'application/xml; charset=utf-8');
        return res.status(200).send(buildSitemap(catalog));
      }
      const result = resolvePublicPath(path, catalog);
      if (available && result.location) {
        url.searchParams.delete('__seoPath');
        res.setHeader('Location', result.location + url.search);
        return res.status(result.status).end();
      }
      const [template, { renderPublicPage }] = await Promise.all([
        readFile(templatePath, 'utf8'),
        import('../seo-dist/entry-server.js'),
      ]);
      if (!available) {
        // Keep the storefront usable through its existing client catalog fallback.
        // Do not return a permanent 404 or index stale/archived data during an outage.
        res.setHeader('Retry-After', '60');
        res.setHeader('Content-Type', 'text/html; charset=utf-8');
        return res.status(503).end(template);
      }
      if (result.status === 404) res.setHeader('X-Robots-Tag', 'noindex, nofollow');
      // Search parameters are buyer interaction state, not separate indexable pages.
      const rendered = renderPublicPage(path, catalog);
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      return res.status(result.status).send(assembleHtml(template, rendered, requiresCatalog(path) ? catalog : null));
    } catch (error) {
      console.error('Public HTML unavailable:', error.message);
      res.setHeader('Retry-After', '60');
      return res.status(503).send('Page temporarily unavailable.');
    }
  };
}

export default createSeoHandler();
