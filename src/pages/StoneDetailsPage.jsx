import { Helmet } from 'react-helmet-async';
import { Link, Navigate, useParams } from 'react-router-dom';
import { ArrowRight, ArrowUpRight, ChevronRight, Images, Ruler, Layers3 } from 'lucide-react';
import { useCart } from '../context/CartContext';
import SEO, { SITE_URL, toAbsoluteSiteUrl } from '../components/SEO';
import { Container } from '../components/ui/DesignPrimitives';
import { getRelatedStones } from '../lib/catalog';
import MaterialArtwork from '../components/stones/MaterialArtwork';
import MaterialMediaViewer from '../components/stones/MaterialMediaViewer';
import StoneCard from '../components/stones/StoneCard';
import { buyerQuotePath } from '../lib/buyerCatalog';
import { useBuyerCatalog } from '../context/BuyerCatalogContext';

export default function StoneDetailsPage() {
  const { slug } = useParams();
  const { items: buyerMaterials, findMaterial: getBuyerMaterial, pending } = useBuyerCatalog();
  const stone = getBuyerMaterial(slug);
  const { addToCart, setIsCartOpen, cartItems } = useCart();

  if (pending) return <main className="px-6 py-20" role="status">Loading material…</main>;
  if (!stone) return (
    <main className="bg-[#f5f5ee] py-20 text-[#192d24]">
      <SEO title="Material not listed" description="Explore the current Swamy Slabs material selection or ask us about a specific stone." noIndex />
      <Container size="narrow"><h1 className="type-display-md">This material isn’t listed in the current selection.</h1><p className="mt-5 leading-7 text-stone-600">We may still be able to discuss it. Check the selected range or name the material in your inquiry.</p><div className="mt-6 flex flex-wrap gap-3"><Link to="/stones" className="buyer-action buyer-action-dark">Browse materials</Link><Link to={buyerQuotePath()} className="buyer-action buyer-action-dark">Ask about a material</Link></div></Container>
    </main>
  );
  if (slug !== stone.slug) return <Navigate to={`/stones/${stone.slug}`} replace />;
  const canonicalPath = `/stones/${stone.slug}`;
  const quotePath = buyerQuotePath(stone.slug);
  const samplePath = `${quotePath}&topic=stock-photos`;
  const selected = cartItems.some(item => getBuyerMaterial(item.slug)?.slug === stone.slug);
  const addSelection = () => selected ? setIsCartOpen(true) : addToCart({ id: stone.id, slug: stone.slug, name: stone.name, materialFamily: stone.materialFamily, image: stone.images?.[0], quantity: 1 });
  const related = getRelatedStones(stone, 3, buyerMaterials);
  const media = stone.images.map(src => ({ src, alt: `${stone.name} ${stone.referenceMedia ? 'reference photo' : 'sample'}` }));
  const structuredData = {
    '@context': 'https://schema.org', '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Home', item: SITE_URL },
      { '@type': 'ListItem', position: 2, name: 'Materials', item: toAbsoluteSiteUrl('/stones') },
      { '@type': 'ListItem', position: 3, name: stone.name, item: toAbsoluteSiteUrl(canonicalPath) },
    ],
  };
  const productSchema = {
    '@context': 'https://schema.org', '@type': 'Product',
    '@id': toAbsoluteSiteUrl(canonicalPath) + '#product',
    url: toAbsoluteSiteUrl(canonicalPath), name: stone.name,
    description: stone.shortDescription, category: stone.materialFamily,
    brand: { '@type': 'Brand', name: 'Swamy Slabs' },
    ...(!stone.referenceMedia && stone.images.length ? { image: stone.images.map(toAbsoluteSiteUrl) } : {}),
  };
  return (
    <main className="bg-[#f5f5ee] text-[#192d24]">
      <SEO title={`${stone.name} Supplier`} description={stone.shortDescription} canonicalPath={canonicalPath} ogImage={stone.images[0]} />
      <Helmet><script type="application/ld+json">{JSON.stringify([structuredData, productSchema]).replace(/</g, '\\u003c')}</script></Helmet>
      <Container size="wide" className="pt-8">
        <nav aria-label="Breadcrumb"><ol className="flex flex-wrap items-center gap-2 text-sm"><li><Link to="/" className="underline underline-offset-4">Home</Link></li><li aria-hidden="true"><ChevronRight size={14} /></li><li><Link to="/stones" className="underline underline-offset-4">Materials</Link></li><li aria-hidden="true"><ChevronRight size={14} /></li><li aria-current="page">{stone.name}</li></ol></nav>
        <div className="grid gap-8 py-10 lg:grid-cols-2 lg:items-start lg:gap-14 lg:py-16">
          {stone.images.length ? <figure><MaterialMediaViewer key={stone.slug} images={media} materialName={stone.name} />{stone.referenceMedia && <figcaption className="mt-3 text-sm text-stone-700">Reference image only. This is not a photo of current Swamy Slabs stock.</figcaption>}</figure> : <MaterialArtwork material={stone} className="aspect-[4/3] min-h-[260px]" />}
          <section>
            <p className="type-eyebrow text-[#426854]">Material / {stone.materialFamily}</p>
            <h1 className="type-display-md mt-3 text-balance">{stone.name}</h1>
            <p className="mt-4 max-w-2xl text-lg leading-8 text-stone-600">{stone.shortDescription}</p>
            <p className="mt-5 border-y border-[#ccd8cc] py-4 text-sm leading-7 text-stone-700">Discuss current lot photos, available finishes, dimensions and lead time before ordering. Natural stone varies in colour and surface texture.</p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Link to={quotePath} className="buyer-action buyer-action-dark">Request a quote for this stone <ArrowUpRight size={17} aria-hidden="true" /></Link>
              {(!stone.images.length || stone.referenceMedia) && <Link to={samplePath} className="buyer-action border-[#839f8d] text-[#214737] hover:bg-[#e7eee3]"><Images size={17} aria-hidden="true" /> Ask for actual stock photos</Link>}
            </div>
            <div className="mt-5 flex flex-wrap items-center gap-x-6 gap-y-2 text-sm font-semibold text-[#214737]">
              <Link to={`/project-planner?stone=${encodeURIComponent(stone.slug)}`} className="py-2 underline underline-offset-4">Open project planner</Link>
              <button type="button" onClick={addSelection} className="inline-flex items-center gap-2 py-2 underline underline-offset-4"><Layers3 size={16} aria-hidden="true" />{selected ? "Review project selection" : "Add to project selection"}</button>
            </div>
          </section>
        </div>
      </Container>
      <section aria-labelledby="formats-heading" className="border-y border-[#d9dfd4] bg-[#e7eee3] py-14 sm:py-20">
        <Container size="wide" className="grid gap-8 lg:grid-cols-[.83fr_1.17fr]">
          {stone.historical.length > 0 ? <><div><Ruler className="text-[#426854]" aria-hidden="true" /><h2 id="formats-heading" className="type-display-md mt-4">Formats to ask about</h2><p className="mt-4 max-w-md leading-7 text-stone-700">These are examples of previously documented work. They don’t confirm current stock, sizing tolerances, or suitability for your project.</p></div>
          <dl className="border-t border-[#aabcac]">{stone.historical.map(([label, value]) => <div className="grid gap-2 border-b border-[#aabcac] py-5 sm:grid-cols-2" key={label}><dt className="font-semibold">{label}</dt><dd className="text-sm leading-6 text-stone-700">{value}</dd></div>)}</dl></> : <>
          <div><Ruler className="text-[#426854]" aria-hidden="true" /><h2 id="formats-heading" className="type-display-md mt-4">Plan your specification</h2><p className="mt-4 leading-7 text-stone-700">Tell us your sizes, quantity and intended use. We’ll confirm options and availability before you order.</p></div>
          <dl className="border-t border-[#aabcac]">
            <div className="grid gap-2 border-b border-[#aabcac] py-5 sm:grid-cols-2"><dt className="font-semibold">Finishes to discuss</dt><dd>{stone.finishes.join(', ') || 'Ask about finishes'}</dd></div>
            <div className="grid gap-2 border-b border-[#aabcac] py-5 sm:grid-cols-2"><dt className="font-semibold">Applications to discuss</dt><dd>{stone.applications.join(', ') || 'Send your project details'}</dd></div>
            {stone.familySlug && buyerMaterials.some(item => item.slug === stone.familySlug) && <div className="border-b border-[#aabcac] py-5"><Link className="font-semibold underline underline-offset-4" to={`/stones/${stone.familySlug}`}>See related material formats</Link></div>}
          </dl></>}
        </Container>
      </section>
      <section aria-labelledby="more-materials-heading" className="py-14 sm:py-20">
        <Container size="wide">
          <h2 id="more-materials-heading" className="type-display-md">Compare other materials</h2>
          <div className="mt-7 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{related.map(material => <StoneCard key={material.slug} stone={material} headingLevel={3} />)}</div>
          <Link to="/buyer-guide" className="buyer-action buyer-action-dark mt-8">Read the buyer guide <ArrowRight size={16} aria-hidden="true" /></Link>
        </Container>
      </section>
    </main>
  );
}
