import { randomUUID } from 'node:crypto';
import CatalogProduct from '../models/CatalogProduct.js';
import { buyerMaterials } from '../../src/lib/buyerCatalog.js';

const seedBySlug = new Map(buyerMaterials.map((record) => [record.slug, record]));
const reservedAliases = new Set(buyerMaterials.flatMap((record) => record.aliases || []));
const seedReferenceImages = new Set(buyerMaterials.filter((record) => record.referenceMedia).flatMap((record) => record.images || []));
const seedImages = new Set(buyerMaterials.flatMap((record) => record.images || []));
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const statuses = new Set(['DRAFT', 'LIVE', 'ARCHIVED']);
const fields = ['name', 'materialFamily', 'color', 'shortDescription', 'finishes', 'applications', 'images', 'referenceMedia', 'featured', 'status'];

export class CatalogProductError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

const bad = (message) => { throw new CatalogProductError(400, message); };
const conflict = (message) => { throw new CatalogProductError(409, message); };
const absent = () => { throw new CatalogProductError(404, 'Product not found.'); };

function validateSlug(slug) {
  if (typeof slug !== 'string' || slug.length > 100 || !SLUG.test(slug)) {
    bad('Use a product URL slug with lowercase letters, numbers and single hyphens.');
  }
  return slug;
}

function cleanText(value, maxLength, name, required = false) {
  if (value === undefined && !required) return '';
  if (typeof value !== 'string') bad(`${name} must be text.`);
  const clean = value.trim();
  if (clean.length > maxLength || (required && !clean) || Array.from(clean).some((char) => {
    const code = char.charCodeAt(0);
    return code < 9 || (code > 13 && code < 32) || code === 127;
  })) {
    bad(`${name} ${required ? 'is required and' : ''} must be at most ${maxLength} characters.`);
  }
  return clean;
}

function cleanList(value, name, maxItems, maxLength, check = () => true) {
  if (value === undefined) return [];
  if (!Array.isArray(value) || value.length > maxItems) bad(`${name} can contain up to ${maxItems} entries.`);
  const entries = [...new Set(value.map((item) => cleanText(item, maxLength, name, true)))];
  if (entries.some((item) => !check(item))) bad('Use an approved catalog photo, a file under /materials/, or a direct HTTPS photo URL.');
  return entries;
}

function allowedImage(image) {
  if (seedImages.has(image)) return true;
  if (/^\/materials\/[a-zA-Z0-9_-]+(?:\/[a-zA-Z0-9_-]+)*\.(?:jpe?g|png|webp|avif)$/i.test(image)) return true;
  try {
    const url = new URL(image);
    return url.protocol === 'https:' && !url.username && !url.password && !url.port && !url.hash
      && /^[\w.-]+\.[a-z]{2,}$/i.test(url.hostname) && /\.(?:jpe?g|png|webp|avif)$/i.test(url.pathname);
  } catch { return false; }
}

function boolean(value, name, defaultValue = false) {
  if (value === undefined) return defaultValue;
  if (typeof value !== 'boolean') bad(`${name} must be true or false.`);
  return value;
}

export function validateCatalogInput(body, { create = false, current = {} } = {}) {
  const allowed = new Set([...fields, create ? 'slug' : 'revision']);
  if (!body || typeof body !== 'object' || Array.isArray(body) || Object.keys(body).some((key) => !allowed.has(key))) {
    bad('Only catalog listing fields may be changed here.');
  }
  if (create) validateSlug(body.slug);
  else requireRevision(body.revision);
  const record = { ...current, ...body };
  const status = record.status ?? 'DRAFT';
  if (!statuses.has(status) || (create && status === 'ARCHIVED')) bad('Choose a valid catalog status.');

  const images = cleanList(record.images, 'Images', 6, 500, allowedImage);
  const referenceMedia = boolean(record.referenceMedia, 'Reference image label', true);
  return {
    name: cleanText(record.name, 120, 'Name', true),
    materialFamily: cleanText(record.materialFamily, 100, 'Material family', true),
    color: cleanText(record.color, 100, 'Color'),
    shortDescription: cleanText(record.shortDescription, 500, 'Short description'),
    finishes: cleanList(record.finishes, 'Finishes', 12, 80),
    applications: cleanList(record.applications, 'Applications', 12, 80),
    images,
    referenceMedia: referenceMedia || images.some((image) => seedReferenceImages.has(image)),
    featured: boolean(record.featured, 'Featured'),
    status,
  };
}

