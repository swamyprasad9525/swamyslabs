// Shared schema for fields that reproduce the archived export layout. None are
// pre-filled from historical invoices or needed just to start a draft.
export const exportLayoutFields = [
  ['exporterName', 'Exporter business name', 160],
  ['exporterAddress', 'Exporter address', 500, true],
  ['exporterGstin', 'Exporter GSTIN (for review)', 15],
  ['iec', 'Importer Exporter Code (for review)', 20],
  ['buyerOrderNumber', 'Buyer order number', 80],
  ['consigneeName', 'Consignee name (if different)', 160],
  ['originCountry', 'Country of origin', 100],
  ['preCarriage', 'Pre-carriage by', 100],
  ['placeOfReceipt', 'Place of receipt', 160],
  ['vessel', 'Vessel or flight number', 120],
  ['containerNumber', 'Container number', 80],
  ['loadingPort', 'Port of loading', 120],
  ['dischargePort', 'Port of discharge', 120],
  ['packageDetails', 'Package count and type', 200],
  ['deliveryTerms', 'Terms of delivery', 160],
  ['paymentTerms', 'Payment terms', 160],
  ['grossWeight', 'Gross weight (include unit)', 40],
  ['netWeight', 'Net weight (include unit)', 40],
  ['amountInWords', 'Commercial amount in words (optional)', 240, true],
];
export const exportSizeLimit = 100;
