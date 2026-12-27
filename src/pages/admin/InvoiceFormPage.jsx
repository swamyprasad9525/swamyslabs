import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Building2, Check, ChevronDown, Eye, FilePlus2, Layers3, Plus, ReceiptText, Save, ShieldCheck, Trash2, Truck, WalletCards } from 'lucide-react';
import { useAdmin } from '../../context/AdminContext';
import useInvoiceSeller from '../../context/useInvoiceSeller';
import InvoicePrint from '../../components/admin/InvoicePrint';
import { BuyerCatalogProvider, useBuyerCatalog } from '../../context/BuyerCatalogContext';
import { amountInWords, computeTotals, deriveTaxType, getFY } from '../../../src-server/utils/invoiceHelpers';
import { INDIAN_GST_STATES, getStateCodeByName } from '../../data/gstStates';
import { firstGstError, GST_STUDIO_STEPS, gstInvoicePayload, gstItem, initialGstForm } from './gstStudioData';
import './gstStudio.css';

const money = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' });
const moneyText = value => money.format(Number.isFinite(value) ? value : 0);
const domesticList = '/admin/invoices';
const stepIcons = [Building2, Layers3, ReceiptText];

function Field({ label, id, hint, children, className = '' }) {
  return <div className={'gst-studio__field ' + className}>
    <label htmlFor={id}>{label}</label>
    {children}
    {hint && <small id={id + '-hint'}>{hint}</small>}
  </div>;
}

function Input({ id, label, value, onChange, className, hint, ...props }) {
  return <Field id={id} label={label} className={className} hint={hint}>
    <input id={id} className="staff-field gst-studio__input" value={value} onChange={e => onChange(e.target.value)} aria-describedby={hint ? id + '-hint' : undefined} {...props} />
  </Field>;
}

function Select({ id, label, value, onChange, options, hint, className, placeholder }) {
  return <Field id={id} label={label} className={className} hint={hint}>
    <select id={id} className="staff-field gst-studio__input" value={value} onChange={e => onChange(e.target.value)} aria-describedby={hint ? id + '-hint' : undefined}>
      {placeholder && <option value="" disabled>{placeholder}</option>}
      {options.map(o => typeof o === 'string' ? <option key={o}>{o}</option> : <option key={o.code} value={o.name}>{o.name} ({o.code})</option>)}
    </select>
  </Field>;
}

function Textarea({ id, label, value, onChange, maxLength, className, placeholder }) {
  return <Field id={id} label={label} className={className}>
    <textarea className="staff-field gst-studio__input" id={id} rows={3} maxLength={maxLength} value={value}
      onChange={e => onChange(e.target.value)} placeholder={placeholder} />
  </Field>;
}

function Disclosure({ title, detail, children }) {
  return <details className="gst-studio__disclosure">
    <summary><span><strong>{title}</strong><small>{detail}</small></span><ChevronDown size={18} aria-hidden="true" /></summary>
    <div>{children}</div>
  </details>;
}

function LiveTotals({ totals, taxRate, taxType, lines }) {
  const label = !taxType ? 'GST' : taxType === 'IGST' ? 'IGST' : 'CGST + SGST';
  return <aside className="gst-studio__totals" aria-labelledby="gst-totals-heading">
    <span className="gst-studio__totals-icon"><WalletCards size={20} aria-hidden="true" /></span>
    <p className="gst-studio__eyebrow">Live estimate</p>
    <h2 id="gst-totals-heading" className="staff-display">Invoice total</h2>
    <p className="gst-studio__total-amount" aria-live="polite">{moneyText(totals.grandTotal)}</p>
    <dl>
      <div><dt>Taxable value</dt><dd>{moneyText(totals.taxableValue)}</dd></div>
      <div><dt>{label}{taxRate !== '' ? ' · ' + taxRate + '%' : ''}</dt><dd>{moneyText(totals.taxAmount)}</dd></div>
      <div><dt>Item lines</dt><dd>{lines}</dd></div>
    </dl>
    <p className="gst-studio__totals-note"><ShieldCheck size={15} aria-hidden="true" /> No invoice number is assigned until you save.</p>
  </aside>;
}

