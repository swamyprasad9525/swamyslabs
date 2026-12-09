import React, { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { useAdmin } from '../../context/AdminContext';
import InvoicePrint from '../../components/admin/InvoicePrint';
import { ArrowLeft, Printer, Download, AlertCircle } from 'lucide-react';
import { motion } from 'framer-motion';

export default function InvoiceViewPage() {
  const { id } = useParams();
  const { authFetch, logout } = useAdmin();

  const [invoice, setInvoice]     = useState(null);
  const [loading, setLoading]     = useState(true);
  const [error, setError]         = useState('');
  const [dlLoading, setDlLoading] = useState(false);
  const [downloadError, setDownloadError] = useState('');

  useEffect(() => {
    (async () => {
      try {
        const res = await authFetch(`/api/invoices/${id}`);
        if (res.status === 401) { logout(); return; }
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Invoice not found');
        setInvoice(data.invoice);
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    })();
  }, [id, authFetch, logout]);

  const downloadExcel = async () => {
    if (!invoice) return;
    setDlLoading(true);
    setDownloadError('');
    try {
      const res = await authFetch(`/api/invoices/${id}/excel`);
      if (res.status === 401) return;
      if (!res.ok) { throw new Error('Export failed'); }
      const blob = await res.blob();
      const url  = URL.createObjectURL(blob);
      const a    = document.createElement('a');
      a.href     = url;
      a.download = `Invoice_${(invoice.invoiceNumber || id).replace(/\//g, '-')}.xlsx`;
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      setDownloadError('Could not download Excel. Try again.');
    } finally {
      setDlLoading(false);
    }
  };

  return (
    <div className="gst-invoice-view mx-auto w-full max-w-5xl pb-8">
      {/* Action Toolbar */}
      <div className="staff-panel no-print sticky top-16 z-20 border p-3 sm:p-4">
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
          
          <Link
            to="/admin/invoices"
            className="text-stone-600 hover:text-stone-950 text-xs font-bold transition flex items-center gap-1.5 no-underline"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to Invoices</span>
          </Link>

          {invoice && (
            <div className="flex flex-wrap items-center gap-2">
              <button
                id="download-excel-btn"
                onClick={downloadExcel}
                disabled={dlLoading}
                className="staff-secondary"
              >
                {dlLoading ? (
                  <>⏳ Exporting…</>
                ) : (
                  <>
                    <Download className="w-4 h-4" />
                    <span>Download Excel</span>
                  </>
                )}
              </button>

              <button
                id="print-invoice-btn"
                onClick={() => window.print()}
                className="staff-primary"
              >
                <Printer className="w-4 h-4" aria-hidden="true" />
                <span>Print Invoice</span>
              </button>
            </div>
          )}

        </div>
      </div>

      {/* Content View */}
      <div className="mt-4">
        {downloadError && <p className="no-print mb-3 rounded-md border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800" role="alert">{downloadError}</p>}
        {loading && (
          <div className="no-print bg-white rounded-2xl p-20 border border-stone-200 text-center text-stone-500 font-bold animate-pulse space-y-3">
            <div className="w-10 h-10 border-4 border-amber-400 border-t-transparent rounded-full animate-spin mx-auto" />
            <div>Loading invoice document details…</div>
          </div>
        )}

        {error && (
          <div role="alert" className="no-print bg-rose-50 text-rose-700 p-5 rounded-2xl border border-rose-200 text-xs font-bold flex items-center gap-2">
            <AlertCircle className="w-5 h-5 text-rose-600" />
            <span>{error}</span>
          </div>
        )}

        {invoice && (
          <motion.div
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            className="staff-document-frame staff-panel staff-scroll overflow-x-auto border border-stone-300 p-2 sm:p-5" role="region" aria-label="Invoice document" tabIndex={0}
          >
            <InvoicePrint invoice={invoice} />
          </motion.div>
        )}
      </div>
    </div>
  );
}
