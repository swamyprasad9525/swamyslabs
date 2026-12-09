# Swamy Slabs: staff products and export preparation

## Staff products

Products opens the existing catalog with its original addresses and approved reference photos. Add a private draft, review it, and publish only when descriptions and images are approved. Editing preserves the original slug and identity. Archive removes the listing from the public catalog while retaining its record; restore brings it back as a private draft. Previously issued invoices are not rewritten. Images can be referenced using approved public HTTPS URLs or approved paths under `/materials/`; image upload is not included. New website listings do not automatically create or adjust warehouse inventory.

## Invoices

Keep Domestic GST invoices for the existing domestic workflow. Catalog quick-fill copies only the product name, not an assumed HSN, price or tax treatment. Check the domestic preview before saving; print or download the saved record. Export invoice drafts are separate. They capture buyer/delivery, destination, commercial currency, items, and proposed tax treatment. They do not create tax invoice numbers or government records, call an IRP, assume an IGST rate, file a return, or send an invoice.

Do not use the new draft as a tax invoice. Continue with the company's current approved process until the accountant confirms the seller GSTIN/export role, approved financial-year numbering, HSN/UQC, applicable GST rate and export treatment, and whether IRP registration and a signed QR are required. Before an export issuance release also verify the exchange-rate/INR valuation process, packing/shipping fields, and sample output against the official requirements for the company.

- [CBIC Rule 46: invoice details and export endorsements](https://gstcouncil.gov.in/sites/default/files/2024-04/notfctn-17-central-tax-english.pdf#page=2)
- [IGST Act: zero-rated supply and conditions](https://upload.indiacode.nic.in/view-casepdf?id=AC_CEN_2_2_00043_201713_1517807328116&type=act#page=17)
- [GST portal: filing the LUT](https://tutorial.gst.gov.in/userguide/refund/Furnishing_of_Letter_of_Undertaking_for_Export_of_Goods_or_Services.htm)
- [Notified e-invoicing threshold](https://einvoice6.gst.gov.in/content/wp-content/uploads/2023/05/GST-notification-10-central-tax-english-2023.pdf)
- [Rule 34: exchange rates for GST valuation](https://taxinformation.cbic.gov.in/content-page/explore-rules/1000120/1000001)

## Archive and privacy

Exports → Export archive summary contains only aggregate material evidence. The source ZIP had 169 readable workbooks, one PDF and two Office lock files. Counts reflect material mentions, not audited sales, on-hand stock or current tax settings. No historic invoices, invoice numbers, customer addresses, names, emails, phone numbers or financial amounts have been imported, published, or used to initialise a numbering counter. Any later backfill should have a separate reconciliation step against the company's actual ledger and must never reissue an old invoice.

## Invoice-first staff workspace

- Go to **Overview → Create export invoice draft**. Enter the buyer and shipment, then open **Exporter, shipping and print details** for the additional fields shown on the archive layout.
- **Preview invoice layout** uses the edited values, even before save. Use **Print or save draft PDF** for a review copy. The default draft uses the familiar GST-style grid from the supplied example, with a draft title and commercial amounts only. Choose **Commercial export layout** for the archive-style exporter, consignee, shipping, weights and customs fields. It does not reproduce the original Excel file, include its data, sign the document, calculate INR GST amounts or issue an invoice. Do not send the draft as a tax invoice.
- Existing domestic GST invoices and products remain available. Enquiry pipeline and inventory are under **More tools**; nothing is deleted.
- Dashboard inspiration: [Zoho Books Quick Create](https://www.zoho.com/in/books/help/invoice/) and [Odoo sales-journal drafts and invoice reports](https://www.odoo.com/documentation/19.0/applications/finance/accounting/customer_invoices.html). Swamy Slabs opens directly to invoice creation and archive insights, not unused operational metrics.

### Private monthly report

Set the **server-only** Vercel environment variable `SWAMY_EXPORT_ARCHIVE_REPORT` for the intended deployment. It accepts a JSON object with `documentsByMonth`, an array of observed `{ "month": "YYYY-MM", "count": 1 }` entries. Keep real data out of the public repository, client variables, fixtures, logs, and build artifacts. Do not add a missing month with count zero or include any per-document or customer information. Malformed or absent configuration leaves the monthly chart unavailable rather than fabricating figures.

The staff chart counts distinct archived documents with an unambiguous document date (after normalizing identifiers in memory and excluding copies and conflicting records). It includes more than one worksheet format and is not a shipment count, financial total or definitive record of issued tax invoices. Material figures are workbook mentions and may overlap across categories. No original invoice files, customer records or statutory numbering data are imported.

### GST invoice format used by the existing billing workflow

The separate **Domestic GST** screen uses the supplied GST worksheet as its visual reference, not the example commercial export draft. The A4 printout and editable Excel output share the centered issuer heading, copy label, transport fields, separate billed-to/shipped-to blocks, six GST rate/amount columns and proprietor section. GST amounts appear in the subtotal row as in the reference. Browser **Print Invoice** can save a PDF; **Download Excel** opens the editable worksheet. Saved invoice values, numbering, tax treatment and tax calculations are unchanged. This layout is not a switch to live export GST issuance.

Seller name, GSTIN and address are prefilled from the configured company billing profile; staff do not re-enter them on new invoices or export drafts. New GST records keep their seller snapshot for both PDF and Excel, and historical issued invoices are not rewritten. Buyer, shipment, IEC and tax treatment are not inferred from the company profile or from old invoices.

## Staff reports and invoice shortcuts

**Overview** is the daily billing workspace. It separates new GST invoices from export drafts, with direct links to each register. Historical charts show dated archive documents by month and material mentions across the full archive. Date controls apply to the monthly trend; they do not imply that the material totals were measured for that year. Blanks mean no dated evidence in the uploaded sample, not verified zero activity. No processing counts are displayed, and no historical revenue, buyers, shipment totals or invoice numbers are imported. Inventory and enquiries remain in **More tools**.

This uses [Zoho Books' Quick Create and Search](https://www.zoho.com/in/books/help/getting-started/navigating-zoho-books.html), [Odoo's graph and report views](https://www.odoo.com/documentation/19.0/applications/essentials/reporting.html), and [Shopify's date filters](https://help.shopify.com/en/manual/reports-and-analytics/shopify-reports/overview-dashboard/using-the-overview-dashboard) as patterns. It does not infer payments, orders or product stock from old invoices.

**Invoice archive reports → Set up private archive report** accepts an aggregate JSON with exactly `documentsByMonth`. Review the dates shown before saving. The app stores this one validated report in the staff database; it never needs or accepts the original ZIP. A saved report takes precedence over the optional Vercel environment configuration described above. A replacement requires explicit review in the form. Staff only; no data values in the public code repository.

### Create a domestic GST invoice

The domestic editor uses three steps: **Buyer**, **Items**, and **Review**. The configured seller is shown without needing re-entry. Use **Ship to the billing address** unless the delivery party differs. The item catalog fills a name only, not a tax code or price; the form shows a live GST estimate while staff verify the rate. Packing, document options, and transport are available without crowding the main form. **Preview A4** opens the existing print layout. Only **Save invoice** records the invoice; the server still calculates the totals and assigns its number. The flow does not create an export invoice or file an e-way bill.
