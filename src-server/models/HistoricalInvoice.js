import mongoose from 'mongoose';

// A reference to an already issued invoice, not a newly issued tax document.
// Only reviewed record metadata is retained; the source file is never persisted.
const schema = new mongoose.Schema({
  _id: { type: String, required: true },
  invoiceNumber: { type: String, required: true, maxlength: 80 },
  invoiceDate: { type: String, required: true, maxlength: 10 },
  buyerName: { type: String, required: true, maxlength: 160 },
  grandTotal: { type: Number, required: true, min: 0 },
  sourceFormat: { type: String, enum: ['XLSX', 'MANUAL'], required: true },
}, { timestamps: true });
schema.index({ invoiceDate: -1 });
export default mongoose.models.HistoricalInvoice || mongoose.model('HistoricalInvoice', schema);
