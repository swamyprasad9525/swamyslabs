import { Router } from 'express';
import CatalogProduct from '../models/CatalogProduct.js';
import { requireDatabase } from '../config/database.js';
import { verifyAdmin } from '../middleware/auth.js';
import {
  CatalogProductError, createCatalogProduct, listCatalog, publicCatalog, updateCatalogProduct,
} from '../services/catalogProducts.js';

const noStore = (req, res, next) => {
  res.set('Cache-Control', 'no-store');
  next();
};
const handle = (work) => async (req, res) => {
  try {
    await work(req, res);
  } catch (error) {
    if (error instanceof CatalogProductError) return res.status(error.status).json({ error: error.message });
    console.error('Catalog operation failed:', error?.name || 'Unknown error');
    return res.status(500).json({ error: 'The catalog could not be saved or read. Try again.' });
  }
};

export const publicCatalogRouter = Router();
publicCatalogRouter.get('/', noStore, requireDatabase, handle(async (req, res) => {
  res.json(publicCatalog(await listCatalog()));
}));

export const adminCatalogRouter = Router();
adminCatalogRouter.use(noStore, verifyAdmin, requireDatabase);
adminCatalogRouter.get('/', handle(async (req, res) => res.json({ items: await listCatalog() })));
adminCatalogRouter.post('/', handle(async (req, res) => {
  await CatalogProduct.init();
  res.status(201).json({ item: await createCatalogProduct(req.body) });
}));
adminCatalogRouter.patch('/:slug', handle(async (req, res) => {
  await CatalogProduct.init();
  res.json({ item: await updateCatalogProduct(req.params.slug, req.body) });
}));
adminCatalogRouter.delete('/:slug', handle(async (req, res) => {
  await CatalogProduct.init();
  res.json({ item: await updateCatalogProduct(req.params.slug, req.body, { archive: true }) });
}));
