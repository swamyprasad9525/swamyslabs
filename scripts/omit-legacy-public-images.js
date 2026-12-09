import { existsSync, rmSync } from 'node:fs';
import { buyerMaterials } from '../src/lib/buyerCatalog.js';

// Keep approved catalog WebPs while excluding unused duplicate formats and old hero/about art.
const catalogPhotos = new Set(buyerMaterials.flatMap(stone => stone.images));
const root = new URL('../dist/', import.meta.url);
if (!existsSync(new URL('index.html', root))) throw new Error('Build dist before omitting legacy media.');
const bases = ['about', 'main', 'ash-grey-machine-cut', 'beige-shabad-stones',
  'grey-polished-black-stone', 'kadappa-black-limestone-french-opus', 'kadappa-stone-slab',
  'kurnool-grey-leather-finish', 'napa-slabs-machine-cut', 'napa-slabs-tumbled',
  'polished-betamcherla-white', 't-grey-sandstone', 't-yellow-sandstone',
  'tandur-yellow-brushed-finish', 'tandur-yellow-limestone-cobble-heavy',
  'tandur-yellow-limestone-cobble-premium', 'tandur-yellow-limestone-french-opus',
  'tandur-yellow-pool-coping', 'tn-yellow-architectural-slab'];
for (const base of bases) {
  for (const extension of ['jpg', 'png', 'webp']) {
    const file = `${base}.${extension}`;
    if (!catalogPhotos.has(`/${file}`)) rmSync(new URL(file, root), { force: true });
  }
}
for (const image of catalogPhotos) {
  if (image.startsWith('/') && !existsSync(new URL(image.slice(1), root))) throw new Error(`Missing catalog image: ${image}`);
}
console.log(`Kept ${catalogPhotos.size} catalog images and omitted unreferenced copies.`);
