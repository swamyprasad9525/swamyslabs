import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { apiRequest } from '../lib/api';
import { buyerMaterials } from '../lib/buyerCatalog';
import { normalizeStone } from '../lib/catalog';

const cacheKey = 'swamy-slabs:public-catalog:v1';
const fallback = { items: buyerMaterials, hiddenSlugs: [] };
const CatalogContext = createContext(null);

function catalogPayload(value) {
  if (!value || !Array.isArray(value.items) || !Array.isArray(value.hiddenSlugs) ||
      !value.hiddenSlugs.every((slug) => typeof slug === 'string') ||
      !value.items.every((row) => row && typeof row.slug === 'string' && typeof row.id === 'string' && typeof row.name === 'string' &&
        Array.isArray(row.historical) && Array.isArray(row.aliases))) return null;
  return { items: value.items.map(normalizeStone), hiddenSlugs: value.hiddenSlugs };
}

function readCache() {
  try { return catalogPayload(JSON.parse(window.localStorage.getItem(cacheKey))); }
  catch { return null; }
}

// A successful staff write is immediately reflected in this browser's last-known
// public list. Keep tombstones rather than deleting the whole cache during an outage.
export function updatePublicCatalogCache(item) {
  const cached = readCache();
  if (!cached || !item || typeof item.slug !== 'string') return;
  const incoming = { ...item };
  delete incoming.status;
  delete incoming.revision;
  const items = cached.items.filter((record) => record.slug !== item.slug);
  const hiddenSlugs = new Set(cached.hiddenSlugs);
  if (item.status === 'LIVE') {
    const previousIndex = cached.items.findIndex((record) => record.slug === item.slug);
    items.splice(previousIndex < 0 ? items.length : previousIndex, 0, normalizeStone(incoming));
    hiddenSlugs.delete(item.slug);
  } else if (fallback.items.some((record) => record.slug === item.slug)) {
    hiddenSlugs.add(item.slug);
  }
  try { localStorage.setItem(cacheKey, JSON.stringify({ items, hiddenSlugs: [...hiddenSlugs] })); }
  catch { /* Storage is optional. The storefront also checks the server. */ }
}

function createView(snapshot, pending) {
  const items = snapshot?.items || [];
  const gone = new Set(snapshot?.hiddenSlugs || []);
  const exact = new Map(items.map((item) => [item.slug, item]));
  return {
    items,
    pending,
    getListing: (slug) => exact.get(slug) || null,
    findMaterial: (slug) => gone.has(slug) ? null
      : exact.get(slug) || items.find((item) => item.aliases?.includes(slug)) || null,
  };
}

const fallbackView = createView(fallback, false);

export function BuyerCatalogProvider({ children, initialCatalog }) {
  const [snapshot, setSnapshot] = useState(() => initialCatalog || readCache());

  useEffect(() => {
    let controller;
    let mounted = true;
    let lastChecked = 0;
    async function load() {
      if (Date.now() - lastChecked < 15_000) return;
      lastChecked = Date.now();
      controller?.abort();
      const request = new AbortController();
      controller = request;
      const timeout = setTimeout(() => request.abort(), 8000);
      try {
        const payload = catalogPayload(await apiRequest('/api/catalog/products', { signal: request.signal, cache: 'no-store' }));
        if (!payload) throw new Error('Unexpected catalog response.');
        if (!mounted || request !== controller) return;
        setSnapshot(payload);
        try { localStorage.setItem(cacheKey, JSON.stringify(payload)); } catch { /* Storage is optional. */ }
      } catch {
        if (mounted && request === controller) setSnapshot((previous) => previous || fallback);
      } finally { clearTimeout(timeout); }
    }
    load();
    const syncFromStorage = (event) => {
      if (event.key !== cacheKey || !event.newValue) return;
      const current = readCache();
      if (current) setSnapshot(current);
    };
    window.addEventListener('focus', load);
    window.addEventListener('storage', syncFromStorage);
    return () => {
      mounted = false;
      controller?.abort();
      window.removeEventListener('focus', load);
      window.removeEventListener('storage', syncFromStorage);
    };
  }, []);

  const view = useMemo(() => createView(snapshot, !snapshot), [snapshot]);
  return <CatalogContext.Provider value={view}>{children}</CatalogContext.Provider>;
}

export function useBuyerCatalog() {
  return useContext(CatalogContext) || fallbackView;
}
