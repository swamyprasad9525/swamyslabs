import { ArrowDownRight, ArrowRight, ArrowUpRight, Layers3, Ruler, PackageCheck, FileCheck2, MapPin } from 'lucide-react';
import { Link } from 'react-router-dom';
import SEO from '../components/SEO';
import SchemaMarkup from '../components/SchemaMarkup';
import StoneCard from '../components/stones/StoneCard';
import { Container } from '../components/ui/DesignPrimitives';
import { featuredBuyerMaterials, buyerQuotePath } from '../lib/buyerCatalog';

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
  return (
    <main className="bg-[#f5f5ee] text-[#172c22]">
      <SEO title="Natural Stone for Trade & Projects | Swamy Slabs" description="Indian limestone, stone processing and project supply from Betamcherla. Explore selected stone ranges and request a trade quote with your specifications." canonicalPath="/" />
      <SchemaMarkup />
      <section className="isolate overflow-hidden bg-[#11251d] pb-12 pt-28 text-white sm:pb-16 sm:pt-36 xl:pt-40">
        <Container size="wide" className="grid items-end gap-12 lg:grid-cols-[1.03fr_.97fr] lg:gap-10">
          <div className="max-w-3xl py-2 lg:pb-10">
            <p className="type-eyebrow inline-flex items-center gap-2 text-[#dbb991]"><span className="size-2 rounded-full bg-[#dbb991]" /> Stone processing & trade supply</p>
            <h1 className="mt-6 text-balance font-serif text-[clamp(2.85rem,6.1vw,7rem)] leading-[.95] tracking-[-.048em]">Indian stone for trade and projects.</h1>
            <p className="mt-6 max-w-xl text-base leading-7 text-[#d3dfd5] sm:text-lg">Explore selected limestone, paving and slabs. Send your specification for a quote based on the material, finish, quantity and destination you need.</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link to={buyerQuotePath()} className="buyer-action buyer-action-light">Request a trade quote <ArrowUpRight size={17} aria-hidden="true" /></Link>
              <Link to="/stones" className="buyer-action buyer-action-outline">Explore materials <ArrowRight size={17} aria-hidden="true" /></Link>
            </div>
          </div>
          <div className="relative isolate flex aspect-[4/3] min-h-[235px] flex-col justify-between overflow-hidden border border-[#adc7a5]/35 bg-[#243e32] p-5 sm:p-7 lg:aspect-[1.13]">
            <div className="pointer-events-none absolute inset-0 opacity-50 [background-image:linear-gradient(#bdc7a42d_1px,transparent_1px),linear-gradient(90deg,#bdc7a42d_1px,transparent_1px)] [background-size:30px_30px]" aria-hidden="true" />
            <div className="pointer-events-none absolute left-[26%] top-[11%] aspect-square w-[51%] -rotate-[27deg] skew-x-[24deg] border border-[#e2c49b]/70 bg-[#bd9466]/65" aria-hidden="true" />
            <div className="pointer-events-none absolute left-[30%] top-[27%] aspect-square w-[51%] -rotate-[27deg] skew-x-[24deg] border border-[#e2c49b]/45 bg-[#8b9f7b]/30" aria-hidden="true" />
            <div className="pointer-events-none absolute left-[35%] top-[42%] aspect-square w-[51%] -rotate-[27deg] skew-x-[24deg] border border-[#e2c49b]/35 bg-[#1d362b]/65" aria-hidden="true" />
            <p className="relative flex items-center justify-between text-[.65rem] uppercase tracking-[.19em] text-[#f2d6b3]"><span>Stone / Form / Finish</span><ArrowDownRight size={19} aria-hidden="true" /></p>
            <p className="relative w-fit bg-[#11251d] px-3 py-2 text-xs text-[#dfebdf]"><MapPin size={14} className="mr-1.5 inline" aria-hidden="true" /> Betamcherla, Andhra Pradesh</p>
          </div>
        </Container>
      </section>

      <section className="border-b border-[#d9dfd4] bg-[#e7eee3]" aria-label="For trade buyers">
        <Container size="wide" className="grid grid-cols-2 gap-4 py-5 text-xs font-semibold text-[#294938] md:grid-cols-4 md:text-sm">
          {['Importers & distributors', 'Fabricators', 'Architects & specifiers', 'Landscape contractors'].map(label => <span key={label} className="border-l border-[#97ad98] pl-3">{label}</span>)}
        </Container>
      </section>

      <section id="materials" aria-labelledby="materials-title" className="py-16 sm:py-24">
        <Container size="wide">
          <div className="mb-9 flex flex-wrap items-end justify-between gap-4">
            <div><p className="type-eyebrow text-[#426854]">Selected materials</p><h2 id="materials-title" className="type-display-md mt-3">Start with the stone.</h2><p className="mt-3 max-w-xl text-stone-600">Availability, size and finish are confirmed with your quote.</p></div>
            <Link to="/stones" className="buyer-action buyer-action-dark">Browse the full catalog <ArrowRight size={16} aria-hidden="true" /></Link>
          </div>
          <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">{featuredBuyerMaterials.map(stone => <StoneCard key={stone.slug} stone={stone} headingLevel={3} />)}</div>
        </Container>
      </section>

      <section id="capabilities" aria-labelledby="capabilities-title" className="scroll-mt-24 border-y border-[#d9dfd4] bg-[#e7eee3] py-16 sm:py-24">
        <Container size="wide">
          <p className="type-eyebrow text-[#426854]">Processing capabilities</p>
          <h2 id="capabilities-title" className="type-display-md mt-3 max-w-3xl">Prepared to your specification.</h2>
          <div className="mt-9 grid gap-7 md:grid-cols-3">
            {capabilities.map(([Icon, title, body]) => <article key={title} className="border-t border-[#9bb39e] pt-6"><Icon size={25} className="text-[#426854]" aria-hidden="true" /><h3 className="mt-5 font-serif text-2xl">{title}</h3><p className="mt-2 max-w-sm text-sm leading-7 text-stone-700">{body}</p></article>)}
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
    </main>
  );
}
