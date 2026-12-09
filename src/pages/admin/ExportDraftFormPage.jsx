import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, FileText, Eye, Pencil, Plus, RefreshCw, Save, ShieldAlert, Trash2 } from 'lucide-react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import LegacyExportDraftPreview from '../../components/admin/LegacyExportDraftPreview';
import { exportLayoutFields, exportSizeLimit } from '../../lib/exportLayoutFields';
import WorkspacePageHeading from '../../components/admin/WorkspacePageHeading';
import { exportSellerFields, EXPORT_SELLER_FIELDS } from '../../lib/invoiceSeller';
import useInvoiceSeller from '../../context/useInvoiceSeller';
import { useAdmin } from '../../context/AdminContext';
import { parseAdminJsonResponse } from '../../lib/crm';
import {
  draftForm, EXPORT_DRAFTS_API, EXPORT_DRAFTS_PATH, newItem, serializeDraft, TAX_OPTIONS,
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

function Editor({ id }) {
  const { authFetch } = useAdmin();
  const navigate = useNavigate();
  const { state: navigationState } = useLocation();
  const { seller, failed: sellerFailed, retry: retrySeller } = useInvoiceSeller(!id);
  const [form, setForm] = useState(() => draftForm());
  const [showPreview, setShowPreview] = useState(false);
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

  const displayForm = id ? form : { ...form, ...exportSellerFields(seller) };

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
    if (submitInFlight.current || (!id && !seller)) return;
    submitInFlight.current = true;
    setSaving(true);
    setSaved(false);
    setSaveError('');
    const controller = new AbortController();
    saveController.current = controller;
    try {
      const response = await authFetch(id ? `${EXPORT_DRAFTS_API}/${encodeURIComponent(id)}` : EXPORT_DRAFTS_API, {
        method: id ? 'PATCH' : 'POST',
        body: JSON.stringify(serializeDraft(displayForm)),
        signal: controller.signal,
      });
      if (response.status === 401) return;
      const data = await parseAdminJsonResponse(response, 'Could not save this export draft.');
      const draft = data.draft;
      if (!draft?._id) throw new Error('The server did not confirm that this draft was saved.');
      if (!controller.signal.aborted) {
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

  function switchView(preview) {
    setShowPreview(preview);
    requestAnimationFrame(() => document.getElementById('export-editor-view')?.focus());
  }

  return (
    <div className="mx-auto max-w-6xl space-y-5">
      <WorkspacePageHeading
        label="Billing · export preparation"
        title={id ? 'Edit export invoice draft' : 'New export invoice draft'}
        description="Enter the shipment and product details, then review the draft in your familiar export invoice layout."
        icon={FileText}
        actions={<Link to={EXPORT_DRAFTS_PATH} className="staff-secondary" onClick={event => {
          if ((saving || dirty) && !window.confirm('Leave this form? Unsaved changes may be lost.')) event.preventDefault();
        }}><ArrowLeft size={16} aria-hidden="true" /> All export drafts</Link>}
      />

      {loading && <p className={panel} role="status">Loading export draft…</p>}
      {!loading && loadError && (
        <div className={panel}>
          <p className="font-semibold text-rose-800" role="alert">{loadError}</p>
          <button className="staff-secondary mt-4" type="button" onClick={() => setRetry(n => n + 1)}><RefreshCw size={16} aria-hidden="true" /> Try again</button>
        </div>
      )}
      {!loading && !loadError && (
        <div id="export-editor-view" tabIndex={-1} className="min-w-0 space-y-5 scroll-mt-20">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-amber-950">
            <div className="flex items-start gap-3">
              <ShieldAlert size={19} className="shrink-0" aria-hidden="true" />
              <div>
                <p className="text-sm font-bold">Draft only. No GST invoice will be issued.</p>
                <p className="mt-1 text-xs">Use your current approved process to issue export invoices.</p>
              </div>
            </div>
            {showPreview
              ? <button className="staff-secondary" type="button" onClick={() => switchView(false)}><Pencil size={16} aria-hidden="true" /> Back to editing</button>
              : <button className="staff-secondary" type="button" disabled={!id && !seller} onClick={() => switchView(true)}><Eye size={16} aria-hidden="true" /> Preview invoice layout</button>}
          </div>
          {showPreview && <LegacyExportDraftPreview form={displayForm} />}
          <form onSubmit={saveDraft} className="min-w-0 space-y-5" hidden={showPreview}>
            {!id && !seller && (sellerFailed ? (
              <p className="staff-panel p-4 text-sm" role="alert">Could not load company details. <button type="button" className="underline" onClick={retrySeller}>Retry</button></p>
            ) : <p className="staff-panel p-4 text-sm" role="status">Loading company details…</p>)}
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
            <details className={panel}>
              <summary className="min-h-9 cursor-pointer font-bold text-stone-900">Exporter, shipping and print details</summary>
              <p className="mt-1 text-sm text-stone-600">Optional while preparing a draft. Enter the current shipment details, not values copied from old invoices.</p>
              <fieldset className="mt-4 grid min-w-0 gap-4 sm:grid-cols-2" disabled={saving}>
                <legend className="sr-only">Exporter, shipping and print details</legend>
                {exportLayoutFields.map(([name, label, maxLength, multiline]) => (
                  <Field label={label} key={name} hint={!id && Object.hasOwn(EXPORT_SELLER_FIELDS, name) ? "From the company billing profile." : undefined}>
                    {multiline
                      ? <textarea className={fieldStyle} name={name} rows={3} maxLength={maxLength} value={displayForm[name]} readOnly={!id && Object.hasOwn(EXPORT_SELLER_FIELDS, name)} onChange={change} />
                      : <input className={fieldStyle} name={name} maxLength={maxLength} value={displayForm[name]} readOnly={!id && Object.hasOwn(EXPORT_SELLER_FIELDS, name)} onChange={change} />}
                  </Field>
                ))}
              </fieldset>
            </details>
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
                  <Field label="Size" hint="Optional. Add dimensions as they should appear on the invoice."><input className={fieldStyle} value={row.size} maxLength={exportSizeLimit} onChange={event => editRow(i, 'size', event.target.value)} /></Field>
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
              <div className="flex flex-wrap gap-2">
                <button type="submit" className="staff-primary" disabled={saving || (!id && !seller)}><Save size={16} aria-hidden="true" /> {saving ? 'Saving…' : 'Save draft'}</button>
                <button type="button" className="staff-secondary" disabled={!id && !seller} onClick={() => switchView(true)}><Eye size={16} aria-hidden="true" /> Preview layout</button>
              </div>
              {saved && <p role="status" className="text-sm font-semibold text-emerald-800">Draft saved. No invoice was issued.</p>}
              {saveError && <p role="alert" tabIndex={-1} ref={statusRef} className="basis-full rounded-lg bg-rose-50 p-3 text-sm font-semibold text-rose-900">{saveError}</p>}
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

export default function ExportDraftFormPage() {
  const { id } = useParams();
  return <Editor key={id || 'new'} id={id} />;
}
