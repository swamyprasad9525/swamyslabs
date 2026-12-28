import Invoice from '../models/Invoice.js';
import { activeInvoiceFilter } from '../services/businessRecords.js';
import Counter from '../models/Counter.js';
import { SELLER } from '../constants/seller.js';
import {
  getFY,
  counterKey,
  deriveTaxType,
  amountInWords,
  computeTotals,
} from '../utils/invoiceHelpers.js';
import { buildGstInvoiceWorkbook } from '../utils/gstInvoiceWorkbook.js';
import mongoose from 'mongoose';
import { escapeRegex } from '../utils/security.js';
import { parseInvoiceListQuery, validateInvoiceInput } from '../utils/validation.js';

// ─────────────────────────────────────────────────────────────────────────────
// POST /api/invoices  — create a new invoice
// ─────────────────────────────────────────────────────────────────────────────
export async function createInvoice(req, res) {
  try {
    const validation = validateInvoiceInput(req.body);
    if (validation.error) return res.status(400).json({ error: validation.error });
    const {
      invoiceDate = new Date(),
      copyType,
      supplyType,
      subType,
      docType,
      transactionType,
      poNumber,
      transportMode,
      vehicleNumber,
      placeOfSupply,
      placeOfSupplyStateCode,
      dispatchFrom,
      buyer,
      consignee,
      shipToDetails,
      lineItems,
      packing,
      transportation,
      partB,
      taxRate = 18,
      notes,
    } = req.body;

    // Validation
    if (!buyer || !buyer.name) return res.status(400).json({ error: 'Buyer name is required.' });
    if (!consignee || !consignee.name) return res.status(400).json({ error: 'Consignee name is required.' });
    if (!lineItems || lineItems.length === 0) return res.status(400).json({ error: 'At least one line item is required.' });

    // 1. Invoice numbering — atomic counter per FY unless client provides custom number
    let invoiceNumber = req.body.invoiceNumber;
    if (!invoiceNumber || invoiceNumber === 'auto' || invoiceNumber.trim() === '' || invoiceNumber.includes('(auto)')) {
      const fy = getFY(invoiceDate);
      const key = counterKey(fy);
      const counter = await Counter.findOneAndUpdate(
        { _id: key },
        { $inc: { seq: 1 } },
        { new: true, upsert: true }
      );
      invoiceNumber = `${counter.seq}/${fy}`;
    } else {
      // Validate unique constraint manually or let MongoDB throw index duplicate error
      invoiceNumber = invoiceNumber.trim();
    }

    // 2. Server-side totals (never trust client)
    const { lineItems: computedItems, taxableValue, taxAmount, grandTotal } =
      computeTotals(lineItems, taxRate);

    // 3. Tax type — derived from state codes
    const taxType = deriveTaxType(placeOfSupplyStateCode || buyer.stateCode, SELLER.stateCode);

    // 4. Amount in words
    const words = amountInWords(grandTotal);

    // 5. Snapshot seller info
    const seller = { ...SELLER };

    const invoice = await Invoice.create({
      invoiceNumber,
      invoiceDate,
      copyType: copyType || 'ORIGINAL FOR RECIPIENT',
      supplyType: supplyType || 'Outward',
      subType: subType || 'Supply',
      docType: docType || 'Tax Invoice',
      transactionType: transactionType || 'Regular',
      poNumber,
      transportMode: transportMode || (partB?.mode ? `By ${partB.mode}` : 'By Lorry'),
      vehicleNumber: vehicleNumber || partB?.vehicleNumber || '',
      placeOfSupply,
      placeOfSupplyStateCode,
      seller,
      dispatchFrom,
      buyer,
      consignee,
      shipToDetails,
      lineItems: computedItems,
      packing,
      transportation,
      partB,
      taxableValue,
      taxType,
      taxRate: Number(taxRate),
      taxAmount,
      grandTotal,
      amountInWords: words,
      notes,
      createdBy: req.admin?.role || 'admin',
    });

    res.status(201).json({ success: true, invoice });
  } catch (err) {
    console.error('createInvoice error:', err);
    if (err.code === 11000) {
      return res.status(409).json({ error: 'Invoice number collision — please retry.' });
    }
    res.status(500).json({ error: 'Failed to create invoice.' });
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// GET /api/invoices  — list invoices (paginated + searchable)
// ─────────────────────────────────────────────────────────────────────────────
export async function listInvoices(req, res) {
  try {
    const validation = parseInvoiceListQuery(req.query);
    if (validation.error) return res.status(400).json({ error: validation.error });
    const { page, limit, search, from, to } = validation.value;

    const archived = req.query.archived === 'true';
    const filter = archived ? { archivedAt: { $type: 'date' } } : { ...activeInvoiceFilter };

    if (search) {
      filter.$or = [
        { invoiceNumber: { $regex: escapeRegex(search), $options: 'i' } },
        { 'buyer.name': { $regex: escapeRegex(search), $options: 'i' } },
      ];
    }

    if (from || to) {
      filter.invoiceDate = {};
      if (from) filter.invoiceDate.$gte = new Date(from);
      if (to) filter.invoiceDate.$lte = new Date(to);
    }

    const skip = (page - 1) * limit;
    const [invoices, total] = await Promise.all([
      Invoice.find(filter)
        .sort({ invoiceDate: -1, createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .select('invoiceNumber invoiceDate copyType buyer.name grandTotal taxType archivedAt'),
      Invoice.countDocuments(filter),
    ]);

    res.json({ invoices, total, page, pages: Math.ceil(total / limit) });
  } catch (err) {
    console.error('listInvoices error:', err);
    res.status(500).json({ error: 'Failed to fetch invoices.' });
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// GET /api/invoices/:id  — single invoice
// ─────────────────────────────────────────────────────────────────────────────
export async function getInvoice(req, res) {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ error: 'Invalid invoice ID.' });
    const invoice = await Invoice.findById(req.params.id);
    if (!invoice) return res.status(404).json({ error: 'Invoice not found.' });
    res.json({ invoice });
  } catch (err) {
    console.error('getInvoice error:', err);
    res.status(500).json({ error: 'Failed to fetch invoice.' });
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// GET /api/invoices/:id/excel  — stream Excel download
// ─────────────────────────────────────────────────────────────────────────────
export async function exportInvoiceExcel(req, res) {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ error: 'Invalid invoice ID.' });
    const invoice = await Invoice.findById(req.params.id);
    if (!invoice) return res.status(404).json({ error: 'Invoice not found.' });

    const wb = buildGstInvoiceWorkbook(invoice);

    // ── Stream response ────────────────────────────────────────────────────
    const safeNum = invoice.invoiceNumber.replace(/\//g, '-');
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', `attachment; filename="Invoice_${safeNum}.xlsx"`);
    await wb.xlsx.write(res);
    res.end();
  } catch (err) {
    console.error('exportInvoiceExcel error:', err);
    res.status(500).json({ error: 'Failed to generate Excel.' });
  }
}

// Preserve test invoice numbers and complete records. Only an exact confirmation
// can change archival status, and the operation is reversible.
export async function setInvoiceTestArchive(req, res) {
  try {
    if (!mongoose.isValidObjectId(req.params.id) || typeof req.body?.archived !== 'boolean' ||
        typeof req.body?.invoiceNumber !== 'string' || typeof req.body?.buyerName !== 'string') {
      return res.status(400).json({ error: 'Confirm the exact invoice number and buyer.' });
    }
    const filter = { _id: req.params.id, invoiceNumber: req.body.invoiceNumber, 'buyer.name': req.body.buyerName,
      archivedAt: req.body.archived ? null : { $type: 'date' } };
    const update = req.body.archived ? { $set: { archivedAt: new Date(), archiveReason: 'TEST' } } :
      { $set: { archivedAt: null }, $unset: { archiveReason: '' } };
    const result = await Invoice.updateOne(filter, update);
    if (!result.matchedCount) return res.status(409).json({ error: 'Invoice details or archive status changed. Refresh and try again.' });
    return res.json({ success: true });
  } catch {
    return res.status(500).json({ error: 'Could not update test invoice archive status.' });
  }
}
