import { ArrowRight, ArrowUpRight, Layers3, Ruler, PackageCheck, FileCheck2 } from 'lucide-react';
import { Link } from 'react-router-dom';
import SEO from '../components/SEO';
import SchemaMarkup from '../components/SchemaMarkup';
import { useBuyerCatalog } from '../context/BuyerCatalogContext';
import TradeHero from '../components/home/TradeHero';
import StoneCard from '../components/stones/StoneCard';
import { Container } from '../components/ui/DesignPrimitives';
import { buyerQuotePath } from '../lib/buyerCatalog';

const capabilities = [
  [Ruler, 'Cut & shape', 'Discuss slab, paving, cobble and coping formats against your measurements.'],
  [Layers3, 'Finish & calibrate', 'Ask about honing, polishing, tumbling, brushing or calibrated thickness for your material.'],
  [PackageCheck, 'Prepare for dispatch', 'Confirm the assortment, packing and destination details before agreeing to an order.'],
];
const buyerSteps = [
  ['Send the brief', 'Start with your stone, finish, approximate quantity and destination.'],
  ['Check the material', 'Confirm dimensions, finish, availability and whether sample or lot photos can be supplied.'],
  ['Review the quote', 'Review the scope, packing and lead time before approving the order.'],
];

export default function HomePage() {
  const { items, pending } = useBuyerCatalog();
  const featuredBuyerMaterials = items.filter((stone) => stone.featured);
  return (
    <main className="bg-[#f5f5ee] text-[#172c22]">
      <SEO title="Natural Stone for Trade & Projects | Swamy Slabs" description="Indian limestone, stone processing and project supply from Betamcherla. Explore selected stone ranges and request a trade quote with your specifications." canonicalPath="/" />
      <SchemaMarkup />
      <TradeHero />

      <section className="border-b border-[#d6ddce] bg-[#e8eee3]" aria-label="For trade buyers">
        <Container size="wide" className="flex flex-wrap items-center gap-x-5 gap-y-3 py-4 lg:gap-x-8">
          <p className="type-eyebrow text-[#365140]">For trade buyers</p>
          <ul className="flex flex-wrap gap-x-5 gap-y-2 text-xs font-semibold text-[#294938] sm:gap-x-7 sm:text-sm">
            {['Importers & distributors', 'Fabricators', 'Architects & specifiers', 'Landscape contractors'].map(label => <li key={label} className="border-l border-[#9ab09c] pl-3">{label}</li>)}
          </ul>
        </Container>
      </section>

      <section id="materials" aria-labelledby="materials-title" className="py-16 sm:py-24">
        <Container size="wide">
          <div className="mb-9 flex flex-wrap items-end justify-between gap-4">
            <div><p className="type-eyebrow text-[#426854]">Selected materials</p><h2 id="materials-title" className="type-display-md mt-3">Find stone for your project.</h2><p className="mt-3 max-w-xl text-stone-600">Browse featured materials or explore the full catalog by stone, finish or application.</p></div>
            <Link to="/stones" className="buyer-action buyer-action-dark">Browse the full catalog <ArrowRight size={16} aria-hidden="true" /></Link>
          </div>
          <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">{pending && <p role="status">Loading materials…</p>}{featuredBuyerMaterials.map(stone => <StoneCard key={stone.slug} stone={stone} headingLevel={3} />)}</div>
        </Container>
      </section>

      <section id="capabilities" aria-labelledby="capabilities-title" className="scroll-mt-24 border-y border-[#d9dfd4] bg-[#e7eee3] py-16 sm:py-24">
        <Container size="wide">
          <p className="type-eyebrow text-[#426854]">Processing capabilities</p>
          <h2 id="capabilities-title" className="type-display-md mt-3 max-w-3xl">Prepared to your specification.</h2>
          <div className="mt-9 grid gap-7 md:grid-cols-3">
            {capabilities.map(([Icon, title, body]) => <article key={title} className="rounded-2xl border border-[#c8d4c5] bg-[#f6f8f2] p-5 sm:p-7"><Icon size={25} className="text-[#426854]" aria-hidden="true" /><h3 className="mt-5 font-serif text-2xl">{title}</h3><p className="mt-2 max-w-sm text-sm leading-7 text-stone-700">{body}</p></article>)}
          </div>
        </Container>
      </section>

      <section id="applications" aria-labelledby="order-title" className="scroll-mt-24 py-16 sm:py-24">
        <Container size="wide" className="grid gap-10 lg:grid-cols-[.85fr_1.15fr]">
          <div>
            <FileCheck2 className="text-[#426854]" size={25} aria-hidden="true" /><p className="type-eyebrow mt-4 text-[#426854]">For trade and export inquiries</p>
            <h2 id="order-title" className="type-display-md mt-3 max-w-lg">From specification to quote.</h2>
            <p className="mt-4 max-w-lg leading-7 text-stone-600">Ordering for the first time? Our buyer guide explains what to send and what to confirm before placing an order.</p>
            <Link to="/buyer-guide" className="buyer-action buyer-action-dark mt-6">Read the buyer guide <ArrowUpRight size={16} aria-hidden="true" /></Link>
          </div>
          <ol className="border-t border-[#b7c5b6]">{buyerSteps.map(([title, body], i) => <li key={title} className="grid grid-cols-[3rem_1fr] gap-4 border-b border-[#b7c5b6] py-5"><span className="pt-1 font-mono text-sm text-[#426854]">0{i + 1}</span><div><h3 className="font-serif text-2xl">{title}</h3><p className="mt-1 text-sm leading-7 text-stone-600">{body}</p></div></li>)}</ol>
        </Container>
      </section>

      <section aria-labelledby="quote-next-title" className="border-t border-[#d8dfd4] pb-12 pt-10 sm:pb-16">
        <Container size="wide">
          <div className="trade-quote-band grid items-center gap-5 rounded-2xl px-5 py-8 text-white sm:px-9 lg:grid-cols-[minmax(0,1fr)_auto] lg:px-12 lg:py-10">
            <div>
              <p className="type-eyebrow text-[#e4bf94]">Start with your measurements</p>
              <h2 id="quote-next-title" className="mt-3 font-serif text-3xl tracking-tight sm:text-4xl">Have a project in mind?</h2>
              <p className="mt-3 max-w-xl text-sm leading-6 text-[#d9e4d9]">Send your brief for a quote, or use the project planner to estimate the area you need.</p>
            </div>
            <div className="flex flex-wrap gap-3">
              <Link to={buyerQuotePath()} className="buyer-action buyer-action-light">Request a quote <ArrowUpRight size={16} aria-hidden="true" /></Link>
              <Link to="/project-planner" className="buyer-action buyer-action-outline">Use the planner <ArrowRight size={16} aria-hidden="true" /></Link>
            </div>
          </div>
        </Container>
      </section>
    </main>
  );
}
