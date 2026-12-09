import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Archive, ArrowLeft } from 'lucide-react';
import { useAdmin } from '../../context/AdminContext';
import WorkspacePageHeading from '../../components/admin/WorkspacePageHeading';

export default function ExportArchivePage() {
  const { authFetch } = useAdmin();
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    authFetch('/api/admin/export-drafts/archive-summary', { signal: controller.signal }).then(async res => {
      if (res.status === 401) return;
      if (!res.ok) throw Error('The archive summary is unavailable.');
      const data = await res.json();
      if (!controller.signal.aborted) setResult(data);
    }).catch(() => {
      if (!controller.signal.aborted) setError('The archive summary is unavailable.');
    });
    return () => controller.abort();
  }, [attempt, authFetch]);

  return <div className="mx-auto max-w-6xl space-y-6">
    <WorkspacePageHeading icon={Archive} label="Exports · historical reference" title="Export archive summary"
      description="Material evidence from the supplied ZIP. No historical invoices were added to the live invoice register."
      actions={<Link to="/admin/export-drafts" className="staff-secondary"><ArrowLeft size={16} aria-hidden="true" /> Export drafts</Link>}
    />
    {error && <div role="alert" className="staff-panel border border-rose-200 p-4 text-sm text-rose-900">
      {error} <button type="button" className="ml-2 underline" onClick={() => {setError(''); setAttempt(i => i + 1);}}>Try again</button>
    </div>}
    {!result && !error && <p role="status">Loading archive summary…</p>}
    {result && <>
      <dl className="grid gap-3 sm:grid-cols-3">
        {[[result.workbooksReviewed, 'Workbooks reviewed'], [result.pdfsReviewed, 'PDF reviewed'], [result.officeFilesSkipped, 'Temporary files skipped']].map(([value, label]) =>
          <div key={label} className="staff-panel flex flex-col-reverse gap-1 border p-4"><dt className="text-sm text-stone-700">{label}</dt><dd className="font-serif text-3xl">{value}</dd></div>)}
      </dl>
      <section className="staff-panel border p-4 sm:p-6" aria-labelledby="archive-materials">
        <h2 id="archive-materials" className="text-lg font-semibold">Most frequently mentioned materials</h2>
        <p className="mt-2 text-sm leading-6 text-stone-700">Counts are workbook mentions, not sales, shipments or current stock. Confirm trade names, specifications and pricing before offering a material.</p>
        <ul className="mt-4 divide-y divide-stone-200">
          {result.families.map(({ material, mentions, examples }) => <li className="grid gap-2 py-4 sm:grid-cols-[1fr_auto]" key={material}>
            <div><h3 className="font-semibold">{material}</h3><p className="mt-1 text-sm text-stone-600">{examples}</p></div>
            <span className="text-sm font-medium text-stone-700">{mentions} mentions</span>
          </li>)}
        </ul>
      </section>
      <p className="text-sm leading-6 text-stone-700">This summary excludes buyer names, contact details, invoice numbers, addresses, and commercial values. It does not establish the GST treatment for future exports.</p>
    </>}
  </div>;
}
