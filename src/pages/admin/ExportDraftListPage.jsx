import { useEffect, useState } from 'react';
import { Archive, FileText, Plus, ArrowUpRight, RefreshCw, Search, ShieldAlert } from 'lucide-react';
import { Link } from 'react-router-dom';
import WorkspacePageHeading from '../../components/admin/WorkspacePageHeading';
import { useAdmin } from '../../context/AdminContext';
import { formatCrmDate, parseAdminJsonResponse } from '../../lib/crm';
import { draftFields, EXPORT_DRAFTS_API, EXPORT_DRAFTS_PATH } from './exportDraftFormSupport';

export default function ExportDraftListPage() {
  const { authFetch } = useAdmin();
  const [state, setState] = useState({ drafts: [], busy: true, error: '', pages: 1 });
  const [refresh, setRefresh] = useState(0);
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(1);

  useEffect(() => {
    const controller = new AbortController();
    const options = { signal: controller.signal };
    setState(current => ({ ...current, busy: true, error: '' }));
    (async () => {
      try {
        const response = await authFetch(`${EXPORT_DRAFTS_API}?page=${page}`, options);
        if (response.status === 401) return;
        const data = await parseAdminJsonResponse(response, 'Could not load export drafts.');
        if (!Array.isArray(data.drafts)) throw new Error('The server did not return an export draft list.');
        if (!controller.signal.aborted) setState({
          drafts: data.drafts, busy: false, error: '', pages: Math.max(1, Number(data.pages) || 1),
        });
      } catch (error) {
        if (!controller.signal.aborted) setState(current => ({ ...current, busy: false, error: error.message || 'Could not load export drafts.' }));
      }
    })();
    return () => controller.abort();
  }, [authFetch, page, refresh]);

  const q = query.trim().toLowerCase();
  const shownDrafts = state.drafts.filter(draft => {
    const { reference, buyerName, destinationCountry } = draftFields(draft);
    return [reference, buyerName, destinationCountry].some(field => String(field || '').toLowerCase().includes(q));
  });

  return (
    <div className="mx-auto max-w-7xl space-y-5">
      <WorkspacePageHeading
        label="Billing · export preparation"
        title="Export invoice drafts"
        description="Prepare buyer, shipment and product details before your company reviews the tax treatment and issues an export invoice."
        icon={FileText}
        actions={<>
          <Link to="/admin/export-archive" className="staff-secondary"><Archive aria-hidden="true" size={16} /> Archive material reference</Link>
          <Link to={`${EXPORT_DRAFTS_PATH}/new`} className="staff-primary"><Plus aria-hidden="true" size={16} /> New export draft</Link>
        </>}
      />
      <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-amber-950">
        <ShieldAlert size={19} className="mt-0.5 shrink-0" aria-hidden="true" />
        <div>
          <p className="text-xs font-bold tracking-wide">DRAFT · NOT A TAX INVOICE</p>
          <p className="mt-1 text-sm leading-relaxed">This workspace does not issue a tax invoice or assign an invoice number, IRN, or e-way bill. Domestic GST invoices remain separate.</p>
        </div>
      </div>
      <section className="staff-panel overflow-hidden border" aria-busy={state.busy}>
        <div className="flex flex-wrap items-end gap-3 border-b border-stone-200 p-4 sm:p-5">
          <div className="min-w-[12rem] flex-1">
            <label className="mb-1.5 block text-sm font-semibold" htmlFor="export-draft-search">Filter drafts on this page</label>
            <div className="relative">
              <Search size={16} className="pointer-events-none absolute left-3 top-3.5 text-stone-500" aria-hidden="true" />
              <input type="search" id="export-draft-search" value={query} onChange={event => setQuery(event.target.value)} maxLength={120} placeholder="Buyer, destination, or internal reference" className="staff-field w-full rounded-lg border py-2 pl-10 pr-3 text-sm" />
            </div>
          </div>
          <button type="button" className="staff-secondary" disabled={state.busy} onClick={() => setRefresh(n => n + 1)}><RefreshCw size={16} aria-hidden="true" /> Refresh</button>
        </div>
        {state.busy && <p role="status" className="p-6 text-sm text-stone-600">Loading export drafts…</p>}
        {!state.busy && state.error && <p role="alert" className="p-6 text-sm font-semibold text-rose-800">{state.error} Use Refresh to try again.</p>}
        {!state.busy && !state.error && !shownDrafts.length && (
          <div className="p-8 text-center">
            <p className="font-bold text-stone-900">{q ? 'No matching drafts on this page' : 'No export drafts yet'}</p>
            <p className="mt-1 text-sm text-stone-600">{q ? 'Try the destination, buyer name, or internal reference.' : 'Create a draft to gather the details of your next export.'}</p>
          </div>
        )}
        {!state.busy && !state.error && shownDrafts.length > 0 && (
          <ul className="divide-y divide-stone-200">
            {shownDrafts.map(draft => {
              const fields = draftFields(draft);
              return (
                <li key={draft._id}>
                  <Link to={`${EXPORT_DRAFTS_PATH}/${encodeURIComponent(draft._id)}`} className="flex flex-wrap items-center justify-between gap-3 p-4 hover:bg-stone-50 sm:px-5">
                    <div className="min-w-0 break-words">
                      <p className="font-bold text-stone-900">{fields.buyerName || 'Untitled export draft'}</p>
                      <p className="mt-1 text-sm text-stone-600">{[fields.reference, fields.destinationCountry, fields.currency].filter(Boolean).join(' · ') || 'Details not entered'}</p>
                    </div>
                    <span className="flex items-center gap-2 text-xs font-semibold text-stone-700">
                      Updated {draft.updatedAt ? formatCrmDate(draft.updatedAt) : '—'} <ArrowUpRight size={16} aria-hidden="true" />
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
        {!state.error && state.pages > 1 && (
          <nav aria-label="Export draft pages" className="flex flex-wrap items-center gap-3 border-t border-stone-200 p-4">
            <button type="button" className="staff-secondary" disabled={state.busy || page <= 1} onClick={() => setPage(n => n - 1)}>Previous</button>
            <span className="text-xs font-semibold text-stone-700">Page {page} of {state.pages}</span>
            <button type="button" className="staff-secondary" disabled={state.busy || page >= state.pages} onClick={() => setPage(n => n + 1)}>Next</button>
          </nav>
        )}
      </section>

    </div>
  );
}
