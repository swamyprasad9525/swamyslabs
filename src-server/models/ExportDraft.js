import mongoose from 'mongoose';
import { exportLayoutFields, exportSizeLimit } from '../../src/lib/exportLayoutFields.js';
const { Schema } = mongoose;
const itemSchema = new Schema({
  description: { type: String, maxlength: 240, required: true },
  size: { type: String, maxlength: exportSizeLimit },
  hsn: { type: String, maxlength: 8 },
  unit: { type: String, maxlength: 20, required: true },
  quantity: { type: Number, min: 0.000001, max: 1e8, required: true },
  unitPrice: { type: Number, min: 0, max: 1e9, required: true },
}, { _id: false });
const schema = new Schema({
  ...Object.fromEntries(exportLayoutFields.map(([name, , maxlength]) => [name, { type: String, maxlength }])),
  invoiceDate: { type: String, maxlength: 10 },
  buyerName: { type: String, maxlength: 160 },
  buyerAddress: { type: String, maxlength: 500 },
  deliveryAddress: { type: String, maxlength: 500 },
  destinationCountry: { type: String, maxlength: 100 },
  currency: { type: String, maxlength: 3 },
  taxTreatment: { type: String, enum: ['UNCONFIRMED', 'LUT', 'IGST'], default: 'UNCONFIRMED' },
  reference: { type: String, maxlength: 60 },
  notes: { type: String, maxlength: 2000 },
  items: { type: [itemSchema], default: [] },
}, { timestamps: true });
schema.index({ updatedAt: -1, _id: -1 });
export default mongoose.models.ExportDraft || mongoose.model('ExportDraft', schema);
