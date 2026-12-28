import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAdmin } from '../../context/AdminContext';
import { RefreshCw, Upload, UsersRound, FileCheck2 } from 'lucide-react';
import { parseAdminJsonResponse } from '../../lib/crm';

const API = '/api/admin/business-records';
const number = new Intl.NumberFormat('en-IN');
const money = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2 });
const field = 'staff-field w-full rounded-lg border border-stone-300 px-3 py-2 text-sm';
const panel = 'staff-panel space-y-4 p-4 sm:p-5';
const label = 'block space-y-1 text-sm font-semibold text-stone-700';

function Notice({ error, status }) {
  return <>{error && <p role="alert" className="rounded-lg bg-rose-50 p-3 text-sm text-rose-800">{error}</p>}{status && <p role="status" className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-900">{status}</p>}</>;
}

function CustomerCard({ row, onSaved }) {
  const { authFetch } = useAdmin();
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const hasContact = row.phone || row.email;
  async function save(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setSaving(true);
    setError('');
    try {
      const data = await parseAdminJsonResponse(await authFetch(API + '/customers/contact', {
        method: 'PUT', body: JSON.stringify({
          name: row.name, revision: editing.revision || 0,
          phone: form.get('phone'), email: form.get('email'),
        }),
      }));
      onSaved(data);
      setEditing(false);
    } catch (e) { setError(e.message); }
    finally { setSaving(false); }
  }
  return (
    <li className="flex min-w-0 flex-col gap-3 rounded-2xl border border-stone-200 bg-white p-4 shadow-sm hover:border-emerald-700">
      <div className="flex items-start gap-3">
        <span aria-hidden="true" className="grid size-10 shrink-0 place-items-center rounded-xl bg-emerald-50 font-bold text-emerald-900">{row.name.slice(0, 2)}</span>
        <div className="min-w-0"><h3 className="break-words text-sm font-bold text-stone-900">{row.name}</h3>
          <p className="mt-1 text-xs text-stone-500">{row.sources.join(' · ')}</p>
        </div>
      </div>
      {editing ? (
        <form className="space-y-3" onSubmit={save}>
          <label className={label}>Phone<input type="tel" name="phone" maxLength={32} defaultValue={editing.phone} className={field} /></label>
          <label className={label}>Email<input type="email" name="email" maxLength={254} defaultValue={editing.email} className={field} /></label>
          <Notice error={error} />
          <div className="flex flex-wrap gap-2">
            <button disabled={saving} className="staff-primary">{saving ? 'Saving…' : 'Save contact'}</button>
            <button type="button" disabled={saving} className="staff-secondary" onClick={() => setEditing(false)}>Cancel</button>
          </div>
        </form>
      ) : (
        <>
          <div className="space-y-1 break-all text-sm font-semibold text-emerald-800">
            {row.phone && <a className="block py-2 underline" href={'tel:' + row.phone.replace(/[^+0-9]/g, '')}>Call {row.phone}</a>}
            {row.email && <a className="block py-2 underline" href={'mailto:' + row.email}>{row.email}</a>}
            {!hasContact && <p className="text-xs text-stone-500">No contact saved</p>}
          </div>
          <button type="button" className="staff-secondary mt-auto" onClick={() => { setError(''); setEditing(row); }}>{hasContact ? 'Edit contact' : 'Add contact'}</button>
        </>
      )}
    </li>
  );
}

export function InvoiceCustomerDirectory() {
  const { authFetch } = useAdmin();
  const [customers, setCustomers] = useState(null);
  const [search, setSearch] = useState('');
  const [names, setNames] = useState(null);
  const [error, setError] = useState('');
  const [status, setStatus] = useState('');
  const [busy, setBusy] = useState(false);
  const load = useCallback(async () => {
    try {
      const data = await parseAdminJsonResponse(await authFetch(API + '/customers'));
      setCustomers(data.customers);
    } catch (e) { setError(e.message); }
  }, [authFetch]);
  useEffect(() => { load(); }, [load]);
  async function chooseFile(event) {
    const file = event.target.files?.[0];
    setNames(null); setError(''); setStatus('');
    if (!file) return;
    try {
      if (file.size > 100000 || !/\.json$/i.test(file.name)) throw new Error('Choose the prepared customer-names JSON under 100 KB.');
      const payload = JSON.parse(await file.text());
      if (!Array.isArray(payload.names) || payload.names.length < 1 || payload.names.length > 500 ||
          payload.names.some((name) => typeof name !== 'string' || !name.trim() || name.length > 160) ||
          Object.keys(payload).some((key) => key !== 'names')) throw new Error('JSON must contain a names array only.');
      setNames(payload.names);
    } catch (e) { setError(e.message); }
  }
  async function importNames() {
    setBusy(true); setError(''); setStatus('');
    try {
      const data = await parseAdminJsonResponse(await authFetch(API + '/customers/import', {
        method: 'POST', body: JSON.stringify({ names }),
      }));
      setStatus(`${data.added} customer names added; ${data.alreadyPresent} already present. Existing records were kept.`);
      setNames(null);
      await load();
    } catch (e) { setError(e.message); }
    finally { setBusy(false); }
  }
  const [missing, setMissing] = useState(false);
  const visible = (customers || []).filter(row =>
    (!missing || (!row.phone && !row.email)) &&
    [row.name, row.phone, row.email].some(value => value?.toLowerCase().includes(search.trim().toLowerCase()))
  );
  return (
    <section className={panel} aria-labelledby="invoice-customers-heading">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 id="invoice-customers-heading" className="text-lg font-black text-stone-900"><UsersRound className="mr-2 inline size-5" aria-hidden="true" /> Invoice customers</h2>
        </div>
        <span className="rounded-lg bg-stone-100 px-3 py-2 text-sm font-bold">{customers === null ? 'Loading…' : `${number.format(customers.length)} names`}</span>
      </header>
      <details className="rounded-xl border border-stone-200 p-3">
        <summary className="cursor-pointer font-semibold">Import historical customer names</summary>
        <div className="mt-3 space-y-3">
          <label className={label}>Customer-names JSON<input className={field} type="file" accept=".json,application/json" onChange={chooseFile} disabled={busy} /></label>
          <p className="text-xs text-stone-500">Use a reviewed names-only summary. No existing CRM records are overwritten.</p>
          {names && <div className="space-y-2"><p className="font-semibold text-sm">Review {names.length} names</p><ul className="max-h-36 overflow-y-auto rounded-lg border border-stone-200 p-3 text-sm">{names.map((name, i) => <li key={i}>{name}</li>)}</ul><button type="button" disabled={busy} onClick={importNames} className="staff-primary"><Upload size={16} aria-hidden="true" /> {busy ? 'Importing…' : 'Import names'}</button></div>}
        </div>
      </details>
      <Notice error={error} status={status} />
      <div className="flex items-end gap-2"><label className={label + ' flex-1'}>Search invoice customers<input className={field} type="search" placeholder="Name, phone or email" value={search} onChange={(e) => setSearch(e.target.value)} /></label><button type="button" className="staff-secondary" onClick={load}><RefreshCw size={16} aria-hidden="true" /> Refresh</button></div>
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={missing} onChange={e => setMissing(e.target.checked)} />Missing contact details</label>
      {customers === null ? <p role="status">Loading invoice customers…</p> :
        !visible.length ? <p className="text-sm text-stone-500">No matching invoice customer names.</p> :
          <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {visible.map(row => <CustomerCard key={row.name} row={row} onSaved={contact => {
              setCustomers(list => list.map(item => item.name === row.name ? { ...item, ...contact } : item));
              setStatus('Contact saved for ' + row.name);
            }} />)}
          </ul>}
    </section>
  );
}

const emptyInvoice = { invoiceNumber: '', invoiceDate: '', buyerName: '', grandTotal: '', sourceFormat: 'MANUAL' };
export function HistoricalInvoiceRegister() {
  const { authFetch } = useAdmin();
  const [form, setForm] = useState(emptyInvoice);
  const [confirmed, setConfirmed] = useState(false);
  const [error, setError] = useState('');
  const [status, setStatus] = useState('');
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const load = useCallback(async () => {
    try {
      const params = new URLSearchParams({ page: String(page), search });
      setResult(await parseAdminJsonResponse(await authFetch(API + '/historical-invoices?' + params)));
    } catch (e) { setError(e.message); }
  }, [authFetch, page, search]);
  useEffect(() => { load(); }, [load]);
  function update(key, value) {
    setForm((current) => ({ ...current, [key]: value }));
    setConfirmed(false);
  }
  async function preview(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    setBusy(true); setConfirmed(false); setError(''); setStatus('');
    setForm(emptyInvoice);
    try {
      if (file.size > 1024 * 1024 || !/\.xlsx$/i.test(file.name)) throw new Error('Choose an XLSX file under 1 MB, or enter details manually.');
      const body = new FormData();
      body.set('file', file);
      const data = await parseAdminJsonResponse(await authFetch(API + '/invoice-preview', { method: 'POST', body }));
      setForm({ ...data.preview, grandTotal: data.preview.grandTotal ?? '' });
      setStatus('Workbook read. Verify every field against the original invoice before saving.');
    } catch (e) { setError(e.message); }
    finally { setBusy(false); event.target.value = ''; }
  }
  async function save(event) {
    event.preventDefault();
    if (!confirmed || form.grandTotal === '') return;
    setBusy(true); setError(''); setStatus('');
    try {
      await parseAdminJsonResponse(await authFetch(API + '/historical-invoices', {
        method: 'POST', body: JSON.stringify({ ...form, grandTotal: Number(form.grandTotal), confirmed: true }),
      }));
      setForm(emptyInvoice); setConfirmed(false); setStatus('Existing invoice recorded. No new invoice was issued.');
      if (page === 1) await load();
      else setPage(1);
    } catch (e) { setError(e.message); }
    finally { setBusy(false); }
  }
  return (
    <section className={panel} aria-labelledby="historical-invoice-heading">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div><h2 id="historical-invoice-heading" className="text-lg font-black text-stone-900"><FileCheck2 className="mr-2 inline size-5" aria-hidden="true" /> Existing GST invoice register</h2><p className="mt-1 text-sm text-stone-600">Record previously issued domestic GST invoices without altering the original or issuing a new document.</p></div>
        <span className="rounded-lg bg-stone-100 px-3 py-2 text-sm font-bold">{result ? `${result.total} matching records` : 'Loading…'}</span>
      </header>
      <details className="rounded-xl border border-stone-200 p-3">
        <summary className="cursor-pointer font-bold">Upload existing invoice</summary>
        <div className="mt-3 space-y-3">
          <label className={label}>Original GST invoice workbook (.xlsx)<input className={field} type="file" accept=".xlsx" onChange={preview} disabled={busy} /></label>
          <p className="text-xs text-stone-500">XLSX preview supports the original Swamy Slabs GST layout. For PDFs, older XLS files or other layouts, enter verified details manually. Only these four fields are saved; keep the source file in your own archive.</p>
          <form onSubmit={save} className="grid gap-3 sm:grid-cols-2">
            <label className={label}>Original invoice number<input className={field} required maxLength={80} value={form.invoiceNumber} onChange={(e) => update('invoiceNumber', e.target.value)} /></label>
            <label className={label}>Original invoice date<input className={field} required type="date" value={form.invoiceDate} onChange={(e) => update('invoiceDate', e.target.value)} /></label>
            <label className={label}>Buyer name<input className={field} required maxLength={160} value={form.buyerName} onChange={(e) => update('buyerName', e.target.value)} /></label>
            <label className={label}>Grand total (INR)<input className={field} required type="number" min="0" step="0.01" value={form.grandTotal} onChange={(e) => update('grandTotal', e.target.value)} /></label>
            <label className="flex items-start gap-2 text-sm sm:col-span-2"><input type="checkbox" checked={confirmed} onChange={(e) => setConfirmed(e.target.checked)} /> I verified these details against a previously issued domestic GST invoice.</label>
            <button type="submit" disabled={busy || !confirmed} className="staff-primary sm:justify-self-start">{busy ? 'Working…' : 'Save existing invoice'}</button>
          </form>
        </div>
      </details>
      <Notice error={error} status={status} />
      <label className={label}>Search existing invoice records<input value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} type="search" className={field} /></label>
      <div className="staff-scroll overflow-x-auto">
        <table className="staff-table w-full text-left text-sm"><thead><tr><th className="p-2">Invoice no.</th><th className="p-2">Date</th><th className="p-2">Buyer</th><th className="p-2 text-right">Original total</th></tr></thead>
          <tbody>{result?.records.map((row) => <tr key={row._id} className="border-t border-stone-100"><td className="p-2">{row.invoiceNumber}</td><td className="p-2 whitespace-nowrap">{row.invoiceDate}</td><td className="p-2">{row.buyerName}</td><td className="p-2 text-right whitespace-nowrap">{money.format(row.grandTotal)}</td></tr>)}</tbody></table>
        {result && !result.records.length && <p className="p-3 text-sm text-stone-500">No historical invoice records have been individually imported.</p>}
      </div>
      {result?.pages > 1 && <div className="flex items-center justify-between"><button className="staff-secondary" disabled={page === 1} onClick={() => setPage(page - 1)}>Previous</button><span>Page {page} of {result.pages}</span><button className="staff-secondary" disabled={page >= result.pages} onClick={() => setPage(page + 1)}>Next</button></div>}
    </section>
  );
}

