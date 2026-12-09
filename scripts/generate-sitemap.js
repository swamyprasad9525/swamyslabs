import fs from 'node:fs';
import { buyerMaterials } from '../src/lib/buyerCatalog.js';

const baseUrl = 'https://swamyslabs.vercel.app';
const paths = ['/', '/stones', '/project-planner', '/about', '/contact', '/buyer-guide',
  ...buyerMaterials.map(stone => `/stones/${stone.slug}`)];
const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${paths.map(path => `  <url><loc>${baseUrl}${path}</loc></url>`).join('\n')}
</urlset>
`;
fs.writeFileSync(new URL('../public/sitemap.xml', import.meta.url), sitemap);
console.log(`Sitemap generated with ${paths.length} URLs`);
