import { useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowRight, ArrowUpRight, CircleCheck, Mail, MapPin, MessageCircle } from 'lucide-react';
import SEO from '../components/SEO';
import { apiRequest, createSubmissionId } from '../lib/api';
import { useBuyerCatalog } from '../context/BuyerCatalogContext';

const fieldClass = 'mt-2 block min-h-12 w-full border border-stone-300 bg-white px-3 py-2.5 text-base text-stone-950 placeholder:text-stone-500 focus:border-[var(--color-brand)] focus:outline-none focus:ring-2 focus:ring-[var(--color-brand)]/40';
const units = ['m²', 'ft²', 'pieces', 'linear metres', 'tonnes', 'containers'];
const queryAliases = {
  'tandur-yellow': 'tandur-yellow-limestone',
  napa: 'napa-limestone-slabs',
  'napa-stone': 'napa-limestone-slabs',
  'napa-slabs': 'napa-limestone-slabs',
  'tandur-grey': 'tandur-grey-limestone',
  'kadapa-black': 'kadapa-black-limestone',
  'kadappa-black': 'kadapa-black-limestone',
  'kadappa-black-limestone': 'kadapa-black-limestone',
};

function resolveMaterial(raw, getBuyerMaterial, quoteFamilies) {
  const trimmed = typeof raw === 'string' ? raw.trim().slice(0, 180) : '';
  if (!trimmed) return '';
  const normalized = trimmed.toLowerCase();
  const buyerMaterial = getBuyerMaterial(Object.hasOwn(queryAliases, normalized) ? queryAliases[normalized] : normalized);
  if (buyerMaterial) return buyerMaterial.name;
  return quoteFamilies.find(name => name.toLowerCase() === normalized) || '';
}

function Field({ caption, name, optional, type = 'text', className = '', ...inputProps }) {
  return (
    <label className={`block min-w-0 text-sm font-semibold text-stone-900 ${className}`} htmlFor={name}>
      {caption}{optional && <span className="ml-1 font-normal text-stone-600">(optional)</span>}
      <input type={type} id={name} name={name} required={!optional} className={fieldClass} {...inputProps} />
    </label>
  );
}

