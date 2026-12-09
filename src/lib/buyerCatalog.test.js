import { describe, expect, it } from 'vitest';
import { buyerMaterials, buyerQuotePath, getBuyerMaterial } from './buyerCatalog';

describe('public buyer catalogue', () => {
  it('publishes only four supported historical material families, with unique URLs and no legacy photos', () => {
    expect(buyerMaterials).toHaveLength(4);
    expect(new Set(buyerMaterials.map(({ slug }) => slug)).size).toBe(4);
    for (const material of buyerMaterials) {
      expect(material.images).toEqual([]);
      expect(material.price).toBeNull();
      expect(material.historical.length).toBeGreaterThan(0);
    }
  });

  it('maps legacy links without exposing the old Napa thickness claims', () => {
    const material = getBuyerMaterial('napa-slabs-machine-cut');
    expect(material.slug).toBe('napa-limestone-slabs');
    expect(JSON.stringify(material)).not.toMatch(/(?:200|300)\s*mm/);
    expect(getBuyerMaterial('t-grey-sandstone')).toBeNull();
  });

  it('encodes the selected stone into an inquiry URL', () => {
    const url = new URL(buyerQuotePath('A & B'), 'https://example.com');
    expect(url.pathname).toBe('/contact');
    expect(url.searchParams.get('stone')).toBe('A & B');
    expect(url.searchParams.get('intent')).toBe('quote');
  });
});
