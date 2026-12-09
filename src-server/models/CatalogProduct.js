import mongoose from 'mongoose';

const { Schema } = mongoose;

// Static catalog rows are overlaid, never migrated or renumbered. A new row or
// an overlay shares the same unique public slug; archives are retained permanently.
const schema = new Schema({
  slug: { type: String, required: true, unique: true, immutable: true },
  publicId: { type: String, required: true, immutable: true },
  status: { type: String, enum: ['DRAFT', 'LIVE', 'ARCHIVED'], required: true },
  revision: { type: Number, min: 1, required: true },
  name: { type: String, required: true, maxlength: 120 },
  materialFamily: { type: String, required: true, maxlength: 100 },
  color: { type: String, maxlength: 100 },
  shortDescription: { type: String, maxlength: 500 },
  finishes: [String],
  applications: [String],
  images: [String],
  referenceMedia: { type: Boolean, default: true },
  featured: { type: Boolean, default: false },
}, { timestamps: true, versionKey: false });

export default mongoose.models.CatalogProduct || mongoose.model('CatalogProduct', schema);
