# Swamy Slabs trade website and staff portal

## Why this pass

The old site made the buyer infer what to request, routed its general form as a callback,
and presented internet images and historical specs as if they described current products.
The revised site uses a specification-first quote flow and a full public catalogue with 17 original listings alongside four featured material pages.
It does not claim current stock, certificates, origins, shipping commitments or export
tax treatment that the company has not verified.

Benchmarks:
- [Brachot Tandur Yellow](https://www.brachot.com/en/materials/tanyel/tandur-yellow/): clear material identity, finishes and applications.
- [Naturaw order form](https://naturawstones.com/order/): captures stone, size/finish, quantity and destination.
- [Regatta FAQ](https://www.regattagranitesindia.com/faq/): pre-sales information on samples, dimensions and packing.
- [Google canonical guidance](https://developers.google.com/search/docs/crawling-indexing/consolidate-duplicate-urls): one preferred URL per page.

## Review locally

```sh
npm ci
npm test
npm run build
npm run dev
```

The Vite development proxy sends `/api` requests to the existing API on port 5000.
Run `npm run server` in a second terminal with a **separate, non-production** database,
admin password and token secret. Keep test mail disabled or restricted to a test mailbox.
Never copy configuration from old Git history. No credentials are shipped in this patch.

Review the homepage, materials, a material detail (including an original product URL), the stock-photo
request, buyer guide, and staff login and dashboard. Try a quote with a fake company and
non-production contact. Confirm it shows a reference only after saving, then inspect the
same lead in staff admin for dimensions, unit and destination. Check widths around 360 px
and 1440 px. Existing legacy enquiry endpoints and domestic GST invoice records stay in place.
An email-only quote remains a lead; the existing customer conversion needs a phone.

## Add photos

Put approved real photos in `public/materials/`, using names not shared with legacy files.
Map their URLs by product slug in `stockPhotosBySlug` in `src/lib/buyerCatalog.js`. Actual photos
replace the reference media for that listing. Check the public card, detail gallery, link preview,
and sitemap before release. The restored reference photos are not current stock photography.
The current sitemap intentionally has no image entries and structured data is breadcrumb-only.
Verify actual inventory and specifications before switching historical examples to current offers.
The build keeps the 17 referenced WebP catalog photos and removes unused duplicate formats and old hero/about art. Repository history is unchanged.

## Get the first buyers

1. Verify two or three repeatable materials and pick one target market based on shipment
   history, supply and buyer fit. Validate market demand with [India TradeStat](https://tradestat.commerce.gov.in/eidb/commodityx_countries_wise_export).
2. Submit the updated sitemap in Search Console and inspect each material page. Verify
   metadata after deployment. Check GA4 Enhanced Measurement settings so automatic history
   changes don't add duplicate page views. Keep personal data out of analytics and UTM tags.
3. Build a shortlist of 25 importers or slab wholesalers through the [Natural Stone Institute](https://www.naturalstoneinstitute.org/stoneprofessionals/)
   and [Marmomac](https://www.marmomac.com/en/exhibitor/). Check each firm's product mix.
   After approving outreach, send 5–10 relevant messages per week, each linking to the closest
   material page. Follow up with Exim Bank about buyer introductions and check commercial terms.
4. Track saved quote requests, qualified requests, sample requests and time to first reply.
   Aim to answer within one business day before buying ads. No directory listings or
   outreach are submitted by the site.

## Before publishing

Rotate any credentials exposed in history, verify the deployment and email/CRM flow against
a test environment, confirm who can handle leads, and review real product photos. Publishing,
connecting analytics dashboards, sharing buyer information and exporting CRM records are outside this change.

## Homepage and staff access recommendation

The homepage leads with material photography, a clear trade quote action and three
buyer-selectable reference examples. All original product listings remain in the catalog.
The images are labeled as reference material until the company supplies actual photos.

One small **Staff sign-in** link is now in the global public footer's bottom utility
row (right on desktop, after the copyright line on mobile). It links directly to
`/admin/login`; it stays out of the buyer header and hero. The page and admin routes remain protected and excluded from indexing.

## Staff portal refresh and release checks

The public footer keeps staff access separate from buying actions. The staff workspace
groups Sales, Stock, and Domestic billing and keeps invoices labeled as domestic GST
documents rather than export invoices. Dashboard queue links open the relevant CRM stage.

Verify using a separate MongoDB replica set and synthetic customers, not live records:
sign in (including wrong and expired sessions), search and advance a lead, log an
activity, convert a qualified lead, edit/search the customer, receive and move physical
stock, add and adjust an individual slab, then generate, preview, print, and export a
test domestic invoice. Stock receipt and adjustment balance updates explicitly opt into
Mongoose aggregation pipelines and retain transaction and negative-balance checks.
The production website check is read-only; live email delivery is not part of this test.
