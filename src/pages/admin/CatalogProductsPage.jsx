import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Archive, ArrowUpRight, Boxes, FilePenLine, Plus, RefreshCw } from 'lucide-react';
import WorkspacePageHeading from '../../components/admin/WorkspacePageHeading';
import { useAdmin } from '../../context/AdminContext';
import { updatePublicCatalogCache } from '../../context/BuyerCatalogContext';
import { createSlug } from '../../lib/catalog';
import { parseAdminJsonResponse } from '../../lib/crm';

const base = '/api/admin/products';
const statuses = { LIVE: 'Published', DRAFT: 'Draft', ARCHIVED: 'Archived' };
const statusStyles = {
  LIVE: 'border-emerald-200 bg-emerald-50 text-emerald-900',
  DRAFT: 'border-amber-200 bg-amber-50 text-amber-900',
  ARCHIVED: 'border-stone-300 bg-stone-100 text-stone-700',
};
const control = 'staff-field min-h-11 w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm text-stone-950';
const asText = (list) => (list || []).join('\n');
const lines = (text) => text.split(/\r?\n/).map((part) => part.trim()).filter(Boolean);

function ProductEditor({ item, processing, onCancel, onSave, onArchive }) {
  const panelRef = useRef(null);
  const [form, setForm] = useState(() => ({
    slug: item?.slug || '',
    name: item?.name || '',
    materialFamily: item?.materialFamily || '',
    color: item?.color || '',
    shortDescription: item?.shortDescription || '',
    finishes: asText(item?.finishes),
    applications: asText(item?.applications),
    images: asText(item?.images),
    referenceMedia: item?.referenceMedia ?? true,
    featured: item?.featured ?? false,
    status: item?.status || 'DRAFT',
  }));
  const [manualSlug, setManualSlug] = useState(false);
  const update = (field) => (e) => {
    const value = e.target.type === 'checkbox' ? e.target.checked : e.target.value;
    setForm((current) => ({
      ...current, [field]: value,
      ...(field === 'name' && !item && !manualSlug ? { slug: createSlug(value).slice(0, 100).replace(/-$/, '') } : {}),
    }));
  };
  const archived = item?.status === 'ARCHIVED';

  useEffect(() => {
    panelRef.current?.focus();
  }, []);

  const save = async (e) => {
    e.preventDefault();
    const { slug, ...rest } = form;
    if (archived) return;
    await onSave(item, {
      ...rest,
      finishes: lines(form.finishes),
      applications: lines(form.applications),
      images: lines(form.images),
      ...(item ? { revision: item.revision } : { slug }),
    });
  };

  return (
    <section className="staff-panel overflow-hidden rounded-2xl border border-stone-200 bg-white p-5 sm:p-6" aria-labelledby="product-editor-title">
      <p className="staff-section-label">Listing editor</p>
      <h2 id="product-editor-title" ref={panelRef} tabIndex={-1} className="staff-display mt-1 text-2xl">{item ? item.name : 'Add a product'}</h2>
      <p className="mb-5 mt-2 text-sm text-stone-600">Publish when ready. Stock, export specifications and pricing are confirmed separately.</p>
      {archived ? (
        <div className="space-y-4">
          <p className="rounded-lg bg-stone-100 p-3 text-sm">Archived products are not visible online. Their URLs remain reserved and existing records are preserved.</p>
          <div className="flex flex-wrap gap-2">
            <button type="button" disabled={processing} className="staff-primary" onClick={() => onSave(item, { status: 'DRAFT', revision: item.revision })}>Restore as draft</button>
            <button type="button" className="staff-secondary" onClick={onCancel}>Close</button>
          </div>
        </div>
      ) : (
        <form className="space-y-4" onSubmit={save}>
          <fieldset disabled={processing} className="space-y-4 disabled:opacity-70">
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="grid gap-1 text-sm font-semibold">Product name
                <input className={control} required maxLength={120} value={form.name} onChange={update('name')} />
              </label>
              <label className="grid gap-1 text-sm font-semibold">Material family
                <input className={control} required maxLength={100} value={form.materialFamily} onChange={update('materialFamily')} placeholder="Limestone, sandstone…" />
              </label>
              <label className="grid gap-1 text-sm font-semibold">URL slug
                <input className={control} required pattern="[a-z0-9]+(-[a-z0-9]+)*" maxLength={100} readOnly={!!item} value={form.slug}
                  onChange={(e) => { setManualSlug(true); update('slug')(e); }} />
              </label>
              <label className="grid gap-1 text-sm font-semibold">Color
                <input className={control} maxLength={100} value={form.color} onChange={update('color')} />
              </label>
            </div>
            <label className="grid gap-1 text-sm font-semibold">Short description
              <textarea className={control} rows={3} maxLength={500} value={form.shortDescription} onChange={update('shortDescription')} />
            </label>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="grid gap-1 text-sm font-semibold">Finishes, one per line
                <textarea className={control} rows={3} value={form.finishes} onChange={update('finishes')} />
              </label>
              <label className="grid gap-1 text-sm font-semibold">Applications, one per line
                <textarea className={control} rows={3} value={form.applications} onChange={update('applications')} />
              </label>
            </div>
            <label className="grid gap-1 text-sm font-semibold">Approved photo URLs, one per line
              <textarea className={control} rows={3} value={form.images} onChange={update('images')} />
            </label>
            <p className="text-xs text-stone-600">Use public HTTPS image URLs or existing approved catalog paths. Do not use private links. Existing reference photos always retain their reference label.</p>
            <div className="grid items-start gap-3 sm:grid-cols-2">
              <label className="grid gap-1 text-sm font-semibold">Visibility
                <select className={control} value={form.status} onChange={update('status')}>
                  <option value="DRAFT">Draft, not visible</option>
                  <option value="LIVE">Published on the site</option>
                </select>
              </label>
              <div className="grid gap-2 sm:pt-5">
                <label className="flex min-h-7 items-center gap-2 text-sm"><input type="checkbox" checked={form.referenceMedia} onChange={update('referenceMedia')} /> Label photos as references</label>
                <label className="flex min-h-7 items-center gap-2 text-sm"><input type="checkbox" checked={form.featured} onChange={update('featured')} /> Feature on the homepage</label>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <button type="submit" className="staff-primary">{processing ? 'Saving…' : item ? 'Save changes' : 'Create product'}</button>
              <button type="button" onClick={onCancel} className="staff-secondary">Cancel</button>
              {item && <button type="button" onClick={() => onArchive(item)} className="staff-secondary text-red-800"><Archive className="size-4" aria-hidden="true" /> Archive</button>}
            </div>
          </fieldset>
        </form>
      )}
    </section>
  );
}