function StudioSteps({ step, farthest, go }) {
  return <nav aria-label="GST invoice progress" className="gst-studio__steps">
    <ol>
      {GST_STUDIO_STEPS.map((label, index) => {
        const Icon = stepIcons[index];
        return <li key={label}>
          <button className="gst-studio__step" type="button" onClick={() => go(index)} disabled={index > farthest}
            aria-current={index === step ? 'step' : undefined} data-complete={index < step ? 'true' : undefined}>
            <span className="gst-studio__step-icon">{index < step ? <Check size={17} aria-hidden="true" /> : <Icon size={17} aria-hidden="true" />}</span>
            <span><span className="gst-studio__step-number">Step {index + 1}</span><strong>{label}</strong></span>
          </button>
        </li>;
      })}
    </ol>
  </nav>;
}

export default function InvoiceFormPage() {
  return <BuyerCatalogProvider><DomesticInvoiceEditor /></BuyerCatalogProvider>;
}

function DomesticInvoiceEditor() {
  const { items: products, pending: catalogLoading } = useBuyerCatalog();
  const { authFetch, logout } = useAdmin();
  const navigate = useNavigate();
  const { seller, failed: sellerFailed, retry: retrySeller } = useInvoiceSeller();
  const [form, setForm] = useState(initialGstForm);
  const [step, setStep] = useState(0);
  const [farthest, setFarthest] = useState(0);
  const [preview, setPreview] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [edited, setEdited] = useState(false);
  const [error, setError] = useState('');
  const nextItem = useRef(1);
  const saving = useRef(false);
  const saved = useRef(false);

  useEffect(() => {
    if (!edited) return undefined;
    const warn = event => {
      if (saved.current) return;
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [edited]);

  const fy = getFY(form.invoiceDate);
  const supplyStateCode = getStateCodeByName(form.placeOfSupply);
  const taxType = seller && supplyStateCode ? deriveTaxType(supplyStateCode, seller.stateCode) : '';
  const totals = computeTotals(form.lineItems, form.taxRate);
  const payload = gstInvoicePayload(form);
  const previewInvoice = {
    ...payload, ...totals, invoiceNumber: payload.invoiceNumber, seller, taxType,
    amountInWords: totals.grandTotal > 0 ? amountInWords(totals.grandTotal) : '',
  };

  function update(updater) {
    setForm(updater);
    setEdited(true);
    setError('');
  }
  const set = (name, value) => update(f => ({ ...f, [name]: value }));
  const sub = (group, name, value) => update(f => ({ ...f, [group]: { ...f[group], [name]: value } }));
  const setPartyState = (group, state) => update(f => ({ ...f, [group]: { ...f[group], state, stateCode: getStateCodeByName(state) } }));
  const patchItem = (key, changes) => update(f => ({ ...f, lineItems: f.lineItems.map(i => i.key === key ? { ...i, ...changes } : i) }));

  function focus(id) {
    requestAnimationFrame(() => requestAnimationFrame(() => {
      const element = document.getElementById(id);
      if (!element) return;
      if (element.closest('details')) element.closest('details').open = true;
      element.focus();
    }));
  }
  function go(target) {
    if (target === step || target > farthest) return;
    if (target > step) {
      const problem = firstGstError(form, seller, target - 1);
      if (problem) {
        setError(problem.message);
        setStep(problem.step);
        focus(problem.field);
        return;
      }
    }
    setStep(target); setError('');
    focus('gst-step-heading');
  }

  function addLine() {
    const key = nextItem.current++;
    update(f => ({ ...f, lineItems: [...f.lineItems, gstItem(key)] }));
    focus('gst-item-' + key + '-description');
  }

  function removeLine(key) {
    const at = form.lineItems.findIndex(i => i.key === key);
    const next = form.lineItems[at + 1] || form.lineItems[at - 1];
    if (!next) return;
    update(f => ({ ...f, lineItems: f.lineItems.filter(i => i.key !== key) }));
    focus('gst-item-' + next.key + '-description');
  }

  function next(event) {
    event.preventDefault();
    const problem = firstGstError(form, seller, step);
    if (problem) {
      setError(problem.message);
      setStep(problem.step);
      focus(problem.field);
      return;
    }
    if (step < 2) {
      setStep(step + 1);
      setFarthest(current => Math.max(current, step + 1));
      focus('gst-step-heading');
    } else {
      setPreview(true);
      focus('gst-preview-heading');
    }
  }

  function returnToReview() {
    setPreview(false); setError('');
    focus('gst-step-heading');
  }

  async function save() {
    if (saving.current || !preview) return;
    const problem = firstGstError(form, seller);
    if (problem) {
      setPreview(false); setStep(problem.step); setError(problem.message); focus(problem.field);
      return;
    }
    saving.current = true;
    setSubmitting(true);
    setError('');
    try {
      const response = await authFetch('/api/invoices', { method: 'POST', body: JSON.stringify(payload) });
      if (response.status === 401) { logout(); return; }
      const data = await response.json();
      if (!response.ok || !data.invoice?._id) throw new Error(data.error || 'The invoice could not be saved.');
      saved.current = true;
      navigate(domesticList + '/' + data.invoice._id);
    } catch (err) {
      setError(err.message || 'The invoice could not be saved.');
      focus('gst-preview-heading');
    } finally {
      saving.current = false;
      setSubmitting(false);
    }
  }

  function confirmLeave(event) {
    if (edited && !window.confirm('Leave this form? Unsaved invoice details will be lost.')) event.preventDefault();
  }

  if (preview) return <div className="gst-print-page gst-studio gst-studio--preview">
    <header className="gst-studio__preview-bar no-print">
      <button type="button" className="staff-secondary" onClick={returnToReview} disabled={submitting}><ArrowLeft size={17} aria-hidden="true" /> Return to editor</button>
      <div><p className="gst-studio__eyebrow">Not issued</p><h1 id="gst-preview-heading" tabIndex={-1} className="staff-display">Draft A4 preview</h1></div>
      <button type="button" className="staff-primary" onClick={save} disabled={submitting}><Save size={17} aria-hidden="true" /> {submitting ? 'Saving…' : 'Save invoice'}</button>
    </header>
    {error && <p className="gst-studio__error no-print" role="alert">{error}</p>}
    <p className="gst-studio__preview-note no-print">Check the buyer, items, and total before saving. The invoice number is assigned on save.</p>
    <div className="gst-document-spacing staff-document-frame staff-scroll" role="region" aria-label="GST invoice draft preview" tabIndex={0}>
      <InvoicePrint invoice={previewInvoice} draft />
    </div>
  </div>;

  return <div className="gst-studio">
    <header className="gst-studio__hero">
      <div className="gst-studio__hero-links">
        <Link to={domesticList} onClick={confirmLeave}><ArrowLeft size={15} aria-hidden="true" /> GST invoice register</Link>
        <Link to="/admin/export-drafts" onClick={confirmLeave}>Export drafts <ArrowRight size={15} aria-hidden="true" /></Link>
      </div>
      <div className="gst-studio__hero-heading">
        <div>
          <p className="gst-studio__eyebrow">Domestic billing studio</p>
          <h1 className="staff-display">New GST invoice</h1>
          <p>Buyer details, items, then review. Your company information is already filled in.</p>
        </div>
        <div className="gst-studio__hero-mark" aria-hidden="true"><FilePlus2 size={36} strokeWidth={1.3} /></div>
      </div>
    </header>

    <StudioSteps step={step} farthest={farthest} go={go} />

    <div className="gst-studio__layout">
      <form className="gst-studio__form" onSubmit={next} noValidate>
        {error && <p className="gst-studio__error" role="alert">{error}</p>}
        <section className="gst-studio__panel gst-studio__stage" key={step} aria-labelledby="gst-step-heading">
          <div className="gst-studio__panel-title">
            <div><p className="gst-studio__eyebrow">Step {step + 1} of 3</p>
            <h2 id="gst-step-heading" tabIndex={-1} className="staff-display">{['Buyer and delivery', 'Products and tax', 'Review and preview'][step]}</h2></div>
          </div>

          {step === 0 && <>
            <div className="gst-studio__seller" id="gst-seller-status" tabIndex={-1}>
              <Building2 size={18} aria-hidden="true" />
              {seller ? <div><strong>{seller.name}</strong><span>Seller GSTIN: {seller.gstin}</span></div>
                : sellerFailed ? <div><strong>Company billing details couldn’t load.</strong><button type="button" onClick={retrySeller}>Retry</button></div>
                : <span role="status">Loading company details…</span>}
            </div>
            <div className="gst-studio__fields">
              <Input id="gst-buyer-name" label="Buyer name" value={form.buyer.name} onChange={v => sub('buyer', 'name', v)} maxLength={160} placeholder="Company or buyer name" required />
              <Input id="gst-invoice-date" label="Invoice date" type="date" value={form.invoiceDate} onChange={v => set('invoiceDate', v)} required />
              <Input id="gst-buyer-gstin" label="Buyer GSTIN" value={form.buyer.gstin} onChange={v => sub('buyer', 'gstin', v.toUpperCase())} maxLength={15} placeholder="GSTIN, if applicable" />
              <Select id="gst-buyer-state" label="Buyer state" value={form.buyer.state} options={INDIAN_GST_STATES} onChange={v => setPartyState('buyer', v)} />
              <Select id="gst-supply-place" label="Place of supply (state)" value={form.placeOfSupply} options={INDIAN_GST_STATES} onChange={v => set('placeOfSupply', v)} placeholder="Select and confirm state" hint="Confirm the applicable place of supply; it determines the GST split." />
              <Textarea id="gst-buyer-address" label="Billing address" value={form.buyer.address} onChange={v => sub('buyer', 'address', v)} maxLength={1000} className="gst-studio__span" placeholder="Street, city and postal code" />
            </div>

            <label className="gst-studio__toggle">
              <input type="checkbox" checked={form.sameAsbuyer} onChange={e => set('sameAsbuyer', e.target.checked)} />
              <span><strong>Ship to the billing address</strong><small>Uncheck to enter a different consignee.</small></span>
            </label>
            {!form.sameAsbuyer && <div className="gst-studio__fields gst-studio__reveal">
              <Input id="gst-consignee-name" label="Consignee name" value={form.consignee.name} onChange={v => sub('consignee', 'name', v)} maxLength={160} required />
              <Select id="gst-consignee-state" label="Delivery state" value={form.consignee.state} options={INDIAN_GST_STATES} onChange={v => setPartyState('consignee', v)} />
              <Input id="gst-consignee-gstin" label="Consignee GSTIN" value={form.consignee.gstin} onChange={v => sub('consignee', 'gstin', v.toUpperCase())} maxLength={15} placeholder="GSTIN, if applicable" />
              <Input id="gst-consignee-place" label="Delivery place" value={form.consignee.place} onChange={v => sub('consignee', 'place', v)} />
              <Textarea id="gst-consignee-address" label="Shipping address" value={form.consignee.address} onChange={v => sub('consignee', 'address', v)} maxLength={1000} className="gst-studio__span" />
            </div>}
          </>}

          {step === 1 && <>
            <div className="gst-studio__item-list" aria-label="Invoice line items">
              {form.lineItems.map((item, index) => {
                const id = 'gst-item-' + item.key + '-';
                const patch = (name, value) => patchItem(item.key, { [name]: value });
                return <fieldset className="gst-studio__item gst-studio__reveal" key={item.key}>
                  <legend className="sr-only">Item {index + 1}</legend>
                  <div className="gst-studio__item-header">
                    <span>Item {index + 1}</span>
                    <strong>{moneyText(totals.lineItems[index]?.amount)}</strong>
                    {form.lineItems.length > 1 && <button type="button" className="gst-studio__remove" onClick={() => removeLine(item.key)} aria-label={'Remove item ' + (index + 1)}><Trash2 size={17} aria-hidden="true" /></button>}
                  </div>
                  <div className="gst-studio__fields">
                    <Field id={id + 'catalog'} label="Find a product" className="gst-studio__span">
                      <select id={id + 'catalog'} className="staff-field gst-studio__input" value="" onChange={e => {
                        const product = products.find(p => p.id === e.target.value);
                        if (product) patchItem(item.key, { description: product.name, rate: '', hsnCode: '' });
                      }}>
                        <option value="">{catalogLoading ? 'Loading products…' : 'Choose a catalog name (optional)'}</option>
                        {products.map(product => <option key={product.id} value={product.id}>{product.name}</option>)}
                      </select>
                    </Field>
                    <Input id={id + 'description'} label="Description of goods" value={item.description} onChange={v => patch('description', v)} className="gst-studio__span" placeholder="Description of Goods" maxLength={500} required />
                    <Input id={id + 'qty'} label="Quantity" value={item.qty} onChange={v => patch('qty', v)} type="number" min="0" step="any" placeholder="Qty" required />
                    <Input id={id + 'rate'} label="Unit rate (₹)" value={item.rate} onChange={v => patch('rate', v)} type="number" min="0" step="any" placeholder="Rate" required />
                    <Input id={id + 'unit'} label="Unit" value={item.unit} onChange={v => patch('unit', v)} maxLength={30} />
                    <Input id={id + 'hsn'} label="HSN code" value={item.hsnCode} onChange={v => patch('hsnCode', v)} maxLength={8} inputMode="numeric" placeholder="Verified HSN" />
                  </div>
                </fieldset>;
              })}
            </div>
            <button type="button" className="staff-secondary gst-studio__add" onClick={addLine} disabled={form.lineItems.length >= 100}><Plus size={18} aria-hidden="true" /> Add line item</button>
            <div className="gst-studio__fields gst-studio__tax">
              <Input id="gst-tax-rate" label="GST rate (%)" value={form.taxRate} onChange={v => set('taxRate', v)} type="number" min="0" max="100" step="any" required hint="Confirm the rate for this invoice. It is not inferred from the catalog." />
            </div>
            <Disclosure title="Packing details" detail={form.packing.totalCrates ? form.packing.totalCrates + ' crates · ' + form.packing.piecesPerCrate + ' pcs per crate' : 'Crates and pieces per crate'}>
              <div className="gst-studio__fields">
                <Input id="gst-crates" label="Total crates" value={form.packing.totalCrates} onChange={v => sub('packing', 'totalCrates', v)} type="number" min="0" step="1" />
                <Input id="gst-pieces" label="Pieces per crate" value={form.packing.piecesPerCrate} onChange={v => sub('packing', 'piecesPerCrate', v)} type="number" min="0" step="any" />
              </div>
            </Disclosure>
          </>}

          {step === 2 && <>
            <dl className="gst-studio__review">
              <div><dt>Billed to</dt><dd>{form.buyer.name}</dd><small>{form.buyer.state}</small></div>
              <div><dt>Shipped to</dt><dd>{form.sameAsbuyer ? 'Same as buyer' : form.consignee.name}</dd><small>{payload.consignee.state}</small></div>
              <div><dt>Place of supply</dt><dd>{form.placeOfSupply}</dd><small>{taxType === 'IGST' ? 'IGST' : 'CGST + SGST'}</small></div>
              <div><dt>Invoice number</dt><dd>{form.customInvoice ? form.invoiceNumber || 'Custom number needed' : 'Automatic on save'}</dd><small>FY {fy}</small></div>
              <div><dt>Invoice total</dt><dd>{moneyText(totals.grandTotal)}</dd><small>{form.lineItems.length} item {form.lineItems.length === 1 ? 'line' : 'lines'}</small></div>
            </dl>
            <Disclosure title="Invoice options" detail="Purchase order, copy type, or custom number">
              <div className="gst-studio__fields">
                <Input id="gst-po" label="Purchase order number" value={form.poNumber} onChange={v => set('poNumber', v)} maxLength={120} />
                <Select id="gst-document-type" label="Document type" value={form.docType} onChange={v => set('docType', v)} options={['Tax Invoice', 'Bill of Supply', 'Delivery Challan']} />
                <Select id="gst-copy" label="Copy type" value={form.copyType} onChange={v => set('copyType', v)} options={['ORIGINAL FOR RECIPIENT', 'DUPLICATE FOR TRANSPORTER', 'TRIPLICATE FOR SUPPLIER']} />
                <Select id="gst-transaction" label="Transaction type" value={form.transactionType} onChange={v => set('transactionType', v)} options={['Regular', 'Bill to - Ship to', 'Bill from - Dispatch from', 'Combination of 2 & 3']} />
                <label className="gst-studio__toggle gst-studio__span"><input type="checkbox" checked={form.customInvoice} onChange={e => set('customInvoice', e.target.checked)} /><span><strong>Enter a custom invoice number</strong></span></label>
                {form.customInvoice && <Input id="gst-custom-number" label="Custom invoice number" value={form.invoiceNumber} onChange={v => set('invoiceNumber', v)} maxLength={80} required />}
              </div>
            </Disclosure>
            <Disclosure title="Dispatch and transport" detail="Vehicle number, mode and dispatch address">
              <div className="gst-studio__fields">
                <Select id="gst-mode" label="Transport mode" value={form.partB.mode} onChange={v => sub('partB', 'mode', v)} options={['Road', 'Rail', 'Air', 'Ship']} />
                <Select id="gst-vehicle-type" label="Vehicle type" value={form.partB.vehicleType} onChange={v => sub('partB', 'vehicleType', v)} options={['Regular', 'Over Dimensional Cargo']} />
                <Input id="gst-vehicle" label="Vehicle number" value={form.partB.vehicleNumber} onChange={v => sub('partB', 'vehicleNumber', v)} />
                <Input id="gst-transporter-date" label="Transport document date" type="date" value={form.partB.docNoDate} onChange={v => sub('partB', 'docNoDate', v)} />
                <Input id="gst-dispatch-line1" label="Dispatch address line 1" value={form.dispatchFrom.address1} onChange={v => sub('dispatchFrom', 'address1', v)} />
                <Input id="gst-dispatch-line2" label="Dispatch address line 2" value={form.dispatchFrom.address2} onChange={v => sub('dispatchFrom', 'address2', v)} />
                <Input id="gst-dispatch-place" label="Dispatch place" value={form.dispatchFrom.place} onChange={v => sub('dispatchFrom', 'place', v)} />
                <Input id="gst-dispatch-pin" label="PIN code" value={form.dispatchFrom.pincode} onChange={v => sub('dispatchFrom', 'pincode', v)} inputMode="numeric" />
                <Textarea id="gst-notes" label="Internal notes" value={form.notes} onChange={v => set('notes', v)} maxLength={3000} className="gst-studio__span" />
              </div>
            </Disclosure>
            <p className="gst-studio__review-note"><Truck size={16} aria-hidden="true" /> Transport details are recorded here; the form does not create an e-way bill.</p>
          </>}
        </section>

        <div className="gst-studio__actions">
          {step > 0 ? <button type="button" className="staff-secondary" onClick={() => go(step - 1)}><ArrowLeft size={16} aria-hidden="true" /> Back</button>
            : <span className="gst-studio__action-note">Domestic invoices only</span>}
          <button type="submit" className="staff-primary">
            {step === 2 ? <><Eye size={18} aria-hidden="true" /> Preview A4</> : <>Continue to {step === 0 ? 'items' : 'review'} <ArrowRight size={16} aria-hidden="true" /></>}
          </button>
        </div>
      </form>
      <LiveTotals totals={totals} taxRate={form.taxRate} taxType={taxType} lines={form.lineItems.length} />
    </div>
  </div>;
}
