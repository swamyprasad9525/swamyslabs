import { ArrowRight, FileText, Camera, Package, Truck } from 'lucide-react';
import { Link } from 'react-router-dom';
import SEO from '../components/SEO';
import { Container } from '../components/ui/DesignPrimitives';
import { buyerQuotePath } from '../lib/buyerCatalog';

const steps = [
  [FileText, 'Send your requirements', 'Name the material or intended use. Include finish, length, width and thickness with units, quantity, destination and target date if known.'],
  [Camera, 'Check the lot before purchase', 'Ask about current lot photos or samples. Confirm the acceptable shade range, surface finish, edge profile and dimensional tolerances for the job.'],
  [Package, 'Agree on packing and shipment details', 'State destination country or port and discuss packing requirements and documentation. Check lead time, quote validity and agreed shipment responsibilities in writing.'],
  [Truck, 'Review the quote', 'Review product, quantity, units, finish, packing and delivery terms together. Availability, transport and order terms are confirmed for each inquiry.'],
];

const faqs = [
  ['Can I request samples or stock photos?', 'Yes, you can ask for both in the quote form. Availability, any fees and transport are confirmed individually.'],
  ['Do you have a standard minimum order or lead time?', 'Send the material, format, quantity and destination. The minimum and lead time depend on the specification and current availability.'],
  ['Can you discuss a calibrated or custom format?', 'Yes. Include dimensions, thickness and any edge or finish requirement you need checked. Confirm the final tolerance before ordering.'],
  ['What if I am still comparing stones?', 'Use the material pages to see earlier format examples or describe the application in your inquiry. A suitable material and current lot should be confirmed before purchase.'],
];

export default function BuyerGuidePage() {
  return (
    <main className="bg-[#f5f5ee] text-[#192d24]">
      <SEO title="Natural Stone Buyer Guide" description="What to include in a limestone or slab quote request: finish, dimensions, quantity, destination, samples, packing and lead time." canonicalPath="/buyer-guide" />
      <section className="bg-[#173027] py-14 text-white sm:py-20">
        <Container size="wide"><p className="type-eyebrow text-[#e8c59d]">Trade resources</p><h1 className="type-display-lg mt-4">Natural stone buyer guide</h1><p className="mt-5 max-w-2xl text-lg leading-8 text-[#d3dfd5]">A practical checklist for importers, fabricators and project buyers preparing an inquiry.</p></Container>
      </section>
      <section aria-label="Ordering checklist" className="py-14 sm:py-20">
        <Container size="wide" className="grid gap-6 md:grid-cols-2">{steps.map(([Icon, title, text], i) => <article key={title} className="border border-[#cbd8cc] bg-white p-6 sm:p-8"><div className="flex items-center justify-between text-[#426854]"><Icon size={23} aria-hidden="true" /><span className="font-mono text-xs">0{i + 1}</span></div><h2 className="mt-5 font-serif text-2xl">{title}</h2><p className="mt-3 text-sm leading-7 text-stone-700">{text}</p></article>)}</Container>
      </section>
      <section aria-labelledby="faq" className="border-y border-[#d9dfd4] bg-[#e7eee3] py-14 sm:py-20">
        <Container size="wide" className="grid gap-8 lg:grid-cols-[.7fr_1.3fr]"><div><h2 id="faq" className="type-display-md">Common questions</h2><Link to={buyerQuotePath()} className="buyer-action buyer-action-dark mt-5">Send a quote request <ArrowRight size={16} aria-hidden="true" /></Link></div><div className="border-t border-[#aabcac]">{faqs.map(([q, a]) => <details key={q} className="border-b border-[#aabcac] py-4"><summary className="cursor-pointer py-2 font-semibold">{q}</summary><p className="mt-2 text-sm leading-7 text-stone-700">{a}</p></details>)}</div></Container>
      </section>
    </main>
  );
}
