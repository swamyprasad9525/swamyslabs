import fs from 'node:fs';
import { PUBLIC_PATHS, buildSitemap } from '../src-server/seo/routes.js';
import { buyerMaterials } from '../src/lib/buyerCatalog.js';

const sitemap = buildSitemap({ items: buyerMaterials });
fs.writeFileSync(new URL('../public/sitemap.xml', import.meta.url), sitemap);
console.log(`Static preview sitemap generated with ${PUBLIC_PATHS.length + buyerMaterials.length} URLs`);
