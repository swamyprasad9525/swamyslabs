import { renderToString } from 'react-dom/server';
import { StaticRouter } from 'react-router-dom/server.js';
import { Routes, Route } from 'react-router-dom';
import { HelmetProvider } from 'react-helmet-async';
import PublicLayout from './components/layout/PublicLayout';
import HomePage from './pages/HomePage';
import StonesPage from './pages/StonesPage';
import StoneDetailsPage from './pages/StoneDetailsPage';
import AboutPage from './pages/AboutPage';
import BethamcherlaPage from './pages/BethamcherlaPage';
import BuyerGuidePage from './pages/BuyerGuidePage';
import ProjectPlannerPage from './pages/ProjectPlannerPage';
import ContactPage from './pages/ContactPage';
import NotFoundPage from './pages/NotFoundPage';


export function renderPublicPage(path, catalog) {
  const context = {};
  const body = renderToString(
    <HelmetProvider context={context}>
      <StaticRouter location={path}>
        <Routes>
          <Route element={<PublicLayout initialCatalog={catalog} />}>
            <Route path="/" element={<HomePage />} />
            <Route path="/stones" element={<StonesPage />} />
            <Route path="/stones/:slug" element={<StoneDetailsPage />} />
            <Route path="/about" element={<AboutPage />} />
            <Route path="/bethamcherla-stones" element={<BethamcherlaPage />} />
            <Route path="/buyer-guide" element={<BuyerGuidePage />} />
            <Route path="/project-planner" element={<ProjectPlannerPage />} />
            <Route path="/contact" element={<ContactPage />} />
            <Route path="*" element={<NotFoundPage />} />
          </Route>
        </Routes>
      </StaticRouter>
    </HelmetProvider>
  );
  const { helmet } = context;
  return { body, head: [helmet.title, helmet.meta, helmet.link, helmet.script].map(tag => tag.toString()).join('\n') };
}
