import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Menu, X, Layers3 } from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { useCart } from '../../context/CartContext';
import { cn } from '../../lib/utils';
import { ActionLink, Container } from '../ui/DesignPrimitives';

const navigation = [
  { label: 'Materials', to: '/stones' },
  { label: 'Project Planner', to: '/project-planner' },
  { label: 'Capabilities', to: '/#capabilities' },
  { label: 'Buyer Guide', to: '/buyer-guide' },
  { label: 'About', to: '/about' },
  { label: 'Contact', to: '/contact' },
];

export default function PublicHeader() {
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const location = useLocation();
  const reduceMotion = useReducedMotion();
  const { toggleCart, cartCount } = useCart();
  const active = (to) => to === '/stones' ? location.pathname === '/stones' || location.pathname.startsWith('/stones/')
    : to === '/#capabilities' ? location.pathname === '/' && location.hash === '#capabilities'
      : location.pathname === to;

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => setOpen(false), [location.pathname, location.hash]);

  useEffect(() => {
    if (!open) return undefined;
    const onKeyDown = (event) => event.key === 'Escape' && setOpen(false);
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open]);

  return (
    <header className={cn('fixed inset-x-0 top-0 z-[70] border-b border-[#dcd1c1] bg-[#faf6ee]/95 text-[#25362d] backdrop-blur-xl transition-shadow', scrolled && 'shadow-[0_8px_28px_rgba(31,41,34,.09)]')}>
      <a href="#main-content" className="sr-only focus:not-sr-only focus:absolute focus:left-3 focus:top-3 focus:z-[80] focus:bg-white focus:p-3 focus:text-stone-950">Skip to main content</a>
      <Container size="wide" className="flex h-[72px] items-center justify-between lg:h-20">
        <Link to="/" aria-label="Swamy Slabs home" className="group flex shrink-0 items-center gap-2 whitespace-nowrap font-serif text-base font-semibold sm:text-xl tracking-[-0.03em] sm:text-2xl">
          <span className="h-8 w-[3px] bg-[#a36348]" aria-hidden="true" />
          SWAMY SLABS
        </Link>

        <nav aria-label="Primary navigation" className="hidden items-center gap-5 xl:flex 2xl:gap-7">
          {navigation.map(item => (
            <Link key={item.label} to={item.to} aria-current={active(item.to) ? "page" : undefined} className="nav-link">{item.label}</Link>
          ))}
        </nav>

        <div className="flex shrink-0 items-center gap-2 sm:gap-3">
          <button type="button" onClick={toggleCart} className="selection-button" aria-label={`Open project selection with ${cartCount} items`}>
            <Layers3 size={18} aria-hidden="true" />
            <span className="hidden sm:inline">Project Selection</span>
            {cartCount > 0 && <span className="selection-count">{cartCount}</span>}
          </button>
          <Link to="/contact?intent=quote" className="buyer-action buyer-action-dark"><span className="hidden sm:inline">Request a quote</span><span className="sm:hidden">Quote</span></Link>
          <button type="button" className="grid h-11 w-11 place-items-center rounded-full border border-current/25 xl:hidden" onClick={() => setOpen(value => !value)} aria-expanded={open} aria-controls="mobile-navigation" aria-label={open ? 'Close navigation menu' : 'Open navigation menu'}>
            {open ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>
      </Container>

      <AnimatePresence>
        {open && (
          <motion.nav
            id="mobile-navigation"
            aria-label="Mobile navigation"
            initial={reduceMotion ? false : { opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={reduceMotion ? { opacity: 0 } : { opacity: 0, height: 0 }}
            className="overflow-hidden border-t border-stone-200 bg-[var(--color-background)] text-stone-950 xl:hidden"
          >
            <Container className="py-5">
              <div className="grid">
                {navigation.map(item => <Link key={item.label} to={item.to} aria-current={active(item.to) ? "page" : undefined} className="border-b border-stone-200 py-4 text-base font-medium last:border-0">{item.label}</Link>)}
              </div>
              <ActionLink to="/contact?intent=quote" className="mt-5 w-full">Request Quote</ActionLink>
            </Container>
          </motion.nav>
        )}
      </AnimatePresence>
    </header>
  );
}
