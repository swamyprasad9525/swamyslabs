import { describe, expect, it } from 'vitest';
import { getAllStones } from './catalog';
import { buyerMaterials, featuredBuyerMaterials, buyerQuotePath, getBuyerMaterial } from './buyerCatalog';

describe('public buyer catalogue', () => {
  it('keeps the four featured families alongside every original item with its own URL and reference images', () => {
    const original = getAllStones();
    expect(featuredBuyerMaterials).toHaveLength(4);
    expect(buyerMaterials).toHaveLength(original.length + 4);
    expect(new Set(buyerMaterials.map(({ slug }) => slug)).size).toBe(buyerMaterials.length);
    expect(new Set(buyerMaterials.map(({ id }) => id)).size).toBe(buyerMaterials.length);
    for (const { id, slug, name, images } of original) {
      expect(getBuyerMaterial(slug)).toMatchObject({ id, name, slug, images, referenceMedia: true, restoredListing: true });
    }
  });

  it('keeps reference media distinct from stock claims and omits unverified prices and measurements', () => {
    for (const material of buyerMaterials) {
      if (material.images.length) expect(material.referenceMedia).toBe(true);
      expect(material.price).toBeNull();
      expect(material.dimensions).toBeNull();
    }
    const material = getBuyerMaterial('napa-slabs-machine-cut');
    expect(material.slug).toBe('napa-slabs-machine-cut');
    expect(material.familySlug).toBe('napa-limestone-slabs');
    expect(JSON.stringify(material)).not.toMatch(/(?:200|300)\s*mm/);
    expect(getBuyerMaterial('t-grey-sandstone').name).toBe('T. Grey Sandstone');
  });

  it('encodes the selected stone into an inquiry URL', () => {
    const url = new URL(buyerQuotePath('A & B'), 'https://example.com');
    expect(url.pathname).toBe('/contact');
    expect(url.searchParams.get('stone')).toBe('A & B');
    expect(url.searchParams.get('intent')).toBe('quote');
  });
});
