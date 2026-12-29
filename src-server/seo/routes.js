import { getStoneById } from '../../src/lib/catalog.js';

export const SITE_URL = 'https://swamyslabs.vercel.app';
export const PUBLIC_PATHS = ['/', '/stones', '/about', '/project-planner', '/buyer-guide', '/contact', '/bethamcherla-stones'];
const publicPaths = new Set(PUBLIC_PATHS);
export const EMPTY_CATALOG = { items: [], hiddenSlugs: [] };

export function requiresCatalog(path) {
  return path === '/sitemap.xml' || path === '/' || path === '/stones' ||
    path.startsWith('/stones/') || path.startsWith('/collection') ||
    ['/bethamcherla-stones', '/project-planner', '/contact'].includes(path);
}

export function resolvePublicPath(path, catalog) {
  if (path !== '/' && path.endsWith('/')) return { status: 308, location: path.replace(/\/+$/, '') || '/' };
  if (path === '/index.html') return { status: 308, location: '/' };
  if (path === '/collection') return { status: 308, location: '/stones' };
  const legacy = path.match(/^\/collection\/([^/]+)$/);
  if (legacy) {
    const stone = getStoneById(legacy[1]);
    if (stone && catalog.items.some(item => item.slug === stone.slug)) return { status: 308, location: '/stones/' + stone.slug };
    return { status: 404 };
  }
  if (publicPaths.has(path)) return { status: 200 };
  const match = path.match(/^\/stones\/([^/]+)$/);
  if (!match) return { status: 404 };
  const slug = match[1];
  if (catalog.items.some(item => item.slug === slug)) return { status: 200 };
  const alias = !catalog.hiddenSlugs.includes(slug) && catalog.items.find(item => item.aliases?.includes(slug));
  return alias ? { status: 308, location: '/stones/' + alias.slug } : { status: 404 };
}

export function buildSitemap(catalog) {
  const urls = [...new Set([...PUBLIC_PATHS, ...catalog.items.map(item => '/stones/' + encodeURIComponent(item.slug))])];
  return '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
    urls.map(path => '  <url><loc>' + SITE_URL + path + '</loc></url>').join('\n') + '\n</urlset>\n';
}

export function assembleHtml(template, rendered, catalog) {
  const snapshot = catalog ? '<script id="public-catalog-snapshot" type="application/json">' +
    JSON.stringify(catalog).replace(/</g, '\\u003c') + '</script>' : '';
  return template.replace(/<!-- SEO_HEAD_START -->[\s\S]*?<!-- SEO_HEAD_END -->/, () => rendered.head)
    .replace('<div id="root"></div>', () => '<div id="root">' + rendered.body + '</div>' + snapshot);
}
