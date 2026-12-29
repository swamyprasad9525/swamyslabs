# Swamy Slabs SEO rollout — 29 December 2026

## Scope and safeguards
- The public Vercel function renders the same React page components with a read-only public-catalog snapshot; it never writes MongoDB. The client still calls the existing catalog API. Admin routes continue to serve the client shell; all existing API paths stay on the original Express function.
- Live sitemap includes the seven public routes and only currently LIVE catalog products. When the catalog database cannot be verified, the sitemap and catalog-dependent public pages return 503 with Retry-After (not a misleading permanent 404 or a stale sitemap). Static pages remain available.
- Preserve original product slugs, static reference images, historical specifications and reference-image disclosures. Smaller WebP renditions are copies; originals remain in place for high resolution.
- Product markup deliberately does not assert current offers, prices, ratings or stock. Reference-only images are not presented in Product structured data as authentic current stock.

## Release gate
1. CI must pass lint, all unit/API tests, production build, SEO smoke test, and existing Playwright browser suite.
2. Review the Vercel preview configuration and test actual HTTP status/headers on the preview (all 28 URLs, unknown paths, alias redirects, XML sitemap, robots.txt, admin login and health API). Confirm MongoDB environment is available to the new serverless function. Test on mobile and compare Lighthouse/LCP with the audit. Do not submit test orders or write production data.
3. Obtain approval before merging/production deployment. Roll back to the prior deployment if API/admin or public routing regresses.
4. After production deployment, verify raw page HTML, canonical, title and schema on representative pages and sitemap URL count against live catalog. Run Google Search Console live tests and sitemap resubmission only after confirming actual production responses. Request indexing for homepage, About, catalog, regional page and priority products; recrawling is not guaranteed or immediate.
5. Compare Google Search Console impressions, clicks, CTR, query position and indexed pages over the next 4–12 weeks. Confirm current PageSpeed mobile and desktop results; use field data when available.
6. Owner action: verify the existing Swamy Slabs Industries Google Business Profile. Confirm exact address, business name, phone, hours and authentic photos with the owner; do not create a duplicate listing or invent business data. Add the public website and regional information after verification.

## Baseline from the 29 December audit
- 27 URLs in sitemap; six URLs found indexed during audit; Google Search Console had reported inability to fetch the sitemap even though its live XML responded successfully.
- Raw pages returned the same generic title and empty root, although rendered JavaScript populated metadata. Invalid URLs returned HTTP 200.
- Mobile PageSpeed performance 84, LCP 4.4 seconds; desktop 99. No field data in the audit.
- Branded search visibility was observed, but broad geographic rankings were not established. Do not promise #1 rankings.
