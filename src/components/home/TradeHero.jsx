import { catalogImageProps } from '../../lib/responsiveImages';
import { useState } from 'react';
import { ArrowRight, ArrowUpRight, MapPin, ScanLine } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useBuyerCatalog } from '../../context/BuyerCatalogContext';
import { buyerQuotePath, getBuyerMaterial as staticMaterial } from '../../lib/buyerCatalog';
import { Container } from '../ui/DesignPrimitives';

const examples = [
  { slug: 'napa-slabs-machine-cut', label: 'Slabs', title: 'Napa limestone', detail: 'Machine-cut slab format', position: '50% 43%' },
  { slug: 'tandur-yellow-limestone-cobble-heavy', label: 'Paving', title: 'Tandur Yellow', detail: 'Paving and cobble formats', position: '50% 59%' },
  { slug: 'kadappa-black-limestone-french-opus', label: 'Mixed patterns', title: 'Kadapa Black', detail: 'French Opus pattern', position: '50% 55%' },
];

export default function TradeHero() {
  const [selected, setSelected] = useState(examples[0].slug);
  const { getListing, pending } = useBuyerCatalog();
  const [broken, setBroken] = useState(null);
  const available = examples.filter((example) => getListing(example.slug));
  const example = available.find((entry) => entry.slug === selected) || available[0];
  const material = example ? getListing(example.slug) : null;
  const headline = material?.name === staticMaterial(example?.slug)?.name ? example?.title : material?.name;
  const detail = headline === example?.title ? example?.detail : material?.materialFamily;
  const image = material?.images[0];
  const showImage = image && image !== broken;

  return (
    <section className="trade-hero isolate overflow-hidden border-b border-[#dacdbb] pt-[calc(72px+1.9rem)] sm:pt-[calc(72px+3rem)] lg:pt-[calc(80px+3.7rem)]" aria-labelledby="trade-headline">
      <Container size="wide" className="grid items-center gap-8 pb-8 sm:gap-10 lg:grid-cols-[.94fr_1.06fr] lg:gap-14 lg:pb-14 xl:gap-20">
        <div className="lg:py-3">
          <p className="type-eyebrow flex items-center gap-3 text-[#75482e]"><span className="h-px w-8 bg-[#a96849]" aria-hidden="true" /> Indian natural stone · Trade supply</p>
          <h1 id="trade-headline" className="mt-5 font-serif text-[clamp(2.6rem,6vw,6.55rem)] font-semibold leading-[.99] tracking-[-.062em] text-[#202e28] sm:mt-6">
            Natural stone.<br /><span className="text-[#4b5d4d]">Cut to your brief.</span>
          </h1>
          <p className="mt-5 max-w-xl text-base leading-7 text-[#46524a] sm:mt-6 sm:text-lg sm:leading-8">Swamy Slabs supplies Indian limestone, sandstone, paving and slabs. Tell us the finish, quantity and destination you need for a trade quote.</p>
          <div className="mt-6 flex flex-wrap gap-2.5 sm:mt-8">
            <Link to={buyerQuotePath()} className="buyer-action buyer-action-dark">Request a trade quote <ArrowUpRight size={17} aria-hidden="true" /></Link>
            <Link to="/stones" className="buyer-action trade-action-secondary">Browse materials <ArrowRight size={17} aria-hidden="true" /></Link>
          </div>
          <p className="mt-6 flex items-center gap-2 text-xs font-semibold text-[#536252] sm:mt-8 sm:text-sm"><MapPin size={15} aria-hidden="true" /> Bethamcherla (Betamcherla), Andhra Pradesh, India</p>
        </div>
        <figure className="min-w-0 overflow-hidden rounded-[1.15rem] border border-[#cbbda9] bg-[#f9f5ee] shadow-[0_20px_55px_-26px_#6e574c80]">
          <div className="relative isolate aspect-[1.5] overflow-hidden bg-[#344238] sm:aspect-[1.62]">
            {showImage ? <img key={image} src={image} {...catalogImageProps(image, "(max-width: 639px) 94vw, (max-width: 1023px) 90vw, 50vw")} fetchpriority={selected === examples[0].slug ? 'high' : 'auto'} decoding="async" onError={() => setBroken(image)} alt={`${material.name} ${material.referenceMedia ? 'reference photograph' : 'product photograph'}`} className="absolute inset-0 size-full object-cover" style={{objectPosition: example.position}} />
              : <div className="absolute inset-0 trade-stone-fallback" aria-hidden="true" />}
            <span className="absolute left-3 top-3 inline-flex items-center gap-2 rounded-full bg-[#14251e]/95 px-3 py-2 text-[.72rem] font-semibold text-white sm:left-5 sm:top-5">
              <ScanLine size={14} aria-hidden="true" /> {showImage ? (material.referenceMedia ? 'Reference image' : 'Product photo') : (pending ? 'Loading materials…' : 'Browse the stone collection')}
            </span>
          </div>
          <figcaption className="grid gap-4 p-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center sm:px-5 sm:py-4">
            <div className="min-w-0" aria-live="polite">
              <Link to={example ? `/stones/${example.slug}` : '/stones'} className="inline-flex min-h-8 items-center gap-2 font-serif text-xl font-semibold leading-tight text-[#203b2e] hover:underline sm:text-2xl">{headline || 'Explore materials'}<ArrowUpRight size={15} aria-hidden="true" /></Link>
              <p className="mt-1 text-xs text-[#536252]">{detail}{showImage && material.referenceMedia ? ' · Not current stock' : ''}</p>
            </div>
            <div role="group" aria-label="Choose an example material" className="flex max-w-full flex-wrap gap-1.5">
              {available.map((entry) => <button type="button" key={entry.slug} aria-pressed={entry.slug === example.slug} onClick={() => {setSelected(entry.slug); setBroken(null);}} className="trade-material-switch">{entry.label}</button>)}
            </div>
          </figcaption>
        </figure>
      </Container>
    </section>
  );
}