function QuoteForm({ material, asksForStockPhotos, quoteFamilies }) {
  const [result, setResult] = useState({ status: 'idle', message: '' });
  const submission = useRef('');
  const pending = useRef(false);
  const confirmation = useRef(null);
  const failure = useRef(null);

  async function submit(event) {
    event.preventDefault();
    if (pending.current) return;
    pending.current = true;
    const form = event.currentTarget;
    if (!submission.current) submission.current = createSubmissionId();
    const data = new FormData(form);
    const payload = Object.fromEntries(data.entries());
    setResult({ status: 'submitting', message: '' });

    try {
      const response = await apiRequest('/api/leads', {
        method: 'POST',
        body: JSON.stringify({ ...payload, submissionId: submission.current, source: 'STONE_ENQUIRY', requestType: 'TRADE_QUOTE' }),
      });
      if (typeof response.reference !== 'string' || !response.reference.trim()) {
        throw new Error('We could not verify that your request was saved. Please retry or contact us directly.');
      }
      setResult({ status: 'saved', message: response.reference });
      try {
        window.gtag?.('event', 'generate_lead', {
          form_type: 'trade_quote',
          page_location: `${window.location.origin}/contact`,
          page_referrer: '',
        });
      } catch {
        // Tracking must never change the result of a saved request.
      }
      window.requestAnimationFrame(() => confirmation.current?.focus());
    } catch (error) {
      setResult({
        status: 'error',
        message: error instanceof TypeError ? 'We could not reach the enquiry service. Please retry or contact us directly.'
          : (error instanceof Error ? error.message : 'Your request could not be confirmed. Please try again.'),
      });
      window.requestAnimationFrame(() => failure.current?.focus());
    } finally {
      pending.current = false;
    }
  }

  if (result.status === 'saved') {
    return (
      <section ref={confirmation} tabIndex={-1} aria-labelledby="quote-confirmed" className="border border-stone-200 bg-white p-6 outline-none sm:p-10">
        <CircleCheck className="h-8 w-8 text-emerald-800" aria-hidden="true" />
        <h2 id="quote-confirmed" className="mt-4 font-serif text-3xl text-stone-950">Request received</h2>
        <p className="mt-3 text-sm leading-7 text-stone-700">Keep this reference for follow-up: <strong className="text-stone-950">{result.message}</strong>.</p>
        <p className="mt-2 text-sm leading-7 text-stone-700">This confirms receipt of your request. Pricing, availability and delivery are confirmed separately.</p>
        <button type="button" className="mt-6 border border-stone-400 px-4 text-sm font-semibold hover:bg-stone-100" onClick={() => {
          submission.current = '';
          setResult({ status: 'idle', message: '' });
        }}>Start another request</button>
      </section>
    );
  }

  const saving = result.status === 'submitting';
  return (
    <form aria-labelledby="trade-form-heading" onSubmit={submit} aria-busy={saving} className="border border-stone-200 bg-[var(--color-surface)] p-5 shadow-sm sm:p-9">
      <h2 id="trade-form-heading" className="font-serif text-3xl text-stone-950">Tell us what you need</h2>
      <p className="mt-3 text-sm leading-6 text-stone-700">An estimated quantity and destination are enough to start. Fields are required unless marked optional.</p>
      {result.status === 'error' && <p ref={failure} role="alert" tabIndex={-1} className="mt-5 border-l-2 border-red-700 bg-red-50 px-4 py-3 text-sm text-red-900">{result.message}</p>}
      <fieldset disabled={saving} className="mt-8 min-w-0 border-0">
        <legend className="border-b border-stone-200 pb-2 text-xs font-semibold uppercase tracking-[0.16em] text-stone-700">01 / Buyer details</legend>
        <div className="mt-4 grid gap-x-5 gap-y-4 sm:grid-cols-2">
          <Field caption="Your name" name="customerName" autoComplete="name" maxLength={120} />
          <Field caption="Company" name="company" autoComplete="organization" maxLength={160} />
          <Field caption="Work email" name="email" autoComplete="email" type="email" maxLength={254} />
          <Field caption="Phone" name="phoneNumber" autoComplete="tel" type="tel" maxLength={30} optional />
        </div>
      </fieldset>
      <fieldset disabled={saving} className="mt-8 min-w-0 border-0">
        <legend className="border-b border-stone-200 pb-2 text-xs font-semibold uppercase tracking-[0.16em] text-stone-700">02 / Stone specification</legend>
        <div className="mt-4 grid gap-x-5 gap-y-4 sm:grid-cols-2">
          <Field caption="Stone or material" name="productName" list="quote-materials" defaultValue={material} maxLength={150} placeholder="e.g. Tandur Yellow limestone" className="sm:col-span-2" />
          <datalist id="quote-materials">
            {quoteFamilies.map(name => <option value={name} key={name} />)}
          </datalist>
          <Field caption="Finish" name="selectedFinish" maxLength={120} placeholder="e.g. tumbled" optional />
          <Field caption="Thickness" name="thickness" maxLength={50} placeholder="e.g. 20 mm" optional />
          <Field caption="Format and dimensions" name="format" maxLength={160} placeholder="e.g. paving, 600 × 400 mm" optional className="sm:col-span-2" />
          <Field caption="Estimated quantity" name="quantity" type="number" inputMode="decimal" min="0.001" max="10000000" step="0.001" />
          <label htmlFor="quantityUnit" className="block min-w-0 text-sm font-semibold text-stone-900">
            Unit
            <select name="quantityUnit" id="quantityUnit" className={fieldClass} defaultValue="" required>
              <option value="" disabled>Select a unit</option>
              {units.map(unit => <option value={unit} key={unit}>{unit}</option>)}
            </select>
          </label>
        </div>
      </fieldset>
      <fieldset disabled={saving} className="mt-8 min-w-0 border-0">
        <legend className="border-b border-stone-200 pb-2 text-xs font-semibold uppercase tracking-[0.16em] text-stone-700">03 / Destination and timing</legend>
        <div className="mt-4 grid gap-x-5 gap-y-4 sm:grid-cols-2">
          <Field caption="Destination country" name="destinationCountry" maxLength={100} placeholder="e.g. United Kingdom" />
          <Field caption="Port or delivery city" name="destinationPort" maxLength={120} optional />
          <label htmlFor="message" className="block min-w-0 text-sm font-semibold text-stone-900 sm:col-span-2">
            Target date or other requirements <span className="ml-1 font-normal text-stone-600">(optional)</span>
            <textarea id="message" name="message" defaultValue={asksForStockPhotos ? "Please share current stock or lot photos for this material." : ""} rows={4} maxLength={3000} className={fieldClass} placeholder="Tell us if you need samples, a specific edge profile, packing details or a delivery window." />
          </label>
        </div>
      </fieldset>
      <div className="mt-7 flex flex-col gap-4 border-t border-stone-200 pt-6 sm:flex-row sm:items-center">
        <button type="submit" disabled={saving} className="inline-flex min-h-12 items-center justify-center gap-3 bg-[#232720] px-5 py-3 text-sm font-semibold text-white hover:bg-[#3e4b3d] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#3e4b3d] disabled:opacity-60">
          {saving ? 'Sending request…' : 'Send quotation request'}<ArrowRight size={16} aria-hidden="true" />
        </button>
        <p className="max-w-xs text-xs leading-5 text-stone-700">We use these details to respond to this enquiry. Don’t include payment or identity documents.</p>
      </div>
    </form>
  );
}