function requireRevision(revision) {
  if (!Number.isSafeInteger(revision) || revision < 0) bad('A current product revision is required. Refresh and try again.');
}

function flattenListing(seed, override) {
  const base = seed ?? {};
  const item = override ?? {};
  return {
    id: String(base.id ?? item.publicId),
    slug: base.slug ?? item.slug,
    name: item.name ?? base.name,
    materialFamily: item.materialFamily ?? base.materialFamily,
    color: item.color ?? base.color ?? '',
    shortDescription: item.shortDescription ?? base.shortDescription ?? '',
    finishes: item.finishes ?? base.finishes ?? [],
    applications: item.applications ?? base.applications ?? [],
    images: item.images ?? base.images ?? [],
    referenceMedia: item.referenceMedia ?? base.referenceMedia ?? true,
    featured: item.featured ?? base.featured ?? false,
    tone: base.tone ?? 'silver',
    ...(base.familySlug ? { familySlug: base.familySlug } : {}),
    aliases: base.aliases ?? [],
    historical: base.historical ?? [],
    restoredListing: !!base.restoredListing,
    status: item.status ?? 'LIVE',
    revision: item.revision ?? 0,
  };
}

export function composeCatalog(overrides) {
  const pending = new Map(overrides.map((row) => [row.slug, row]));
  const list = buyerMaterials.map((seed) => {
    const row = pending.get(seed.slug);
    pending.delete(seed.slug);
    return flattenListing(seed, row);
  });
  return [...list, ...Array.from(pending.values(), (row) => flattenListing(null, row))];
}

export async function listCatalog({ model = CatalogProduct } = {}) {
  const records = await model.find({}).sort({ name: 1, slug: 1 }).lean();
  return composeCatalog(records);
}

export function publicCatalog(list) {
  return {
    items: list.filter((row) => row.status === 'LIVE').map((row) => {
      const listing = { ...row };
      delete listing.status;
      delete listing.revision;
      return listing;
    }),
    hiddenSlugs: list.filter((row) => row.status !== 'LIVE' && seedBySlug.has(row.slug)).map((row) => row.slug),
  };
}

function duplicate(error) {
  if (error?.code === 11000) conflict('This URL slug or revision is already in use. Refresh and try again.');
  throw error;
}

export async function createCatalogProduct(body, { model = CatalogProduct } = {}) {
  const data = validateCatalogInput(body, { create: true });
  const { slug } = body;
  if (seedBySlug.has(slug) || reservedAliases.has(slug)) conflict('That product URL is already reserved. Choose another slug.');
  try {
    const doc = await model.create({ ...data, slug, publicId: `product-${randomUUID()}`, revision: 1 });
    return flattenListing(null, doc);
  } catch (error) { return duplicate(error); }
}

export async function updateCatalogProduct(slug, body, { model = CatalogProduct, archive = false } = {}) {
  validateSlug(slug);
  if (archive && (!body || typeof body !== 'object' || Object.keys(body).some((key) => key !== 'revision'))) {
    bad('Only a current product revision is required to archive a listing.');
  }
  requireRevision(body?.revision);
  const base = seedBySlug.get(slug);
  const stored = await model.findOne({ slug }).lean();
  if (!base && !stored) absent();
  const current = flattenListing(base, stored);
  if (body.revision !== current.revision) conflict('This product was changed in another tab. Refresh before saving.');
  const data = validateCatalogInput(archive ? { revision: body.revision, status: 'ARCHIVED' } : body, { current });
  try {
    const next = stored
      ? await model.findOneAndUpdate(
        { slug, revision: body.revision },
        { $set: data, $inc: { revision: 1 } },
        { returnDocument: 'after', runValidators: true },
      )
      : await model.create({ ...data, slug, publicId: current.id, revision: 1 });
    if (!next) conflict('This product changed while you were editing. Refresh before saving.');
    return flattenListing(base, next);
  } catch (error) { return duplicate(error); }
}
