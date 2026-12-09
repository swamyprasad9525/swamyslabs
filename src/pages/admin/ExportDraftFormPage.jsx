import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, FileText, Plus, RefreshCw, Save, ShieldAlert, Trash2 } from 'lucide-react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import WorkspacePageHeading from '../../components/admin/WorkspacePageHeading';
import { useAdmin } from '../../context/AdminContext';
import { parseAdminJsonResponse } from '../../lib/crm';
import {
  displayAmount, draftFields, draftForm, EXPORT_DRAFTS_API, EXPORT_DRAFTS_PATH, newItem, serializeDraft, TAX_OPTIONS,
} from './exportDraftFormSupport';

const fieldStyle = 'staff-field w-full rounded-lg border px-3 py-2 text-sm';
const panel = 'staff-panel border p-4 sm:p-5';
const MAX_ITEMS = 100;

function Field({ label, hint, children }) {
  return (
    <label className="block min-w-0 space-y-1.5">
      <span className="block text-sm font-semibold text-stone-800">{label}</span>
      {children}
      {hint && <small className="block text-xs leading-relaxed text-stone-600">{hint}</small>}
    </label>
  );
}

function DraftPreview({ draft, dirty }) {
  if (!draft) return <p className="mt-2 text-sm text-stone-600">Save this draft to see its recorded commercial subtotal here.</p>;
  const fields = draftFields(draft);
  const totals = draft.totals || fields.totals || {};
  const treatment = TAX_OPTIONS.find(([value]) => value === fields.taxTreatment)?.[1] || 'Not confirmed';
  return (
    <>
      {dirty && <p className="mt-2 text-xs font-semibold text-amber-900" role="status">This preview is from the last save. Unsaved edits are not shown.</p>}
      <dl className="mt-4 grid gap-3 break-words text-sm">
        <div><dt className="text-xs text-stone-600">Recipient</dt><dd className="mt-0.5 font-semibold">{fields.buyerName || 'Not entered'}</dd></div>
        <div><dt className="text-xs text-stone-600">Destination</dt><dd className="mt-0.5 font-semibold">{fields.destinationCountry || 'Not entered'}</dd></div>
        <div><dt className="text-xs text-stone-600">Proposed tax treatment</dt><dd className="mt-0.5">{treatment}</dd></div>
        <div className="border-t border-stone-200 pt-3"><dt className="text-xs text-stone-600">Commercial subtotal</dt><dd className="mt-1 text-lg font-bold">{displayAmount(totals.subtotal, fields.currency)}</dd></div>
        <div><dt className="text-xs text-stone-600">IGST</dt><dd className="mt-0.5">{displayAmount(totals.tax, fields.currency)}</dd></div>
        {totals.total != null && <div><dt className="text-xs text-stone-600">Draft total</dt><dd className="mt-0.5 font-bold">{displayAmount(totals.total, fields.currency)}</dd></div>}
      </dl>
    </>
  );
}

