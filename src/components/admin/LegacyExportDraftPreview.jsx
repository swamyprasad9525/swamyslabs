import { useEffect, useRef, useState } from 'react';
import { Printer } from 'lucide-react';
import InvoicePrint from './InvoicePrint';
import gstStyles from './gstInvoicePrint.css?inline';
import gstDraftPrintStyles from './gstExportDraftPrint.css?inline';
import previewStyles from './legacyExportDraftPreview.css?inline';
import printStyles from './legacyExportDraftPrint.css?inline';

const DRAFT_LABEL = 'DRAFT / NOT FOR ISSUE';
const clean = value => value == null ? '' : String(value).trim();
const toDate = value => {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(clean(value));
  return match ? `${match[3]}-${match[2]}-${match[1]}` : clean(value);
};

function displayDecimal(value, money = false) {
  if (value == null || !Number.isFinite(value)) return '—';
  return new Intl.NumberFormat('en-GB', { minimumFractionDigits: money ? 2 : 0, maximumFractionDigits: 6 }).format(value);
}

function decimal(value) {
  const text = clean(value);
  if (!text) return null;
  const number = Number(text);
  return Number.isFinite(number) && number >= 0 ? number : null;
}

function usefulItems(items) {
  if (!Array.isArray(items)) return [];
  return items.filter(item => item && Object.values(item).some(value => clean(value)));
}

function lineAmount(item) {
  const quantity = decimal(item.quantity);
  const unitPrice = decimal(item.unitPrice);
  if (quantity == null || quantity <= 0 || unitPrice == null) return null;
  const total = quantity * unitPrice;
  return Number.isFinite(total) ? total : null;
}

const columnWidths = [8, 8, 8, 9, 7, 7, 6, 8, 6, 10, 6, 7, 10];

function GridColumns() {
  return <colgroup>{columnWidths.map((width, index) => <col key={index} style={{ width: `${width}%` }} />)}</colgroup>;
}

function TextBlock({ label, value, className = '' }) {
  return (
    <span className={className}>
      <strong className="legacy-draft-caption">{label}</strong>
      <span className="legacy-draft-details">{clean(value) || '—'}</span>
    </span>
  );
}

function printPreview(paper, previousFrame, setPrintFrame, useGstGrid) {
  previousFrame?.remove();
  const frame = document.createElement('iframe');
  frame.title = 'Export invoice draft print layout';
  frame.setAttribute('aria-hidden', 'true');
  frame.setAttribute('tabindex', '-1');
  frame.setAttribute('sandbox', 'allow-same-origin allow-modals');
  Object.assign(frame.style, {
    position: 'fixed', inset: 'auto 0 0 auto', width: '0', height: '0',
    pointerEvents: 'none', border: 'none',
  });
  document.body.appendChild(frame);
  setPrintFrame(frame);
  const printDocument = frame.contentDocument;
  const printWindow = frame.contentWindow;
  if (!printDocument?.head || !printDocument.body || !printWindow?.print) {
    frame.remove();
    throw new Error('The print preview could not be opened.');
  }

  printDocument.title = 'Export invoice draft — not for issue';
  printDocument.documentElement.lang = 'en';
  const style = printDocument.createElement('style');
  style.textContent = useGstGrid
    ? [gstStyles, printStyles, gstDraftPrintStyles].join('\n')
    : [previewStyles, printStyles].join('\n');
  printDocument.head.appendChild(style);
  printDocument.body.appendChild(printDocument.importNode(paper, true));
  // Force layout before handing off to the browser's print dialog. No application
  // controls, private notes, third-party assets or scripts are in this document.
  printDocument.body.getBoundingClientRect();
  printWindow.addEventListener('afterprint', () => window.setTimeout(() => {
    frame.remove();
    setPrintFrame(null, frame);
  }, 1000), { once: true });

  try {
    printWindow.focus();
    printWindow.print();
  } catch (error) {
    frame.remove();
    setPrintFrame(null, frame);
    throw error;
  }
}