export default function CatalogProductsPage() {
  const { authFetch } = useAdmin();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [selection, setSelection] = useState(null);
  const selected = items.find((item) => item.slug === selection);
  const editorOpen = selection === '' || !!selected;

  useEffect(() => {
    const controller = new AbortController();
    authFetch(base, { signal: controller.signal })
      .then((response) => parseAdminJsonResponse(response, 'Could not load products.'))
      .then((data) => { if (!controller.signal.aborted) setItems(data.items || []); })
      .catch((err) => { if (!controller.signal.aborted) setError(err.message); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [authFetch]);

  const visible = useMemo(() => {
    const needle = search.trim().toLowerCase();
    return items.filter((item) => (!status || item.status === status) &&
      [item.name, item.materialFamily, item.slug, ...(item.finishes || [])].some((value) => value?.toLowerCase().includes(needle)));
  }, [items, search, status]);

  const choose = (slug) => { setSelection(slug); setError(''); setSuccess(''); };
  const write = async (path, method, payload) => {
    setProcessing(true);
    setError('');
    setSuccess('');
    try {
      const response = await authFetch(path, { method, body: JSON.stringify(payload) });
      const { item } = await parseAdminJsonResponse(response, 'Could not save this listing.');
      updatePublicCatalogCache(item);
      setItems((current) => current.some((entry) => entry.slug === item.slug)
        ? current.map((entry) => entry.slug === item.slug ? item : entry) : [...current, item]);
      setSelection(item.slug);
      setSuccess(item.status === 'LIVE' ? 'Saved and published.' : item.status === 'ARCHIVED' ? 'Archived; hidden from the storefront.' : 'Saved as a private draft.');
    } catch (err) {
      setError(err.message || 'Could not save this listing.');
    } finally { setProcessing(false); }
  };
  const save = (item, payload) => item
    ? write(`${base}/${encodeURIComponent(item.slug)}`, 'PATCH', payload)
    : write(base, 'POST', payload);
  const archive = (item) => {
    if (window.confirm(`Archive “${item.name}”? It will disappear from the public catalog. Existing records will remain unchanged.`)) {
      write(`${base}/${encodeURIComponent(item.slug)}`, 'DELETE', { revision: item.revision });
    }
  };

  return (
    <div className="space-y-5">
      <WorkspacePageHeading label="Catalog" title="Products" icon={Boxes} description="Create and edit public listings. Archive discontinued products without deleting their history."
        actions={<><Link className="staff-secondary" to="/stones">View storefront <ArrowUpRight className="size-4" /></Link><button type="button" disabled={processing} onClick={() => choose('')} className="staff-primary"><Plus className="size-4" /> Add product</button></>} />
      {error && <div role="alert" className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-950"><span>{error}</span><button type="button" onClick={() => window.location.reload()} className="staff-secondary"><RefreshCw className="size-4" /> Refresh</button></div>}
      {success && <p role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-950">{success}</p>}
      <div className={editorOpen ? 'grid items-start gap-5 xl:grid-cols-[.9fr_1.1fr]' : ''}>
        {editorOpen && <div className="xl:col-start-2 xl:row-start-1"><ProductEditor key={selected ? `${selected.slug}:${selected.revision}` : 'new'} item={selected} processing={processing} onSave={save} onArchive={archive} onCancel={() => choose(null)} /></div>}
        <section className="staff-panel rounded-2xl border border-stone-200 bg-white p-5 xl:col-start-1 xl:row-start-1" aria-labelledby="product-list-title">
          <h2 id="product-list-title" className="staff-display text-2xl">Catalog listings</h2>
          <div className="mt-4 grid gap-3 sm:grid-cols-[1fr_auto]">
            <label className="grid gap-1 text-sm font-semibold">Search products<input type="search" className={control} value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Name, finish or URL…" /></label>
            <label className="grid gap-1 text-sm font-semibold">Status
              <select className={control} value={status} onChange={(e) => setStatus(e.target.value)}>
                <option value="">All statuses</option>
                {Object.entries(statuses).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
              </select>
            </label>
          </div>
          <p role="status" className="mt-3 text-sm text-stone-600">{loading ? 'Loading products…' : `${visible.length} ${visible.length === 1 ? 'listing' : 'listings'}`}</p>
          {!loading && !visible.length && <p className="mt-4 rounded-lg bg-stone-50 p-4 text-sm">No products match those filters.</p>}
          <ul className="mt-3 divide-y divide-stone-200">
            {visible.map((item) => (
              <li key={item.slug} className="flex flex-wrap items-center justify-between gap-2 py-3">
                <div className="min-w-0 grow">
                  <p className="break-words text-sm font-semibold">{item.name}</p>
                  <p className="break-all text-xs text-stone-600">{item.materialFamily} · {item.slug}</p>
                </div>
                <div className="flex items-center gap-2">
                  <span className={`rounded-full border px-2 py-1 text-xs ${statusStyles[item.status]}`}>{statuses[item.status]}</span>
                  <button type="button" disabled={processing} onClick={() => choose(item.slug)} className="staff-secondary" aria-label={`Edit ${item.name}`}><FilePenLine className="size-4" aria-hidden="true" /> Edit</button>
                </div>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}
