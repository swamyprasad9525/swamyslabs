import AboutSection from '../components/AboutSection';
import SEO from '../components/SEO';

export default function AboutPage() {
  return <>
    <SEO canonicalPath="/about" title="About Swamy Slabs Industries | Bethamcherla" description="Meet Swamy Slabs, a natural stone manufacturer and supplier in Bethamcherla, Andhra Pradesh. Learn about stone cutting, finishing and calibration." />
    <div className="min-h-screen bg-stone-50"><AboutSection /></div>
  </>;
}
