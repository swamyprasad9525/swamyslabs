import mongoose from 'mongoose';

// Corrections belong to the staff directory, never to an issued invoice.
const schema = new mongoose.Schema({
  _id: String,
  phone: String,
  email: String,
  revision: Number,
}, { timestamps: true });

export default mongoose.models.DirectoryContact || mongoose.model('DirectoryContact', schema);