function Editor({ id }) {
  const { authFetch } = useAdmin();
  const navigate = useNavigate();
  const { state: navigationState } = useLocation();
  const [form, setForm] = useState(() => draftForm());
  const [stored, setStored] = useState(null);
  const [loading, setLoading] = useState(Boolean(id));
  const [saving, setSaving] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [saveError, setSaveError] = useState('');
  const [saved, setSaved] = useState(Boolean(navigationState?.draftSaved));
  const [dirty, setDirty] = useState(false);
  const [retry, setRetry] = useState(0);
  const [rowKeys, setRowKeys] = useState([0]);
  const nextRow = useRef(1);
  const submitInFlight = useRef(false);
  const statusRef = useRef(null);
  const saveController = useRef(null);

  useEffect(() => () => saveController.current?.abort(), []);

  useEffect(() => {
    if (!id) return undefined;
    const controller = new AbortController();
    setLoading(true);
    setLoadError('');
    (async () => {
      try {
        const response = await authFetch(`${EXPORT_DRAFTS_API}/${encodeURIComponent(id)}`, { signal: controller.signal });
        if (response.status === 401) return;
        const data = await parseAdminJsonResponse(response, 'Could not open this export draft.');
        if (!data.draft?._id) throw new Error('The server did not return this export draft.');
        if (!controller.signal.aborted) {
          const fetched = draftForm(data.draft);
          setStored(data.draft);
          setForm(fetched);
          setRowKeys(fetched.items.map((_, i) => i));
          nextRow.current = fetched.items.length;
          setDirty(false);
          setLoading(false);
        }
      } catch (error) {
        if (!controller.signal.aborted) {
          setLoadError(error.message || 'Could not open this export draft.');
          setLoading(false);
        }
      }
    })();
    return () => controller.abort();
  }, [authFetch, id, retry]);

  useEffect(() => {
    if (!dirty) return undefined;
    const warn = event => {
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  function markEdited() {
    setDirty(true);
    setSaved(false);
    setSaveError('');
  }

  function change(event) {
    const { name, value } = event.target;
    setForm(current => ({ ...current, [name]: name === 'currency' ? value.toUpperCase() : value }));
    markEdited();
  }

  function editRow(index, key, value) {
    setForm(current => ({ ...current, items: current.items.map((row, i) => i === index ? { ...row, [key]: value } : row) }));
    markEdited();
  }

  function appendRow() {
    const key = nextRow.current++;
    setRowKeys(keys => [...keys, key]);
    setForm(current => ({ ...current, items: [...current.items, newItem()] }));
    markEdited();
  }

  function removeRow(index) {
    setRowKeys(keys => keys.filter((_, i) => i !== index));
    setForm(current => ({ ...current, items: current.items.filter((_, i) => i !== index) }));
    markEdited();
  }

  async function saveDraft(event) {
    event.preventDefault();
    if (submitInFlight.current) return;
    submitInFlight.current = true;
    setSaving(true);
    setSaved(false);
    setSaveError('');
    const controller = new AbortController();
    saveController.current = controller;
    try {
      const response = await authFetch(id ? `${EXPORT_DRAFTS_API}/${encodeURIComponent(id)}` : EXPORT_DRAFTS_API, {
        method: id ? 'PATCH' : 'POST',
        body: JSON.stringify(serializeDraft(form)),
        signal: controller.signal,
      });
      if (response.status === 401) return;
      const data = await parseAdminJsonResponse(response, 'Could not save this export draft.');
      const draft = data.draft;
      if (!draft?._id) throw new Error('The server did not confirm that this draft was saved.');
      if (!controller.signal.aborted) {
        setStored(draft);
        setSaved(true);
        setDirty(false);
        if (!id) navigate(`${EXPORT_DRAFTS_PATH}/${encodeURIComponent(draft._id)}`, { replace: true, state: { draftSaved: true } });
      }
    } catch (error) {
      if (!controller.signal.aborted) {
        setSaveError(error.message || 'Could not save this export draft.');
        requestAnimationFrame(() => statusRef.current?.focus());
      }
    } finally {
      submitInFlight.current = false;
      if (!controller.signal.aborted) setSaving(false);
    }
  }

  return (
    <div className="mx-auto max-w-7xl space-y-5">
      <WorkspacePageHeading
        label="Billing · export preparation"
        title={id ? 'Edit export invoice draft' : 'New export invoice draft'}
        description="Prepare a draft for staff review. Saving does not issue or send an invoice."
        icon={FileText}
        actions={<Link to={EXPORT_DRAFTS_PATH} className="staff-secondary" onClick={event => {
          if ((saving || dirty) && !window.confirm('Leave this form? Unsaved changes may be lost.')) event.preventDefault();
        }}><ArrowLeft size={16} aria-hidden="true" /> All export drafts</Link>}
      />
      <p className="hidden font-bold print:block">DRAFT · NOT A TAX INVOICE</p>
      {loading && <p className={panel} role="status">Loading export draft…</p>}
      {!loading && loadError && (
        <div className={panel}>
          <p className="font-semibold text-rose-800" role="alert">{loadError}</p>
          <button className="staff-secondary mt-4" type="button" onClick={() => setRetry(n => n + 1)}><RefreshCw size={16} aria-hidden="true" /> Try again</button>
        </div>
      )}
      {!loading && !loadError && (
        <div className="grid min-w-0 gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(14rem,19rem)]">
          <form onSubmit={saveDraft} className="min-w-0 space-y-5">
            <fieldset className={`${panel} grid min-w-0 gap-4 sm:grid-cols-2`} disabled={saving}>
              <legend className="sr-only">Shipment and buyer details</legend>
              <h2 className="text-base font-bold sm:col-span-2">Shipment and buyer details</h2>
              <Field label="Proposed invoice date"><input className={fieldStyle} type="date" name="invoiceDate" value={form.invoiceDate} onChange={change} /></Field>
              <Field label="Internal reference" hint="Optional. This is not a tax invoice number."><input className={fieldStyle} name="reference" maxLength={60} value={form.reference} onChange={change} /></Field>
              <Field label="Buyer name"><input className={fieldStyle} name="buyerName" maxLength={160} value={form.buyerName} onChange={change} /></Field>
              <Field label="Destination country"><input className={fieldStyle} name="destinationCountry" maxLength={100} value={form.destinationCountry} onChange={change} /></Field>
              <Field label="Buyer address"><textarea className={fieldStyle} name="buyerAddress" rows={3} maxLength={500} value={form.buyerAddress} onChange={change} /></Field>
              <Field label="Delivery address"><textarea className={fieldStyle} name="deliveryAddress" rows={3} maxLength={500} value={form.deliveryAddress} onChange={change} /></Field>
              <Field label="Transaction currency" hint="Use a three-letter code, e.g. USD. No conversion is assumed."><input className={fieldStyle} name="currency" maxLength={3} value={form.currency} onChange={change} spellCheck={false} /></Field>
              <Field label="Proposed tax treatment" hint="Choose only the treatment confirmed for this export."><select className={fieldStyle} name="taxTreatment" value={form.taxTreatment} onChange={change}>
                {TAX_OPTIONS.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
              </select></Field>
            </fieldset>
            <fieldset className={`${panel} min-w-0 space-y-4`} disabled={saving}>
              <legend className="sr-only">Product line items</legend>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-base font-bold">Product line items</h2>
                  <p className="mt-1 text-sm text-stone-600">Enter the agreed unit, quantity, and price in the transaction currency.</p>
                </div>
                <button type="button" onClick={appendRow} className="staff-secondary" disabled={form.items.length >= MAX_ITEMS}><Plus size={16} aria-hidden="true" /> Add line item</button>
              </div>
              {form.items.map((row, i) => (
                <fieldset key={rowKeys[i]} className="grid min-w-0 gap-3 rounded-lg border border-stone-200 p-3 sm:grid-cols-2">
                  <legend className="px-1 text-sm font-bold">Line {i + 1}</legend>
                  <div className="sm:col-span-2"><Field label="Description"><input className={fieldStyle} value={row.description} maxLength={240} onChange={event => editRow(i, 'description', event.target.value)} /></Field></div>
                  <Field label="HSN code" hint="Optional in a draft; confirm before issuing the actual invoice."><input className={fieldStyle} value={row.hsn} inputMode="numeric" maxLength={8} onChange={event => editRow(i, 'hsn', event.target.value)} /></Field>
                  <Field label="Unit"><input className={fieldStyle} value={row.unit} placeholder="e.g. SQM" maxLength={20} onChange={event => editRow(i, 'unit', event.target.value)} /></Field>
                  <Field label="Quantity"><input className={fieldStyle} type="number" min="0" max="100000000" step="any" value={row.quantity} onChange={event => editRow(i, 'quantity', event.target.value)} /></Field>
                  <Field label="Unit price"><input className={fieldStyle} type="number" min="0" max="1000000000" step="any" value={row.unitPrice} onChange={event => editRow(i, 'unitPrice', event.target.value)} /></Field>
                  <button type="button" onClick={() => removeRow(i)} className="staff-secondary justify-self-start text-rose-800 sm:col-span-2" aria-label={`Remove line ${i + 1}`}><Trash2 size={16} aria-hidden="true" /> Remove line</button>
                </fieldset>
              ))}
            </fieldset>
            <fieldset className={panel} disabled={saving}>
              <legend className="sr-only">Staff notes</legend>
              <Field label="Internal notes" hint="Optional. Do not add bank details, passwords, or private contact information.">
                <textarea className={fieldStyle} name="notes" rows={3} maxLength={2000} value={form.notes} onChange={change} />
              </Field>
            </fieldset>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <button type="submit" className="staff-primary" disabled={saving}><Save size={16} aria-hidden="true" /> {saving ? 'Saving…' : 'Save draft'}</button>
              {saved && <p role="status" className="text-sm font-semibold text-emerald-800">Draft saved. No invoice was issued.</p>}
              {saveError && <p role="alert" tabIndex={-1} ref={statusRef} className="basis-full rounded-lg bg-rose-50 p-3 text-sm font-semibold text-rose-900">{saveError}</p>}
            </div>
          </form>
          <aside className={`${panel} self-start`} aria-label="Saved draft preview">
            <div className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-amber-950">
              <ShieldAlert size={17} className="shrink-0" aria-hidden="true" />
              <p className="text-xs font-bold tracking-wide">DRAFT · NOT A TAX INVOICE</p>
            </div>
            <h2 className="mt-4 text-base font-bold">Saved draft preview</h2>
            <p className="mt-1 text-sm text-stone-600">For staff review only. No invoice number, IRN or e-way bill is issued here.</p>
            <DraftPreview draft={stored} dirty={dirty} />
          </aside>
        </div>
      )}
    </div>
  );
}

export default function ExportDraftFormPage() {
  const { id } = useParams();
  return <Editor key={id || 'new'} id={id} />;
}
