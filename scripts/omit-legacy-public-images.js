import { existsSync, rmSync } from 'node:fs';

// These legacy images were supplied by neither Swamy Slabs nor a verified licensor.
// Leave source/history and logo files intact. Only stop shipping known old files.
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
    rmSync(new URL(`${base}.${extension}`, root), { force: true });
  }
}
console.log('Known legacy photos omitted from deploy output. Originals remain in the source repository.');