export default function LegacyExportDraftPreview({ form }) {
  const paper = useRef(null);
  const frame = useRef(null);
  const [layout, setLayout] = useState('gst-grid');
  const [printError, setPrintError] = useState('');
  useEffect(() => () => frame.current?.remove(), []);
  const updateFrame = (next, prior) => {
    if (!prior || frame.current === prior) frame.current = next;
  };
  const items = usefulItems(form?.items);
  const currency = clean(form?.currency);
  const amounts = items.map(lineAmount);
  const hasSubtotal = amounts.length > 0 && amounts.every(amount => amount != null);
  const subtotal = hasSubtotal ? amounts.reduce((sum, amount) => sum + amount, 0) : null;

  const gstGrid = layout === 'gst-grid';
  const gridDraft = {
    invoiceDate: form?.invoiceDate, poNumber: form?.buyerOrderNumber,
    transportMode: form?.preCarriage, vehicleNumber: [form?.vessel, form?.containerNumber].filter(Boolean).join(' / '),
    placeOfSupply: form?.destinationCountry, currency,
    seller: { name: form?.exporterName, gstin: form?.exporterGstin, address: form?.exporterAddress },
    buyer: { name: form?.buyerName, address: form?.buyerAddress },
    consignee: { name: form?.consigneeName, address: form?.deliveryAddress },
    lineItems: items.map((item, index) => ({
      description: [item.description, item.size].map(clean).filter(Boolean).join('\n'),
      hsnCode: item.hsn, qty: decimal(item.quantity), unit: item.unit, rate: decimal(item.unitPrice), amount: amounts[index],
    })),
    taxableValue: subtotal, grandTotal: subtotal, amountInWords: form?.amountInWords,
  };

  function handlePrint() {
    setPrintError('');
    if (!paper.current) return;
    try {
      printPreview(paper.current, frame.current, updateFrame, gstGrid);
    } catch {
      setPrintError('Your browser could not open the draft print preview. Try again in a browser that supports printing.');
    }
  }

  return (
    <section className="legacy-export-preview" aria-label="Legacy export invoice draft preview">
      {/* Use the same resolved stylesheet as the standalone print document. */}
      <style>{previewStyles}</style>
      <div className="legacy-export-preview__toolbar">
        <div>
          <h2 className="font-bold text-stone-900">Export invoice layout preview</h2>
          <p className="mt-1 text-xs leading-relaxed text-stone-600">Uses the current editor values, including unsaved edits. The PDF remains a draft.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <label className="flex items-center gap-2 text-sm font-semibold">
            Print layout
            <select className="staff-field rounded-lg border px-2 py-2" value={layout} onChange={event => setLayout(event.target.value)}>
              <option value="gst-grid">GST-style grid</option>
              <option value="commercial">Commercial export layout</option>
            </select>
          </label>
          <button className="staff-secondary" type="button" onClick={handlePrint}><Printer size={16} aria-hidden="true" /> Print or save draft PDF</button>
        </div>
      </div>
      {printError && <p role="alert" className="legacy-export-preview__error">{printError}</p>}
      <div className="legacy-export-preview__viewport" tabIndex={0} aria-label="Scrollable draft layout">
        {gstGrid ? <div ref={paper}><InvoicePrint invoice={gridDraft} draft exportDraft /></div> : (
        <div className="legacy-export-draft-paper" ref={paper} style={{ border: '2px solid #000' }}>
          <p className="legacy-draft-warning">{DRAFT_LABEL}</p>
          <h3 className="legacy-draft-sheet-title">Invoice</h3>
          <table className="legacy-draft-header" aria-label="Invoice draft heading and shipment details">
            <GridColumns />
            <tbody>
              <tr>
                <td rowSpan={3} colSpan={5}>
                  <TextBlock label="Exporter" value={[form?.exporterName, form?.exporterAddress].map(clean).filter(Boolean).join('\n')} />
                </td>
                <td colSpan={3}><strong>Date and number</strong></td>
                <td colSpan={2} className="legacy-draft-center">Not issued</td>
                <td colSpan={3} className="legacy-draft-center">{toDate(form?.invoiceDate) || '—'}</td>
              </tr>
              <tr><td colSpan={3}><TextBlock label="Buyer’s order no. and date" value={form?.buyerOrderNumber} /></td><td colSpan={2} /><td colSpan={3} /></tr>
              <tr>
                <td colSpan={3}><TextBlock label="GSTIN" value={form?.exporterGstin} /></td>
                <td colSpan={2}><TextBlock label="IE Code" value={form?.iec} /></td>
                <td colSpan={3} />
              </tr>
              <tr className="legacy-draft-recipient-row">
                <td colSpan={5}><TextBlock label="Consignee" value={[form?.consigneeName, form?.deliveryAddress].map(clean).filter(Boolean).join('\n')} /></td>
                <td colSpan={8}><TextBlock label="Buyer (if other than consignee)" value={[form?.buyerName, form?.buyerAddress].map(clean).filter(Boolean).join('\n')} /></td>
              </tr>
              <tr>
                <td rowSpan={2} colSpan={2}><TextBlock label="Pre-carriage by" value={form?.preCarriage} /></td>
                <td rowSpan={2} colSpan={2}><TextBlock label="Place of receipt" value={form?.placeOfReceipt} /></td>
                <td colSpan={5}><TextBlock label="Country of origin of goods" value={form?.originCountry} /></td>
                <td colSpan={4}><TextBlock label="Country of final destination" value={form?.destinationCountry} /></td>
              </tr>
              <tr>
                <td colSpan={5}><TextBlock label="Vessel / flight" value={form?.vessel} /></td>
                <td colSpan={4}><TextBlock label="Port of discharge" value={form?.dischargePort} /></td>
              </tr>
              <tr>
                <td colSpan={2}><TextBlock label="Port of loading" value={form?.loadingPort} /></td>
                <td colSpan={2}><TextBlock label="Container no." value={form?.containerNumber} /></td>
                <td colSpan={9}><TextBlock label="Terms of delivery and payment" value={[form?.deliveryTerms, form?.paymentTerms].map(clean).filter(Boolean).join('\n')} /></td>
              </tr>
              <tr>
                <td colSpan={5}><TextBlock label="Internal reference" value={form?.reference} /></td>
                <td colSpan={8}><TextBlock label="Currency" value={currency} /></td>
              </tr>
            </tbody>
          </table>
          <table className="legacy-draft-line-items" aria-label="Goods in this draft">
            <GridColumns />
            <thead>
              <tr className="legacy-draft-continued-warning"><th colSpan={13}>{DRAFT_LABEL}</th></tr>
              <tr>
                <th scope="col" rowSpan={2} colSpan={3}>Description of Goods</th>
                <th scope="col" rowSpan={2}>Size</th>
                <th scope="col" rowSpan={2}>Unit</th>
                <th scope="col" rowSpan={2}>Qty</th>
                <th scope="col" rowSpan={2}>Price{currency && <><br />{currency}</>}</th>
                <th scope="col" rowSpan={2}>Amount{currency && <><br />{currency}</>}</th>
                <th scope="col" rowSpan={2} className="legacy-draft-exchange-cell">Exchange<br />rate</th>
                <th scope="col" rowSpan={2}>Taxable Value INR</th>
                <th scope="colgroup" colSpan={2}>IGST</th>
                <th scope="col" rowSpan={2}>Total INR</th>
              </tr>
              <tr className="legacy-draft-tax-subheads"><th scope="col">Rate</th><th scope="col">Amount</th></tr>
            </thead>
            <tbody>
              {items.map((item, index) => (
                <tr key={index}>
                  <td colSpan={3}>
                    <span className="legacy-draft-details">{clean(item.description) || '—'}</span>
                    {clean(item.hsn) && <span className="legacy-draft-item-hsn">HSN: {clean(item.hsn)}</span>}
                  </td>
                  <td className="legacy-draft-center">{clean(item.size) || '—'}</td>
                  <td className="legacy-draft-center">{clean(item.unit) || '—'}</td>
                  <td className="legacy-draft-number">{displayDecimal(decimal(item.quantity))}</td>
                  <td className="legacy-draft-number">{displayDecimal(decimal(item.unitPrice), true)}</td>
                  <td className="legacy-draft-number">{displayDecimal(amounts[index], true)}</td>
                  <td /><td /><td /><td /><td />
                </tr>
              ))}
              {!items.length && <tr><td colSpan={13}>No goods entered.</td></tr>}
              {items.length <= 5 && Array.from({ length: 10 - Math.max(1, items.length) }, (_, index) => (
                <tr key={`space-${index}`} className="legacy-draft-spacer" aria-hidden="true">
                  <td colSpan={3} /><td /><td /><td /><td /><td /><td /><td /><td /><td /><td />
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr>
                <th scope="row" className="legacy-draft-right" colSpan={7}>Commercial subtotal {currency && `(${currency})`}</th>
                <td className="legacy-draft-number">{displayDecimal(subtotal, true)}</td>
                <td className="legacy-draft-center" colSpan={5}>Total INR not calculated</td>
              </tr>
            </tfoot>
          </table>
          <table className="legacy-draft-review" aria-label="Draft review and authorization">
            <GridColumns />
            <tbody>
              <tr>
                <td colSpan={2}><strong>Packages</strong></td><td colSpan={2}><span className="legacy-draft-details">{clean(form?.packageDetails) || '—'}</span></td>
                <td rowSpan={3} colSpan={2}><strong>HS code</strong></td>
                <td rowSpan={3} colSpan={7}><span className="legacy-draft-details">{[...new Set(items.map(item => clean(item.hsn)).filter(Boolean))].join(', ') || '—'}</span></td>
              </tr>
              <tr><td colSpan={2}><strong>Gross weight</strong></td><td colSpan={2}><span className="legacy-draft-details">{clean(form?.grossWeight) || '—'}</span></td></tr>
              <tr><td colSpan={2}><strong>Net weight</strong></td><td colSpan={2}><span className="legacy-draft-details">{clean(form?.netWeight) || '—'}</span></td></tr>
              <tr><td colSpan={13}><TextBlock label="Amount in words (draft, as entered)" value={form?.amountInWords} /></td></tr>
              <tr className="legacy-draft-signature-row"><td colSpan={9}><TextBlock label="Bank details" value="Not included on draft." /></td><td colSpan={4}><TextBlock label="Authorized signatory" value="Draft only. Not signed." /></td></tr>
              <tr><td colSpan={13}><TextBlock label="Declaration" value="Not for filing, shipping, or customer issuance. No statutory invoice number, IRN or e-way bill has been issued." /></td></tr>
            </tbody>
          </table>
          <p className="legacy-draft-note">{DRAFT_LABEL}. Commercial amounts are indicative and not a GST valuation.</p>
        </div>
        )}
      </div>
    </section>
  );
}
