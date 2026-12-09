import { useEffect, useState } from 'react';
import { useAdmin } from './AdminContext';

export default function useInvoiceSeller(enabled = true) {
  const { authFetch } = useAdmin();
  const [seller, setSeller] = useState(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (!enabled) return undefined;
    const abort = new AbortController();
    (async () => {
      try {
        const response = await authFetch('/api/invoices/seller-profile', { signal: abort.signal });
        if (response.status === 401) return;
        if (!response.ok) throw new Error('Could not read the seller profile.');
        const data = await response.json();
        if (!data.seller?.name || !data.seller?.gstin || !data.seller?.address || !data.seller?.stateCode) throw new Error('Incomplete seller profile.');
        if (!abort.signal.aborted) setSeller(data.seller);
      } catch {
        if (!abort.signal.aborted) setFailed(true);
      }
    })();
    return () => abort.abort();
  }, [authFetch, enabled, attempt]);
  return { seller, failed, retry: () => { setFailed(false); setAttempt(n => n + 1); } };
}