export function LiveBusinessOverview() {
  const { authFetch } = useAdmin();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const load = useCallback(async () => {
    setLoading(true); setError('');
    try { setData(await parseAdminJsonResponse(await authFetch(API + '/overview'))); }
    catch (e) { setError(e.message); }
    finally { setLoading(false); }
  }, [authFetch]);
  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    function refresh() { if (document.visibilityState === 'visible') load(); }
    document.addEventListener('visibilitychange', refresh);
    return () => document.removeEventListener('visibilitychange', refresh);
  }, [load]);
  const cards = data && [
    ['Issued domestic GST invoices', data.issued, '/admin/invoices'],
    ['Imported GST references', data.imported, '/admin/invoices'],
    ['Invoice customer names', data.customers, '/admin/customers'],
    ['Saved export drafts', data.drafts, '/admin/export-drafts'],
  ];
  return (
    <section aria-labelledby="live-business-heading">
      <header className="overview-section-heading overview-section-heading--row">
        <div><h2 id="live-business-heading" className="staff-display">Live business records</h2><p className="text-sm text-stone-600">Current database records; the historical archive below stays separate to avoid double counting.</p></div>
        <button className="staff-secondary" type="button" disabled={loading} onClick={load}><RefreshCw size={16} aria-hidden="true" /> Refresh</button>
      </header>
      <Notice error={error} />
      {cards ? <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">{cards.map(([title, value, path]) => <Link key={title} to={path} className="overview-panel p-4"><p className="text-sm font-semibold text-stone-600">{title}</p><p className="mt-2 text-2xl font-black text-stone-900">{number.format(value)}</p></Link>)}</div> : !error && <p role="status">Loading live business records…</p>}
      {data && <div className="overview-panel mt-3 p-4"><p className="text-sm font-semibold text-stone-600">Active issued invoice value (not cash received)</p><p className="mt-1 text-xl font-black">{money.format(data.billed)}</p>
        {data.months?.length > 0 && <div className="mt-3"><h3 className="font-semibold">Issued invoices by month</h3><ul className="mt-2 space-y-1">{data.months.slice(-12).map((row) => <li key={row.month} className="grid grid-cols-[5.5rem_1fr_2.5rem] items-center gap-2 text-sm"><span>{row.month}</span><span className="h-2 rounded-full bg-stone-100"><span className="block h-2 rounded-full bg-amber-600" style={{ width: `${100 * row.count / Math.max(1, ...data.months.map((m) => m.count))}%` }} /></span><span className="text-right">{row.count}</span></li>)}</ul></div>}
      </div>}
    </section>
  );
}
