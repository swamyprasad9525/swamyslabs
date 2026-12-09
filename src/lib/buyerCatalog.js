import { normalizeStone } from './catalog.js';

// Public showcase. Historical examples are inquiry starters, not stock or tolerance claims.
// Add only approved photographs of our own lots to `images`. Legacy catalog media is
// intentionally not copied here; private inventory and invoice references stay intact.
export const buyerMaterials = [
  {
    id: '5', slug: 'tandur-yellow-limestone', name: 'Tandur Yellow Limestone',
    materialFamily: 'Limestone', color: 'Warm buff', tone: 'ochre', images: [],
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
    id: '9', slug: 'napa-limestone-slabs', name: 'Napa Limestone Slabs',
    materialFamily: 'Limestone', color: 'Dark grey', tone: 'graphite', images: [],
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
    id: '4', slug: 'kadapa-black-limestone', name: 'Kadapa Black Limestone',
    materialFamily: 'Limestone', color: 'Charcoal', tone: 'black', images: [],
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
].map(normalizeStone);

export function getBuyerMaterial(slug) {
  return buyerMaterials.find(material => material.slug === slug || material.aliases.includes(slug)) || null;
}

export function buyerQuotePath(material = '') {
  const params = new URLSearchParams({ intent: 'quote' });
  if (material) params.set('stone', material);
  return `/contact?${params}`;
}
