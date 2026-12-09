import mongoose from 'mongoose';

const { Schema } = mongoose;

const monthPattern = /^(?:19|20)\d{2}-(?:0[1-9]|1[0-2])$/;
const monthSchema = new Schema({
  month: { type: String, required: true, minlength: 7, maxlength: 7, match: monthPattern },
  count: { type: Number, required: true, min: 1, max: 10000, validate: Number.isSafeInteger },
}, { _id: false, strict: 'throw' });

const reportSchema = new Schema({
  _id: { type: String, required: true },
  documentsByMonth: {
    type: [monthSchema],
    default: undefined,
    required: true,
    validate: (rows) => rows.length > 0 && rows.length <= 240
      && new Set(rows.map(({ month }) => month)).size === rows.length,
  },
}, { timestamps: true, versionKey: false, strict: 'throw' });

export default mongoose.models.ExportArchiveReport || mongoose.model('ExportArchiveReport', reportSchema);
