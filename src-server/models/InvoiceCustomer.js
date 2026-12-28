import mongoose from 'mongoose';

// Separate from the existing lead-based CRM collection: no invented phone or lead ID.
const schema = new mongoose.Schema({
  _id: { type: String, required: true },
  name: { type: String, required: true, maxlength: 160 },
}, { timestamps: true });

export default mongoose.models.InvoiceCustomer || mongoose.model('InvoiceCustomer', schema);
