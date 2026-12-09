import { getAllStones, normalizeStone } from './catalog.js';

// The original catalog photos are approved reference images, not photos of current stock.
// Put original company photos in public/materials and map their URLs by public slug.
const stockPhotosBySlug = {};
function withPhotoProvenance(material) {
  const stock = stockPhotosBySlug[material.slug];
  return normalizeStone({
    ...material, images: stock?.length ? stock : material.images,
    referenceMedia: !stock?.length && material.images.length > 0,
  });
}

const original = getAllStones();
const originalsBySlug = new Map(original.map(stone => [stone.slug, stone]));
const referenceImages = (...slugs) => slugs.map(slug => originalsBySlug.get(slug)?.images[0]).filter(Boolean);
export const featuredBuyerMaterials = [
  {
    id: 'tandur-yellow-family', slug: 'tandur-yellow-limestone', name: 'Tandur Yellow Limestone',
    materialFamily: 'Limestone', color: 'Warm buff', tone: 'ochre', images: referenceImages('tandur-yellow-limestone-french-opus'),
    shortDescription: 'A warm-toned Indian limestone for paving, mixed-pattern packs and project-specific edge pieces.',
    finishes: ['Hand-cut', 'Tumbled', 'Brushed'],
    applications: ['Paving', 'Landscaping', 'Coping'],
    historical: [
      ['Paving and French Opus', '20 mm examples, including calibrated and brushed variants'],
      ['Square cobbles', '40 mm example; 14 × 14 face notation on the historical record'],
      ['Bullnose coping', '30 mm example; confirm which edges need rounding'],
    ],
    aliases: ['tandur-yellow-limestone-french-opus', 'tandur-yellow-limestone-cobble-premium', 'tandur-yellow-limestone-cobble-heavy', 'tandur-yellow-pool-coping', 'tandur-yellow-brushed-finish'],
  },
  {
    id: 'napa-family', slug: 'napa-limestone-slabs', name: 'Napa Limestone Slabs',
    materialFamily: 'Limestone', color: 'Dark grey', tone: 'graphite', images: referenceImages('napa-slabs-machine-cut'),
    shortDescription: 'Dark natural limestone offered for enquiry in machine-cut slab and cut-to-size formats.',
    finishes: ['Machine-cut', 'Calibrated'],
    applications: ['Slabs', 'Cut to size'],
    historical: [
      ['Machine-cut pieces', '15 mm recorded example'],
      ['Calibrated machine-cut pieces', '22 mm recorded example'],
      ['Size', 'Send the dimensions and unit you need so we can confirm the suitable format'],
    ],
    aliases: ['napa-slabs-machine-cut', 'napa-slabs-tumbled'],
  },
  {
    id: 'tandur-grey', slug: 'tandur-grey-limestone', name: 'Tandur Grey Limestone',
    materialFamily: 'Limestone', color: 'Grey', tone: 'silver', images: [],
    shortDescription: 'Grey Indian limestone for paving, cobbles and project-specific bullnose pieces.',
    finishes: ['Calibrated', 'Hand-cut', 'Tumbled'],
    applications: ['Paving', 'Landscaping', 'Coping'],
    historical: [
      ['Calibrated paving', '20 and 22 mm examples'],
      ['Cobbles', '40 and 50 mm examples'],
      ['Bullnose pieces', '30 mm example'],
    ],
    aliases: [],
  },
  {
    id: 'kadapa-family', slug: 'kadapa-black-limestone', name: 'Kadapa Black Limestone',
    materialFamily: 'Limestone', color: 'Charcoal', tone: 'black', images: referenceImages('kadappa-black-limestone-french-opus'),
    shortDescription: 'Also recorded as Cuddapah stone. Ask about natural machine-cut pieces, brushed paving or mixed-pattern formats.',
    finishes: ['Machine-cut', 'Brushed', 'Natural'],
    applications: ['Paving', 'Tiles', 'Landscaping'],
    historical: [
      ['Natural calibrated pieces', '12 mm example'],
      ['Brushed French Opus', '20 mm example'],
      ['Cobbles and free-length pieces', '40 mm cobble and 50 mm free-length examples'],
    ],
    aliases: ['kadappa-black-limestone-french-opus', 'kadappa-stone-slab'],
  },
].map(material => withPhotoProvenance({ ...material, featured: true }));

const originalListings = original.map(stone => {
  const family = featuredBuyerMaterials.find(material => material.aliases.includes(stone.slug));
  const color = family?.color || (/beige|yellow/i.test(stone.name) ? 'Warm buff'
    : /white/i.test(stone.name) ? 'White' : /black/i.test(stone.name) ? 'Charcoal' : 'Grey');
  const finish = stone.finishes.join(', ');
  // Preserve names, routes and usable filters, not old price or dimension claims.
  return withPhotoProvenance({
    id: stone.id, slug: stone.slug, name: stone.name,
    materialFamily: family?.materialFamily || stone.materialFamily, color,
    tone: family?.tone || (color === 'Warm buff' ? 'ochre' : 'silver'),
    images: stone.images, restoredListing: true, familySlug: family?.slug,
    finishes: stone.finishes.flatMap(value => value.split(/\s*\+\s*/)), applications: stone.applications,
    shortDescription: finish ? `Ask about ${finish.toLowerCase()} options, current sizes and availability.`
      : 'Ask for current finishes, available sizes and a project quote.',
    historical: [],
  });
});

export const buyerMaterials = [...featuredBuyerMaterials, ...originalListings];

export function getBuyerMaterial(slug) {
  // An exact match restores the old product route instead of redirecting to a family.
  return buyerMaterials.find(material => material.slug === slug)
    || featuredBuyerMaterials.find(material => material.aliases.includes(slug)) || null;
}

export function buyerQuotePath(material = '') {
  const params = new URLSearchParams({ intent: 'quote' });
  if (material) params.set('stone', material);
  return `/contact?${params}`;
}
