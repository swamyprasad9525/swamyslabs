import {
  GST_GOODS_ROW_SLOTS, GST_GRID_WIDTHS, GST_TAX_LABELS, GST_PARTY_FIELDS,
  gstAmount, gstCommonUnit, gstCopyLabel, gstInvoiceDate, gstTaxSummary,
} from '../../lib/gstInvoiceLayout';
import './gstInvoicePrint.css';

export default function InvoicePrint({ invoice, draft = false, exportDraft = false }) {
  if (!invoice) return null;
  const {
    seller = {}, buyer = {}, consignee = {}, lineItems = [], packing,
    taxableValue, grandTotal, amountInWords,
  } = invoice;
  const currency = exportDraft ? invoice.currency : '';
  const totalLabel = exportDraft ? 'SUBTOTAL' : 'TOTAL';
  const firstRateLabel = exportDraft && currency ? 'Rate (' + currency + ')' : 'Rate';
  const printTitle = exportDraft ? 'EXPORT INVOICE DRAFT' : 'GST INVOICE';
  const draftLabel = exportDraft ? 'DRAFT / NOT FOR ISSUE' : 'DRAFT PREVIEW · NOT ISSUED';
  const mainUnit = gstCommonUnit(lineItems);
  const metadata = [
    ['Invoice NO', draft ? 'Not issued' : invoice.invoiceNumber, 'Transport Mode', invoice.transportMode],
    ['DATE', gstInvoiceDate(invoice.invoiceDate), exportDraft ? 'Vessel / container' : 'Vehicle Number', invoice.vehicleNumber],
    ['P.O. No', invoice.poNumber, exportDraft ? 'Final destination' : 'Place of Supply', invoice.placeOfSupply],
  ];
  const quantities = exportDraft ? Array(6).fill(null) : gstTaxSummary(invoice);
  const split = lineItems.length > GST_GOODS_ROW_SLOTS ? lineItems.length - 2 : lineItems.length;
  const renderItem = (item, index) => (
    <tr key={index} className="gst-sheet__item">
      <td>{item.description}</td><td>{item.hsnCode}</td>
      <td>{gstAmount(item.qty, 10)}{!mainUnit && item.unit && <><br />{item.unit}</>}</td>
      <td>{gstAmount(item.rate, 10)}</td><td>{gstAmount(item.amount)}</td>
      {Array.from({length: 6}, (_, i) => <td key={i} />)}
    </tr>
  );
  return (
    <article className={exportDraft ? "invoice-print-root gst-sheet gst-sheet--export" : "invoice-print-root gst-sheet"} aria-label={exportDraft ? "Export invoice draft in GST grid layout" : "GST invoice layout"}>
      {draft && <p className="gst-sheet__draft">{draftLabel}</p>}
      <header className="gst-sheet__brand">
        <div className="gst-sheet__banner"><strong>{printTitle}</strong><span>{draft ? '' : gstCopyLabel(invoice.copyType)}</span></div>
        <div className="gst-sheet__seller">{seller.name}</div>
        <div className="gst-sheet__gstin">GSTIN : {seller.gstin}</div>
        {seller.tagline && <div>{seller.tagline}</div>}
        {seller.address && <div>{seller.address}</div>}
        {(seller.email || seller.phone) && <div>{[seller.email && `email: ${seller.email}`, seller.phone && `Cell : ${seller.phone}`].filter(Boolean).join(' , ')}</div>}
      </header>

      <dl className="gst-sheet__meta" aria-label="Invoice and transport details">
        {metadata.map(([left, leftValue, right, rightValue]) => (
          <div className="gst-sheet__meta-line" key={left}>
            <dt>{left}</dt><dd>{leftValue}</dd><dt>{right}</dt><dd>{rightValue}</dd>
          </div>
        ))}
      </dl>

      <table className="gst-sheet__parties" aria-label="Billing and delivery details">
        <colgroup><col style={{width: '12%'}} /><col style={{width: '43%'}} /><col style={{width: '13%'}} /><col style={{width: '32%'}} /></colgroup>
        <thead><tr><th colSpan={2} scope="colgroup">Details of Receiver (Billed To)</th><th colSpan={2} scope="colgroup">Details of Consignee (Shipped To)</th></tr></thead>
        <tbody>
          <tr className="gst-sheet__party-spacer" aria-hidden="true"><td colSpan={4} /></tr>
          {GST_PARTY_FIELDS.map(([label, key]) => (
            <tr key={key} data-field={key}>
              <th scope="row">{label}</th><td>{buyer[key]}</td>
              <th scope="row">{label}</th><td>{consignee[key]}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <table className="gst-sheet__goods" aria-label="Goods and GST totals">
        <colgroup>{GST_GRID_WIDTHS.map((width, index) => <col style={{width: `${width / 535 * 100}%`}} key={index} />)}</colgroup>
        <thead>
          {exportDraft && <tr className="gst-sheet__repeat-draft"><th colSpan={11}>{draftLabel}</th></tr>}
          <tr>
            <th rowSpan={2} scope="col">Description of Goods</th>
            <th rowSpan={2} scope="col">HSN Code</th>
            <th rowSpan={2} scope="col">Qty{mainUnit && <><br />({mainUnit})</>}</th>
            <th rowSpan={2} scope="col">{firstRateLabel}</th>
            <th rowSpan={2} scope="col">{exportDraft ? <>Amount{currency && <><br />({currency})</>}</> : <>Taxable<br />Value</>}</th>
            {GST_TAX_LABELS.map(tax => <th colSpan={2} scope="colgroup" key={tax}>{tax}</th>)}
          </tr>
          <tr>{GST_TAX_LABELS.flatMap(tax => ['Rate', 'Amount'].map(part => <th key={tax + part} scope="col">{part}</th>))}</tr>
        </thead>
        <tbody>
          {lineItems.slice(0, split).map(renderItem)}
          {Array.from({length: Math.max(0, GST_GOODS_ROW_SLOTS - lineItems.length)}, (_, i) => (
            <tr className="gst-sheet__blank" key={i} aria-hidden="true">{GST_GRID_WIDTHS.map((_, col) => <td key={col} />)}</tr>
          ))}
        </tbody>
        <tbody className="gst-sheet__totals">
          {lineItems.slice(split).map(renderItem)}
          <tr className="gst-sheet__subtotal">
            <th scope="row">{Number(packing?.totalCrates) > 0 ? `TOTAL ${packing.totalCrates} CRTS` : totalLabel}</th>
            <td /><td /><td />
            <td>{gstAmount(taxableValue)}</td>
            {quantities.map((val, index) => <td key={index}>{index % 2 ? gstAmount(val) : val}</td>)}
          </tr>
          <tr className="gst-sheet__separator" aria-hidden="true"><td colSpan={11} /></tr>
          <tr className="gst-sheet__total">
            <td colSpan={6}>{amountInWords}</td>
            <th scope="row">{totalLabel}</th>
            <td colSpan={4}>{gstAmount(grandTotal)}{currency && <> {currency}</>}</td>
          </tr>
          <tr className="gst-sheet__sign">
            <td colSpan={11}><div>For :{seller.name && ` ${seller.name}`}</div><div>{exportDraft ? 'Draft only. Not signed.' : 'Proprietor'}</div></td>
          </tr>
        </tbody>
      </table>
      {exportDraft && <p className="gst-sheet__draft-note">Commercial amounts only. GST, INR valuation, statutory numbers and signatures are not issued by this draft.</p>}
    </article>
  );
}