export default function ContactPage() {
  const [query] = useSearchParams();
  const { items, findMaterial, pending } = useBuyerCatalog();
  const quoteFamilies = [...new Set(items.map(({ name }) => name))];
  const rawMaterial = query.get('stone');
  const material = resolveMaterial(rawMaterial, findMaterial, quoteFamilies);
  const asksForStockPhotos = query.get('topic') === 'stock-photos';

  return (
    <>
      <SEO
        title="Request a Stone Quote | Swamy Slabs"
        description="Request a trade quotation for natural stone from Swamy Slabs in Bethamcherla. Share your required material, finish, dimensions, quantity and destination."
        canonicalPath="/contact"
      />
      <section className="bg-[#232720] text-[#faf8ef]">
        <div className="mx-auto grid max-w-7xl gap-8 px-5 py-14 sm:px-8 md:py-20 lg:grid-cols-[1.4fr_1fr] lg:items-end">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#dfc69e]">Trade enquiries / Natural stone</p>
            <h1 className="mt-4 max-w-2xl font-serif text-4xl leading-[1.12] sm:text-6xl">Request a stone quote</h1>
          </div>
          <p className="max-w-md text-base leading-7 text-[#e6e1d6]">For importers, stockists, architects and project teams. Share your specification and destination so we can discuss material, finishing and packing for your order.</p>
        </div>
      </section>
      <div className="mx-auto grid max-w-7xl gap-8 px-5 py-10 sm:px-8 md:py-14 lg:grid-cols-[1fr_0.42fr] lg:items-start">
        {rawMaterial && pending ? <p role="status">Loading material options…</p> : <QuoteForm key={`${material}:${asksForStockPhotos}`} material={material} asksForStockPhotos={asksForStockPhotos} quoteFamilies={quoteFamilies} />}
        <aside className="space-y-5" aria-label="Quotation help">
          <div className="border border-stone-200 bg-[var(--color-surface)] p-6">
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-stone-700">Quote desk</p>
            <h2 className="mt-2 font-serif text-2xl text-stone-950">Speak directly</h2>
            <a href="mailto:swamyslabsindustries@gmail.com" className="mt-3 flex min-w-0 items-center gap-2 break-all text-sm font-semibold text-stone-800 underline underline-offset-4"><Mail size={16} className="shrink-0" aria-hidden="true"/>swamyslabsindustries@gmail.com</a>
            <a href="https://wa.me/919381260584?text=Hello%20Swamy%20Slabs%2C%20I%20have%20a%20stone%20trade%20enquiry." className="flex items-center gap-2 text-sm font-semibold text-stone-800 underline underline-offset-4" rel="noreferrer" target="_blank"><MessageCircle size={16} aria-hidden="true"/>WhatsApp enquiries <ArrowUpRight size={13} aria-hidden="true"/></a>
            <p className="mt-3 flex items-start gap-2 border-t border-stone-200 pt-4 text-sm leading-6 text-stone-700"><MapPin size={16} className="mt-1 shrink-0" aria-hidden="true"/>Bethamcherla (Betamcherla), Andhra Pradesh, India</p>
          </div>
          <div className="border border-stone-200 bg-[var(--color-surface-muted)] p-6">
            <h2 className="font-serif text-2xl text-stone-950">Before placing an order</h2>
            <p className="mt-3 text-sm leading-6 text-stone-700">Ask for current lot photos or a sample. Natural stones vary in tone, texture and finish, and specifications are confirmed for each quotation.</p>
            <Link to="/stones" className="mt-3 inline-flex items-center gap-2 text-sm font-semibold text-stone-800 underline underline-offset-4">Explore the materials <ArrowRight size={14} aria-hidden="true" /></Link>
          </div>
        </aside>
      </div>
    </>
  );
}
