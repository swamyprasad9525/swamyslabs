import { Link } from 'react-router-dom';
import SEO from '../components/SEO';
import { Container } from '../components/ui/DesignPrimitives';
import { useBuyerCatalog } from '../context/BuyerCatalogContext';
import StoneCard from '../components/stones/StoneCard';

export default function BethamcherlaPage() {
  const { items } = useBuyerCatalog();
  const materials = items.filter(stone => /bethamcherla|betamcherla|napa/i.test(stone.name)).slice(0, 6);
  return <main className="bg-[#f5f5ee] text-[#192d24]">
    <SEO title="Bethamcherla Stones & Slab Supplier" canonicalPath="/bethamcherla-stones" description="Explore stone supply and processing in Bethamcherla (Betamcherla), Andhra Pradesh. Discuss limestone slabs, finishes, sizes and trade quotes with Swamy Slabs." />
    <section className="bg-[#173027] py-16 text-white sm:py-24">
      <Container size="wide">
        <h1 className="type-display-lg max-w-4xl text-balance">Bethamcherla stones and slab supply</h1>
        <p className="mt-5 max-w-2xl text-lg leading-8 text-[#d3dfd5]">Swamy Slabs is a stone manufacturer and supplier based in Bethamcherla (also spelled Betamcherla), Andhra Pradesh, India. We work with natural stone for trade and project requirements.</p>
      </Container>
    </section>
    <Container size="wide" className="py-14 sm:py-20">
      <h2 className="type-display-md">Stone processing and applications</h2>
      <p className="mt-4 max-w-3xl leading-7 text-stone-700">The local stone industry includes quarrying and processing stone for building and architectural projects. Discuss cutting, shaping, polishing, honing, tumbling and calibration with us. Confirm the stone origin, finish, intended use, dimensions and current availability before placing an order.</p>
      <h2 className="type-display-md mt-12">Explore materials from our catalog</h2>
      <p className="mt-4 max-w-3xl leading-7 text-stone-700">Browse relevant limestone and slab formats below. These are catalog listings, not a guarantee that every material is quarried in Bethamcherla or currently in stock.</p>
      <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{materials.map(stone => <StoneCard key={stone.slug} stone={stone} headingLevel={3} />)}</div>
      <Link to="/stones" className="buyer-action buyer-action-dark mt-6">Browse all materials</Link>
      <h2 className="type-display-md mt-12">Request a trade or project quote</h2>
      <p className="mt-4 max-w-3xl leading-7 text-stone-700">Send your preferred material, quantity, finish, size and destination. Ask for current sample or lot photos and confirm packing and delivery terms.</p>
      <div className="mt-5 flex flex-wrap gap-4"><Link to="/contact?intent=quote" className="buyer-action buyer-action-dark">Contact Swamy Slabs</Link><Link to="/about" className="buyer-action trade-action-secondary">About our company</Link><Link to="/buyer-guide" className="buyer-action trade-action-secondary">Buyer guide</Link></div>
    </Container>
  </main>;
}
