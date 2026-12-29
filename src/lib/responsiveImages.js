// Only bundled, audited catalog assets have a generated small rendition.
// Custom images entered by staff keep their original URL.
export function catalogImageProps(src, sizes) {
  if (!Object.hasOwn(originalWidths, src) || originalWidths[src] <= 480) return {};
  return { srcSet: `/responsive/480-${src.slice(1)} 480w, ${src} ${originalWidths[src]}w`, sizes };
}

const originalWidths = {
  '/tandur-yellow-limestone-french-opus.webp': 1024,
  '/napa-slabs-machine-cut.webp': 648,
  '/kadappa-black-limestone-french-opus.webp': 823,
  '/tandur-yellow-limestone-cobble-premium.webp': 500,
  '/tandur-yellow-pool-coping.webp': 259,
  '/tandur-yellow-limestone-cobble-heavy.webp': 1056,
  '/t-grey-sandstone.webp': 225,
  '/t-yellow-sandstone.webp': 768,
  '/napa-slabs-tumbled.webp': 1536,
  '/kadappa-stone-slab.webp': 1536,
  '/grey-polished-black-stone.webp': 538,
  '/ash-grey-machine-cut.webp': 500,
  '/beige-shabad-stones.webp': 225,
  '/polished-betamcherla-white.webp': 264,
  '/tandur-yellow-brushed-finish.webp': 225,
  '/kurnool-grey-leather-finish.webp': 500,
  '/tn-yellow-architectural-slab.webp': 194,
};
