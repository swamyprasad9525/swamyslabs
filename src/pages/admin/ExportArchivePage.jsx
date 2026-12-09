import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, ChartNoAxesCombined, CheckCircle2, ListFilter, LockKeyhole, Upload } from 'lucide-react';
import { useAdmin } from '../../context/AdminContext';
import WorkspacePageHeading from '../../components/admin/WorkspacePageHeading';
import { formatArchiveMonth } from './archiveDashboardData';
import { maxArchiveFileSize, parseArchiveUpload } from './archiveUpload';

const ARCHIVE_API = '/api/admin/export-drafts/archive-summary';

function PrivateReportSetup({ available, loaded }) {
  const { authFetch } = useAdmin();
  const choice = useRef(0);
  const inFlight = useRef(false);
  const [ready, setReady] = useState(null);
  const [working, setWorking] = useState(false);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);
  const dates = ready?.documentsByMonth;
  const [replaceConfirmed, setReplaceConfirmed] = useState(false);

  async function inspect(event) {
    const file = event.target.files?.[0];
    const selected = ++choice.current;
    setError(''); setSaved(false); setReady(null); setReplaceConfirmed(false);
    if (!file) return;
    try {
      if (!file.name.toLowerCase().endsWith('.json') || file.size > maxArchiveFileSize) {
        throw new Error('Select the small archive summary JSON, not the ZIP or an invoice.');
      }
      const safe = parseArchiveUpload(await file.text());
      if (selected === choice.current) setReady(safe);
    } catch (err) {
      if (selected === choice.current) setError(err.message || 'This archive summary could not be read.');
    }
  }

  async function saveReport(event) {
    event.preventDefault();
    if (!ready || inFlight.current || (available && !replaceConfirmed)) return;
    inFlight.current = true; setWorking(true); setError('');
    const form = event.currentTarget;
    try {
      const response = await authFetch(ARCHIVE_API, { method: 'PUT', body: JSON.stringify(ready) });
      if (response.status === 401) return;
      if (!response.ok) throw new Error(response.status === 400
        ? 'This summary did not pass the archive checks.'
        : 'Could not save the report. The dashboard was not changed.');
      setReady(null); setSaved(true); setReplaceConfirmed(false);
      form.reset();
      loaded();
    } catch (err) {
      setError(err.message || 'Could not save the report.');
    } finally {
      setWorking(false); inFlight.current = false;
    }
  }

  return (
    <details className="staff-panel border px-5 py-4 sm:px-6" open={!available || saved || undefined}>
      <summary className="cursor-pointer text-sm font-bold text-stone-900">
        {available ? 'Manage private archive report' : 'Set up private archive report'}
      </summary>
      <div className="max-w-2xl pt-3 text-sm text-stone-700">
        <p>{available ? 'The dashboard already has monthly data. Only replace it when you have a newer checked summary.' : 'Load the prepared aggregate summary to turn on the monthly chart. No Vercel sign-in is needed.'}</p>
        <p className="mt-2">Use the small summary JSON only. Do not upload the original ZIP, invoices, customer records, or pricing.</p>
        <form onSubmit={saveReport} className="mt-4 space-y-3">
          <label className="block max-w-full text-sm font-semibold">
            Archive summary file
            <input type="file" accept=".json,application/json" onChange={inspect} disabled={working} className="mt-2 block w-full max-w-full rounded-lg border border-stone-300 bg-white p-2 text-sm file:mr-2 file:rounded-md file:border-0 file:bg-stone-100 file:px-3 file:py-2" />
          </label>
          {dates && (
            <div className="rounded-lg border border-stone-200 bg-[#f6f7f3] p-3 text-sm text-stone-800" role="status">
              Ready to save: {formatArchiveMonth(dates[0].month)} to {formatArchiveMonth(dates.at(-1).month)}. {dates.length} months with recorded activity.
            </div>
          )}
          {available && dates && <label className="flex items-start gap-2"><input type="checkbox" className="mt-1" checked={replaceConfirmed} onChange={e => setReplaceConfirmed(e.target.checked)} /> Replace the monthly archive report.</label>}
          {error && <p role="alert" className="text-sm font-semibold text-red-800">{error}</p>}
          {saved && <p role="status" className="flex items-center gap-2 text-sm font-semibold text-emerald-900"><CheckCircle2 size={16} /> Monthly report saved. It is now visible to signed-in staff.</p>}
          <button type="submit" className="staff-primary" disabled={!ready || working || (available && !replaceConfirmed)}><Upload size={16} aria-hidden="true" /> {working ? 'Saving report…' : 'Save private report'}</button>
        </form>
      </div>
    </details>
  );
}

export default function ExportArchivePage() {
  const { authFetch } = useAdmin();
  const [result, setResult] = useState(null);
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const reload = () => { setError(false); setAttempt(i => i + 1); };
  useEffect(() => {
    const controller = new AbortController();
    authFetch(ARCHIVE_API, { signal: controller.signal }).then(async res => {
      if (res.status === 401) return;
      if (!res.ok) throw Error('Archive reports unavailable.');
      const data = await res.json();
      if (!controller.signal.aborted) setResult(data);
    }).catch(() => {
      if (!controller.signal.aborted) setError(true);
    });
    return () => controller.abort();
  }, [attempt, authFetch]);

  const materials = result?.families ?? [];
  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <WorkspacePageHeading icon={ChartNoAxesCombined} label="Staff reports · historical archive" title="Invoice archive reports"
        description="Look up historical materials and manage the private monthly dashboard. These are archive records, not new invoices, sales or shipments."
        actions={<Link to="/admin/dashboard" className="staff-secondary"><ArrowLeft size={16} aria-hidden="true" /> Staff dashboard</Link>}
      />
      {error && <div role="alert" className="staff-panel border border-rose-200 p-4 text-sm text-rose-900">
        Archive reports are temporarily unavailable. <button type="button" className="ml-2 underline" onClick={reload}>Try again</button>
      </div>}
      {!result && !error && <p role="status">Loading archive reports…</p>}
      {result && <>
        <section className="staff-panel border p-5 sm:p-6" aria-labelledby="archive-materials">
          <p className="staff-section-label flex items-center gap-2"><ListFilter size={16} aria-hidden="true" /> All-time archive</p>
          <h2 id="archive-materials" className="mt-2 text-xl font-semibold">Material details</h2>
          <p className="mt-2 text-sm leading-6 text-stone-700">Use these mentions to identify familiar products. They are not items sold, current stock or verified specifications.</p>
          {materials.length ? <ul className="mt-4 divide-y divide-stone-200">
            {materials.map(({ material, mentions, examples }) => (
              <li className="grid gap-2 py-4 sm:grid-cols-[1fr_auto]" key={material}>
                <div><h3 className="font-semibold">{material}</h3>{examples && <p className="mt-1 text-sm text-stone-600">{examples}</p>}</div>
                <span className="text-sm font-medium text-stone-700">{mentions} mentions</span>
              </li>
            ))}
          </ul> : <p className="mt-4 text-sm text-stone-600">No material details are available.</p>}
        </section>
        <PrivateReportSetup available={Boolean(result.documentsByMonth?.length)} loaded={reload} />
        <p className="flex items-center gap-2 text-sm leading-6 text-stone-700">
          <LockKeyhole className="shrink-0" size={16} aria-hidden="true" /> Staff only. Buyer data and commercial amounts are not included.
        </p>
      </>}
    </div>
  );
}
