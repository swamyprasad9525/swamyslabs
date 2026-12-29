import { useEffect } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { BuyerCatalogProvider } from '../../context/BuyerCatalogContext';
import SchemaMarkup from '../SchemaMarkup';
import CartDrawer from '../CartDrawer';
import PublicAnalytics from '../common/PublicAnalytics';
import ScrollToTop from '../common/ScrollToTop';
import PublicFooter from './PublicFooter';
import PublicHeader from './PublicHeader';

export default function PublicLayout({ initialCatalog }) {
  const location = useLocation();

  useEffect(() => {
    if (!location.hash) return;

    const section = document.getElementById(location.hash.slice(1));
    section?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, [location.hash, location.pathname]);

  return (
    <BuyerCatalogProvider initialCatalog={initialCatalog}>
    <div className="min-h-screen overflow-x-hidden bg-[var(--color-background)] text-[var(--color-text-primary)] selection:bg-stone-900 selection:text-white">
      <SchemaMarkup />
      <ScrollToTop />
      <PublicAnalytics />
      <PublicHeader />
      <div id="main-content" tabIndex={-1} className={location.pathname === '/' ? '' : 'pt-[72px] lg:pt-20'}><Outlet /></div>
      <PublicFooter />
      <CartDrawer />
    </div>
    </BuyerCatalogProvider>
  );
}
