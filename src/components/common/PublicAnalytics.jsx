import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';

const MEASUREMENT_ID = import.meta.env.VITE_GA_MEASUREMENT_ID || 'G-R9CD6S07RX';
const HOST = 'swamyslabs.vercel.app';
let lastPath = '';

export default function PublicAnalytics() {
  const { pathname, search } = useLocation();

  useEffect(() => {
    // Prevent local/preview and staff activity from skewing acquisition reports.
    if (window.location.hostname !== HOST || /^\/admin(?:\/|$)/.test(pathname) || lastPath === pathname) return;
    lastPath = pathname;
    if (!window.gtag) {
      window.dataLayer ||= [];
      window.gtag = function () { window.dataLayer.push(arguments); };
      window.gtag('js', new Date());
      window.gtag('config', MEASUREMENT_ID, { send_page_view: false });
      const script = document.createElement('script');
      script.async = true;
      script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(MEASUREMENT_ID)}`;
      document.head.appendChild(script);
    }

    // Only small source/medium/campaign slugs from outreach links are retained.
    const incoming = new URLSearchParams(search);
    const page = new URL(pathname, window.location.origin);
    for (const key of ['utm_source', 'utm_medium', 'utm_campaign']) {
      const value = incoming.get(key);
      if (value && /^[a-z0-9_-]{1,45}$/i.test(value)) page.searchParams.set(key, value);
    }
    window.gtag('event', 'page_view', { page_location: page.toString(), send_to: MEASUREMENT_ID });
  }, [pathname, search]);
  return null;
}
