import React, { useEffect, useState, useCallback } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAdmin } from '../../context/AdminContext';
import { HistoricalInvoiceRegister } from './BusinessRecordsPanels.jsx';
import WorkspacePageHeading from '../../components/admin/WorkspacePageHeading';
import { 
  FileText, Plus, Search, Calendar, RefreshCw, Eye, Download, 
  IndianRupee, TrendingUp, Layers, AlertCircle
} from 'lucide-react';
import { motion } from 'framer-motion';

const fmt = (n) =>
  Number(n || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const fmtDate = (d) => {
  if (!d) return '';
  const dt = new Date(d);
  return `${String(dt.getDate()).padStart(2, '0')}-${String(dt.getMonth() + 1).padStart(2, '0')}-${dt.getFullYear()}`;
};

export default function InvoiceListPage() {
  const { authFetch, logout } = useAdmin();
  const navigate = useNavigate();

  const [invoices, setInvoices]   = useState([]);
  const [total, setTotal]         = useState(0);
  const [page, setPage]           = useState(1);
  const [pages, setPages]         = useState(1);
  const [filters, setFilters]     = useState({ search: '', from: '', to: '' });
  const [draft, setDraft]         = useState({ search: '', from: '', to: '' });
  const [loading, setLoading]     = useState(false);
  const [error, setError]         = useState('');
  const [dlLoading, setDlLoading] = useState(null);
  const [showArchived, setShowArchived] = useState(false);
  const [archiveTarget, setArchiveTarget] = useState(null);
  const [archiveBusy, setArchiveBusy] = useState(false);
  const [archiveStatus, setArchiveStatus] = useState('');

  const fetchInvoices = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams({ page, limit: 15, archived: String(showArchived) });
      for (const [name, value] of Object.entries(filters)) if (value) params.set(name, value);

      const res = await authFetch(`/api/invoices?${params}`);
      if (res.status === 401) { logout(); return; }
      if (!res.ok) throw new Error('Invoice records could not be loaded');
      const data = await res.json();
      setInvoices(data.invoices || []);
      setTotal(data.total || 0);
      setPages(data.pages || 1);
    } catch {
      setError('Failed to load invoices. Please check connection.');
    } finally {
      setLoading(false);
    }
  }, [authFetch, logout, page, filters, showArchived]);

  useEffect(() => { fetchInvoices(); }, [fetchInvoices]);

  const handleSearch = (e) => {
    e.preventDefault();
    setPage(1);
    setFilters({ ...draft, search: draft.search.trim() });
  };

  const handleReset = () => {
    const empty = { search: '', from: '', to: '' };
    setDraft(empty);
    setFilters(empty);
    setPage(1);
  };

  const downloadExcel = async (id, invoiceNumber) => {
    setDlLoading(id);
    try {
      const res = await authFetch(`/api/invoices/${id}/excel`);
      if (res.status === 401) return;
      if (!res.ok) { throw new Error('Export failed'); }
      const blob = await res.blob();
      const url  = URL.createObjectURL(blob);
      const a    = document.createElement('a');
      a.href     = url;
      a.download = `Invoice_${invoiceNumber.replace(/\//g, '-')}.xlsx`;
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      alert('Failed to download Excel file. Please try again.');
    } finally {
      setDlLoading(null);
    }
  };

  const changeArchive = async () => {
    if (!archiveTarget) return;
    setArchiveBusy(true); setError(''); setArchiveStatus('');
    try {
      const res = await authFetch(`/api/invoices/${archiveTarget._id}/test-archive`, {
        method: 'PATCH',
        body: JSON.stringify({ invoiceNumber: archiveTarget.invoiceNumber, buyerName: archiveTarget.buyer?.name, archived: !showArchived }),
      });
      const result = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(result.error || 'Could not update invoice.');
      setArchiveTarget(null);
      setArchiveStatus(showArchived ? 'Test invoice restored.' : 'Test invoice archived. Original record and number retained.');
      if (page !== 1) setPage(1);
      else await fetchInvoices();
    } catch (error) { setError(error.message); }
    finally { setArchiveBusy(false); }
  };

  // Compute stats on currently loaded page/total
  const totalRevenueOnPage = invoices.reduce((sum, inv) => sum + (Number(inv.grandTotal) || 0), 0);
  const igstCount = invoices.filter(i => i.taxType === 'IGST').length;
  const cgstCount = invoices.filter(i => i.taxType === 'CGST_SGST').length;
  const avgInvoiceValue = invoices.length > 0 ? totalRevenueOnPage / invoices.length : 0;

  return (
    <div className="mx-auto w-full max-w-7xl pb-8">
      <div className="space-y-6">
        <WorkspacePageHeading
          label="Accounting · domestic GST"
          title="GST Invoices Dashboard"
          description="Manage domestic GST invoices. Search records, print a document or download Excel."
          icon={FileText}
          actions={<Link id="new-invoice-btn" to="/admin/invoices/new" className="staff-primary">
            <Plus className="size-4" aria-hidden="true" /> Create New Invoice
          </Link>}
        />

        <HistoricalInvoiceRegister />

        <div className="flex flex-wrap items-center justify-between gap-3"><h2 className="text-lg font-black">{showArchived ? "Archived test invoices" : "Issued GST invoices"}</h2><button type="button" className="staff-secondary" onClick={() => { setPage(1); setShowArchived((value) => !value); setArchiveTarget(null); setArchiveStatus(''); }}>{showArchived ? "Show active invoices" : "View archived test invoices"}</button></div>
        {archiveStatus && <p role="status" className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800">{archiveStatus}</p>}
        {archiveTarget && <section className="staff-panel space-y-3 border border-amber-300 p-4" aria-label="Confirm test invoice archive"><p className="font-bold">{showArchived ? "Restore" : "Archive test invoice"} {archiveTarget.invoiceNumber} — {archiveTarget.buyer?.name}</p><p className="text-sm text-stone-600">{showArchived ? "This will return the invoice to active totals." : "Only archive a confirmed test invoice. This excludes it from active totals without deleting the original or reusing its number."}</p><div className="flex flex-wrap gap-2"><button className="staff-primary" disabled={archiveBusy} onClick={changeArchive}>{showArchived ? "Confirm restore" : "Confirm archive test"}</button><button className="staff-secondary" disabled={archiveBusy} onClick={() => setArchiveTarget(null)}>Cancel</button></div></section>}

        {/* ── KPI METRICS CARDS ─────────────────────────────────────────────── */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 2xl:grid-cols-4">
          
          {/* Tile 1: Total Revenue */}
          <div className="staff-panel flex items-start justify-between gap-2 border border-stone-200 p-4">
            <div>
              <div className="text-[11px] font-bold text-stone-500 uppercase tracking-wider">Value on this page</div>
              <div className="text-xl sm:text-2xl font-black text-stone-900 mt-1 font-mono">
                ₹{fmt(totalRevenueOnPage)}
              </div>
              <div className="text-[10px] text-stone-400 font-medium mt-1">
                From {invoices.length} invoices on page
              </div>
            </div>
            <div className="staff-page-mark">
              <IndianRupee className="w-6 h-6" />
            </div>
          </div>

          {/* Tile 2: Total Invoices */}
          <div className="staff-panel flex items-start justify-between gap-2 border border-stone-200 p-4">
            <div>
              <div className="text-[11px] font-bold text-stone-500 uppercase tracking-wider">Matching invoices</div>
              <div className="text-xl sm:text-2xl font-black text-stone-900 mt-1">
                {total} Records
              </div>
              <div className="mt-1 text-xs text-stone-600">Across all pages of this search</div>
            </div>
            <div className="staff-page-mark">
              <FileText className="w-6 h-6" />
            </div>
          </div>

          {/* Tile 3: Tax Type Breakdown */}
          <div className="staff-panel flex items-start justify-between gap-2 border border-stone-200 p-4">
            <div>
              <div className="text-[11px] font-bold text-stone-500 uppercase tracking-wider">Tax Split (Page)</div>
              <div className="text-sm font-bold text-stone-900 mt-1 flex items-center gap-2">
                <span className="px-2 py-0.5 rounded-md bg-amber-100 text-amber-800 text-xs font-black">
                  {igstCount} IGST
                </span>
                <span className="px-2 py-0.5 rounded-md bg-emerald-100 text-emerald-800 text-xs font-black">
                  {cgstCount} Local
                </span>
              </div>
              <div className="text-[10px] text-stone-400 font-medium mt-1">
                Inter-state vs Intra-state
              </div>
            </div>
            <div className="staff-page-mark">
              <Layers className="w-6 h-6" />
            </div>
          </div>

          {/* Tile 4: Avg Invoice Value */}
          <div className="staff-panel flex items-start justify-between gap-2 border border-stone-200 p-4">
            <div>
              <div className="text-[11px] font-bold text-stone-500 uppercase tracking-wider">Average invoice value</div>
              <div className="text-xl sm:text-2xl font-black text-stone-900 mt-1 font-mono">
                ₹{fmt(avgInvoiceValue)}
              </div>
              <div className="text-[10px] text-stone-400 font-medium mt-1">
                Based on the invoices on this page
              </div>
            </div>
            <div className="staff-page-mark">
              <TrendingUp className="w-6 h-6" />
            </div>
          </div>

        </div>

        {/* ── SEARCH & FILTER TOOLBAR ───────────────────────────────────────── */}
        <form onSubmit={handleSearch} className="staff-panel grid items-end gap-3 border border-stone-200 p-4 sm:grid-cols-2 xl:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)_minmax(0,1fr)_auto]">
          
          {/* Search bar */}
          <div className="min-w-0">
            <label htmlFor="invoice-search" className="mb-1.5 flex items-center gap-1 text-xs font-semibold text-stone-700">
              <Search className="w-3.5 h-3.5 text-stone-400" />
              <span>Search Buyer or Invoice No</span>
            </label>
            <input
              id="invoice-search"
              className="staff-field w-full px-3.5 py-2.5 rounded-xl border border-stone-300 text-xs text-stone-900 focus:outline-none focus:ring-2 focus:ring-amber-500/30 focus:border-amber-500 transition-all font-medium placeholder:text-stone-400"
              placeholder="Buyer name or invoice number"
              value={draft.search}
              onChange={e => setDraft((current) => ({ ...current, search: e.target.value }))}
            />
          </div>

          {/* Date From */}
          <div className="min-w-0">
            <label htmlFor="date-from" className="mb-1.5 flex items-center gap-1 text-xs font-semibold text-stone-700">
              <Calendar className="w-3.5 h-3.5 text-stone-400" />
              <span>From Date</span>
            </label>
            <input
              id="date-from"
              type="date"
              className="staff-field w-full px-3 py-2 rounded-xl border border-stone-300 text-xs text-stone-900 focus:outline-none focus:ring-2 focus:ring-amber-500/30 focus:border-amber-500 transition-all font-medium"
              value={draft.from}
              onChange={e => setDraft((current) => ({ ...current, from: e.target.value }))}
            />
          </div>

          {/* Date To */}
          <div className="min-w-0">
            <label htmlFor="date-to" className="mb-1.5 flex items-center gap-1 text-xs font-semibold text-stone-700">
              <Calendar className="w-3.5 h-3.5 text-stone-400" />
              <span>To Date</span>
            </label>
            <input
              id="date-to"
              type="date"
              className="staff-field w-full px-3 py-2 rounded-xl border border-stone-300 text-xs text-stone-900 focus:outline-none focus:ring-2 focus:ring-amber-500/30 focus:border-amber-500 transition-all font-medium"
              value={draft.to}
              onChange={e => setDraft((current) => ({ ...current, to: e.target.value }))}
            />
          </div>

          {/* Buttons */}
          <div className="flex items-center gap-2">
            <button
              type="submit"
              className="staff-primary"
            >
              <Search className="w-3.5 h-3.5" />
              <span>Filter</span>
            </button>
            <button
              type="button"
              onClick={handleReset}
              className="staff-secondary"
              title="Reset Filters"
            >
              <RefreshCw className="w-3.5 h-3.5 text-stone-500" />
              <span>Reset</span>
            </button>
          </div>

        </form>

        {error && (
          <div role="alert" className="bg-rose-50 border border-rose-200 text-rose-700 p-4 rounded-xl text-xs font-bold flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-rose-600" />
            <span>{error}</span>
          </div>
        )}

        {/* ── TABLE CONTAINER ──────────────────────────────────────────────── */}
        {loading ? (
          <div className="bg-white rounded-2xl border border-stone-200 p-16 text-center text-stone-500 font-bold animate-pulse space-y-3">
            <div className="w-10 h-10 border-4 border-amber-400 border-t-transparent rounded-full animate-spin mx-auto" />
            <div>Loading invoice records…</div>
          </div>
        ) : (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="staff-panel overflow-hidden border border-stone-200"
          >
            <div className="staff-scroll overflow-x-auto" role="region" aria-label="Invoice records" tabIndex={0}>
              <table className="staff-table w-full border-collapse whitespace-nowrap text-left">
                <thead>
                  <tr className="border-b border-[#e4ded2]">
                    <th className="px-5 py-3.5 text-[11px] font-black tracking-wider uppercase">Invoice No</th>
                    <th className="px-5 py-3.5 text-[11px] font-black tracking-wider uppercase">Date</th>
                    <th className="px-5 py-3.5 text-[11px] font-black tracking-wider uppercase">Buyer Name</th>
                    <th className="px-5 py-3.5 text-[11px] font-black tracking-wider uppercase">Copy Type</th>
                    <th className="px-5 py-3.5 text-[11px] font-black tracking-wider uppercase">Tax Type</th>
                    <th className="px-5 py-3.5 text-[11px] font-black tracking-wider uppercase text-right">Grand Total</th>
                    <th className="px-5 py-3.5 text-[11px] font-black tracking-wider uppercase text-center">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100">
                  {invoices.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="px-6 py-16 text-center">
                        <FileText className="w-12 h-12 text-stone-300 mx-auto mb-3" />
                        <div className="text-base font-bold text-stone-700">No Invoices Found</div>
                        <div className="text-xs text-stone-400 mt-1 mb-4">
                          Try adjusting your search criteria or create a new invoice.
                        </div>
                        <Link
                          to="/admin/invoices/new"
                          className="inline-flex items-center gap-1.5 bg-stone-900 text-amber-400 font-bold text-xs px-4 py-2 rounded-xl no-underline hover:bg-stone-800 transition"
                        >
                          <Plus className="w-4 h-4" />
                          <span>Create First Invoice</span>
                        </Link>
                      </td>
                    </tr>
                  ) : (
                    invoices.map(inv => {
                      const buyerName = inv['buyer.name'] || inv.buyer?.name || 'N/A';
                      const initial = buyerName.charAt(0).toUpperCase();

                      return (
                        <tr key={inv._id} className="hover:bg-stone-50/80 transition-colors group">
                          
                          {/* Invoice Number */}
                          <td className="px-5 py-4">
                            <span className="font-extrabold text-xs text-stone-900 font-mono bg-stone-100 px-2.5 py-1 rounded-lg border border-stone-200">
                              {inv.invoiceNumber}
                            </span>
                          </td>

                          {/* Date */}
                          <td className="px-5 py-4 text-xs font-semibold text-stone-600">
                            {fmtDate(inv.invoiceDate)}
                          </td>

                          {/* Buyer */}
                          <td className="px-5 py-4">
                            <div className="flex items-center gap-2.5">
                              <div className="w-7 h-7 rounded-full bg-stone-900 text-amber-400 font-black text-xs flex items-center justify-center flex-shrink-0">
                                {initial}
                              </div>
                              <span className="text-xs font-bold text-stone-900 truncate max-w-[200px]">
                                {buyerName}
                              </span>
                            </div>
                          </td>

                          {/* Copy Type */}
                          <td className="px-5 py-4 text-xs text-stone-500 font-medium">
                            {(inv.copyType || 'ORIGINAL').split(' ')[0]}
                          </td>

                          {/* Tax Type */}
                          <td className="px-5 py-4">
                            <span className={`inline-flex items-center px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-wider ${
                              inv.taxType === 'IGST'
                                ? 'bg-amber-100 text-amber-900 border border-amber-200'
                                : 'bg-emerald-100 text-emerald-900 border border-emerald-200'
                            }`}>
                              {inv.taxType}
                            </span>
                          </td>

                          {/* Grand Total */}
                          <td className="px-5 py-4 text-xs font-black font-mono text-stone-900 text-right">
                            ₹{fmt(inv.grandTotal)}
                          </td>

                          {/* Actions */}
                          <td className="px-5 py-4">
                            <div className="flex items-center justify-center gap-2">
                              <button
                                id={`view-${inv._id}`}
                                onClick={() => navigate(`/admin/invoices/${inv._id}`)}
                                className="bg-white border border-stone-300 hover:border-stone-400 hover:bg-stone-100 text-stone-800 px-3 py-1.5 rounded-lg text-xs font-bold transition-all shadow-sm flex items-center gap-1 cursor-pointer"
                                title="View & Print Invoice"
                              >
                                <Eye className="w-3.5 h-3.5 text-stone-600" />
                                <span>View</span>
                              </button>

                              <button
                                id={`excel-${inv._id}`}
                                disabled={dlLoading === inv._id}
                                onClick={() => downloadExcel(inv._id, inv.invoiceNumber)}
                                className="bg-emerald-50 border border-emerald-200 hover:bg-emerald-100 text-emerald-800 px-3 py-1.5 rounded-lg text-xs font-bold transition-all shadow-sm flex items-center gap-1 cursor-pointer disabled:opacity-50"
                                title="Download Excel (.xlsx)"
                              >
                                {dlLoading === inv._id ? (
                                  <span className="animate-spin text-xs">⏳</span>
                                ) : (
                                  <Download className="w-3.5 h-3.5 text-emerald-700" />
                                )}
                                <span>Excel</span>
                              </button>
                              <button type="button" onClick={() => setArchiveTarget(inv)} disabled={archiveBusy} className="staff-secondary text-xs">{showArchived ? "Restore" : "Archive test"}</button>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            {/* Pagination */}
            {pages > 1 && (
              <div className="flex justify-center items-center gap-2 p-4 border-t border-stone-100 bg-stone-50">
                {Array.from({ length: pages }, (_, i) => i + 1).map(p => (
                  <button
                    key={p}
                    onClick={() => setPage(p)}
                    className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                      p === page
                        ? 'bg-stone-950 text-amber-400 shadow-md font-black'
                        : 'bg-white border border-stone-300 text-stone-700 hover:bg-stone-100'
                    }`}
                  >
                    {p}
                  </button>
                ))}
              </div>
            )}
          </motion.div>
        )}

      </div>
    </div>
  );
}
