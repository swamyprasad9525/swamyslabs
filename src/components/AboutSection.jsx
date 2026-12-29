import { MapPin, ArrowUpRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Container } from './ui/DesignPrimitives';
import { buyerQuotePath } from '../lib/buyerCatalog';

export default function AboutSection() {
  return (
    <main className="bg-[#f5f5ee] text-[#192d24]">
      <section className="bg-[#173027] py-16 text-white sm:py-24">
        <Container size="wide"><p className="type-eyebrow text-[#e8c59d]">About Swamy Slabs</p><h1 className="type-display-lg mt-4 max-w-4xl text-balance">Swamy Slabs: stone processing in Bethamcherla.</h1><p className="mt-5 max-w-2xl text-lg leading-8 text-[#d3dfd5]">We work with natural stone for trade and project requirements, with capabilities in sizing, surface finishing and calibration.</p></Container>
      </section>
      <section className="py-14 sm:py-20">
        <Container size="wide" className="grid gap-9 lg:grid-cols-2">
          <div><p className="type-eyebrow text-[#426854]">How we work</p><h2 className="type-display-md mt-4">Start with the material and its use.</h2><p className="mt-4 max-w-xl leading-7 text-stone-700">Tell us what you need the stone to do, where it is going and which finish you’re considering. We’ll confirm what’s available and which details need to be settled for your quote.</p><Link to={buyerQuotePath()} className="buyer-action buyer-action-dark mt-6">Talk to us about your project <ArrowUpRight size={17} aria-hidden="true" /></Link></div>
          <div className="border border-[#cbd8cc] bg-[#e7eee3] p-7 sm:p-10"><MapPin aria-hidden="true" /><h2 className="mt-5 font-serif text-3xl">Based in Andhra Pradesh</h2><p className="mt-3 leading-7 text-stone-700">Bethamcherla (Betamcherla), India. For trade or export inquiries, include your country or port so we can discuss packing and delivery terms for your order.</p><Link className="mt-5 inline-block font-semibold underline underline-offset-4" to="/buyer-guide">Read the buyer guide</Link><br /><Link className="mt-3 inline-block font-semibold underline underline-offset-4" to="/bethamcherla-stones">Explore Bethamcherla stone supply</Link></div>
        </Container>
      </section>
    </main>
  );
}
