import { beforeEach, describe, expect, it } from 'vitest';
import { buyerMaterials, getBuyerMaterial } from '../../src/lib/buyerCatalog.js';
import {
  composeCatalog, createCatalogProduct, listCatalog, publicCatalog, updateCatalogProduct, validateCatalogInput,
} from './catalogProducts.js';

let rows;
const base = { slug: 'test-limestone', name: 'Test limestone', materialFamily: 'Limestone' };
const model = {
  find: () => ({ sort: () => ({ lean: () => Promise.resolve([...rows.values()]) }) }),
  findOne: ({ slug }) => ({ lean: () => Promise.resolve(rows.get(slug)) }),
  create: (data) => {
    if (rows.has(data.slug)) throw Object.assign(new Error('Duplicate'), { code: 11000 });
    rows.set(data.slug, data);
    return Promise.resolve(data);
  },
  findOneAndUpdate: ({ slug, revision }, { $set, $inc }) => {
    const previous = rows.get(slug);
    if (previous?.revision !== revision) return Promise.resolve(null);
    const result = { ...previous, ...$set, revision: previous.revision + $inc.revision };
    rows.set(slug, result);
    return Promise.resolve(result);
  },
};

beforeEach(() => { rows = new Map(); });

describe('catalog management', () => {
  it('keeps all base listings and website images without materializing rows into Mongo', async () => {
    const list = await listCatalog({ model });
    expect(list).toHaveLength(21);
    expect(list.map((item) => [item.id, item.slug, item.images])).toEqual(
      buyerMaterials.map((item) => [item.id, item.slug, item.images]),
    );
    expect(rows.size).toBe(0);
    const snapshot = publicCatalog(list);
    expect(snapshot.items.every((item) => !('revision' in item || 'status' in item))).toBe(true);
  });

  it('creates private drafts, publishes, archives, and restores without losing identity', async () => {
    const created = await createCatalogProduct(base, { model });
    expect(created.status).toBe('DRAFT');
    const getPublic = async () => publicCatalog(await listCatalog({ model }));
    expect((await getPublic()).items.some((item) => item.slug === created.slug)).toBe(false);
    const published = await updateCatalogProduct(created.slug, { revision: created.revision, name: 'Updated test limestone', status: 'LIVE' }, { model });
    expect((await getPublic()).items).toContainEqual(expect.objectContaining({ id: created.id, name: published.name }));
    const archived = await updateCatalogProduct(published.slug, { revision: published.revision }, { model, archive: true });
    expect((await getPublic()).items.some((item) => item.slug === created.slug)).toBe(false);
    const restored = await updateCatalogProduct(archived.slug, { revision: archived.revision, status: 'DRAFT' }, { model });
    expect(restored).toMatchObject({ id: created.id, slug: created.slug, status: 'DRAFT', name: published.name });
    await expect(createCatalogProduct(base, { model })).rejects.toMatchObject({ status: 409 });
  });

  it('masks a seeded product without reusing its URL or relabeling its existing reference photos', async () => {
    const seed = getBuyerMaterial('napa-slabs-machine-cut');
    const updated = await updateCatalogProduct(seed.slug, { revision: 0, referenceMedia: false, name: 'Renamed limestone' }, { model });
    expect(updated).toMatchObject({ id: seed.id, slug: seed.slug, name: 'Renamed limestone', referenceMedia: true, images: seed.images });
    await expect(updateCatalogProduct(seed.slug, { revision: 0, name: 'Old edit' }, { model })).rejects.toMatchObject({ status: 409 });
    await updateCatalogProduct(seed.slug, { revision: updated.revision }, { model, archive: true });
    const snapshot = publicCatalog(composeCatalog([...rows.values()]));
    expect(snapshot.hiddenSlugs).toContain(seed.slug);
    expect(snapshot.items.some((item) => item.slug === seed.slug)).toBe(false);
    await expect(createCatalogProduct({ ...base, slug: seed.slug }, { model })).rejects.toMatchObject({ status: 409 });
  });

  it('rejects unknown fields, immutable fields, bad photo origins and malformed slugs', () => {
    expect(() => validateCatalogInput({ ...base, quantity: 500 }, { create: true })).toThrow();
    expect(() => validateCatalogInput({ ...base, slug: 'Not a slug' }, { create: true })).toThrow();
    expect(() => validateCatalogInput({ ...base, images: ['data:image/png;base64,eA=='] }, { create: true })).toThrow();
    expect(() => validateCatalogInput({ ...base, images: ['https://user:pass@cdn.example.com/stock.png'] }, { create: true })).toThrow();
    expect(() => validateCatalogInput({ ...base, images: ['/admin/sample.png'] }, { create: true })).toThrow();
    expect(() => validateCatalogInput({ slug: 'changed', revision: 1 }, { current: base })).toThrow();
    expect(validateCatalogInput({ ...base, images: ['https://cdn.example.com/approved.png'] }, { create: true })).toMatchObject({ status: 'DRAFT', referenceMedia: true });
  });
});
