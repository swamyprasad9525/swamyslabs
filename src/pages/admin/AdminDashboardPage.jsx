import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  ArrowUpRight,
  Boxes,
  ClipboardList,
  Clock3,
  FileText,
  Inbox,
  MessageSquareText,
  RefreshCw,
  UsersRound,
} from 'lucide-react';
import { useAdmin } from '../../context/AdminContext';
import {
  formatCrmDate,
  labelLeadSource,
  labelLeadStage,
  LEAD_STAGES,
  LEAD_STAGE_STYLES,
  normalizeCountMap,
  parseAdminJsonResponse,
} from '../../lib/crm';

const SALES_QUEUE = [
  { stage: 'NEW', label: 'New enquiries', icon: Inbox, hint: 'Open new requests and check the material and destination.' },
  { stage: 'CONTACTED', label: 'Contacted', icon: MessageSquareText, hint: 'Review active conversations and record the next follow-up.' },
  { stage: 'READY_FOR_QUOTATION', label: 'Ready for quotation', icon: ClipboardList, hint: 'Review the specification before preparing a quote.' },
];
const WORKSPACE_LINKS = [
  { label: 'Customers', description: 'Keep buyer and company records organised.', href: '/admin/customers', icon: UsersRound },
  { label: 'Inventory', description: 'Review stock records and material batches.', href: '/admin/inventory', icon: Boxes },
  { label: 'Domestic GST invoices', description: 'Manage Indian GST records separately from export enquiries.', href: '/admin/invoices', icon: FileText },
];
const CARD = 'staff-panel min-w-0 overflow-hidden rounded-xl border border-[#e4dfd4] bg-white shadow-[0_3px_16px_rgba(48,38,26,0.04)]';
const FOCUS = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#866b41]';

function DashboardSkeleton() {
  return (
    <div className="space-y-5" role="status">
      <span className="sr-only">Loading enquiry and customer records…</span>
      <div className="grid gap-3 md:grid-cols-3" aria-hidden="true">
        {[0, 1, 2].map((key) => <div key={key} className={`${CARD} h-36 animate-pulse motion-reduce:animate-none`} />)}
      </div>
      <div aria-hidden="true" className={`${CARD} h-72 animate-pulse motion-reduce:animate-none`} />
    </div>
  );
}

function SalesQueueCard({ item, count }) {
  const Icon = item.icon;
  return (
    <Link to={`/admin/crm?stage=${item.stage}`} className={`${CARD} ${FOCUS} group flex flex-col justify-between gap-4 p-4 text-stone-950 no-underline transition-colors hover:border-[#c2a775] hover:bg-[#fdfcf9] sm:p-5`}>
      <div className="flex min-w-0 items-center justify-between gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-lg border border-[#e7dfcc] bg-[#f7f3e8] text-[#6a542e]">
          <Icon aria-hidden="true" className="size-[18px]" />
        </span>
        <span className="text-3xl font-semibold tabular-nums tracking-tight">{count}</span>
      </div>
      <div>
        <h3 className="flex items-center justify-between gap-2 text-sm font-bold">
          {item.label}
          <ArrowUpRight className="size-4 shrink-0 text-[#806d4d]" aria-hidden="true" />
        </h3>
        <p className="mt-1 text-xs leading-relaxed text-stone-600">{item.hint}</p>
      </div>
    </Link>
  );
}

function EnquiryRow({ lead }) {
  const primary = lead.contact?.company || lead.contact?.name || lead.leadNumber || 'Unnamed enquiry';
  const detail = [lead.contact?.company ? lead.contact?.name : null, lead.leadNumber].filter((value) => value && value !== primary).join(' · ');
  const date = lead.updatedAt || lead.createdAt;

  return (
    <li className="border-t border-stone-100">
      <Link
        to={`/admin/crm/${lead._id}`}
        className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-x-3 gap-y-2 px-4 py-4 text-left no-underline transition hover:bg-stone-50 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[#866b41] sm:px-5 xl:grid-cols-[minmax(0,1fr)_minmax(7.25rem,auto)_auto] xl:items-center"
      >
        <span className="min-w-0">
          <span className="block break-words text-sm font-semibold text-stone-950">{primary}</span>
          {detail && <span className="mt-0.5 block break-words text-xs text-stone-600">{detail}</span>}
        </span>
        <span className={`row-start-2 w-fit rounded-full border px-2.5 py-1 text-[11px] font-semibold xl:col-start-2 xl:row-start-1 ${LEAD_STAGE_STYLES[lead.stage] || LEAD_STAGE_STYLES.LOST}`}>
          {labelLeadStage(lead.stage)}
        </span>
        <span className="col-start-2 row-span-2 row-start-1 self-center text-right text-xs leading-5 text-stone-600 xl:col-start-3 xl:row-span-1">
          <span className="block">{labelLeadSource(lead.source)}</span>
          <span className="block whitespace-nowrap text-[11px]">{formatCrmDate(date)}</span>
        </span>
      </Link>
    </li>
  );
}

export default function AdminDashboardPage() {
  const { authFetch, logout } = useAdmin();
  const navigate = useNavigate();
  const [dashboard, setDashboard] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [lastRefreshed, setLastRefreshed] = useState(null);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const response = await authFetch('/api/admin/crm/dashboard');
      if (response.status === 401) {
        logout();
        navigate('/admin/login', { replace: true });
        return;
      }
      setDashboard(await parseAdminJsonResponse(response, 'Unable to load the sales overview.'));
      setLastRefreshed(new Date());
    } catch (requestError) {
      setError(requestError.message || 'Unable to load the sales overview.');
    } finally {
      setLoading(false);
    }
  }, [authFetch, logout, navigate]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const stages = useMemo(() => normalizeCountMap(dashboard?.byStage), [dashboard?.byStage]);
  const sources = useMemo(() => normalizeCountMap(dashboard?.bySource), [dashboard?.bySource]);
  const recent = Array.isArray(dashboard?.recentLeads) ? dashboard.recentLeads : [];
  const stageMax = Math.max(1, ...LEAD_STAGES.map(({ value }) => stages[value] || 0));
  const activeSources = Object.entries(sources)
    .filter(([, count]) => count > 0)
    .sort(([, a], [, b]) => b - a);
  const totalLeads = dashboard?.metrics?.totalLeads ?? 0;
  const customerCount = dashboard?.metrics?.customers ?? 0;

  return (
    <div className="mx-auto w-full max-w-[1440px] space-y-6 sm:space-y-8">
      <section className="relative isolate overflow-hidden rounded-xl border border-[#303c32] bg-[#222d25] p-5 text-[#fffdf8] sm:p-7 lg:p-8" aria-labelledby="sales-overview-title">
        <div className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_top_right,#475643_0%,transparent_64%)]" aria-hidden="true" />
        <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[.21em] text-[#e1c69a]">Swamy Slabs Operations</p>
            <h1 id="sales-overview-title" className="staff-display mt-2 text-[2.05rem] sm:text-[2.9rem]">Sales overview</h1>
            <p className="mt-2 max-w-xl text-sm leading-relaxed text-[#e8e7df]">Review incoming enquiries, follow up with buyers and see which requests are ready to quote.</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={loadDashboard}
              disabled={loading}
              className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-white/35 px-3.5 text-sm font-semibold text-[#fffdf8] transition hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-200 disabled:cursor-not-allowed disabled:opacity-65"
            >
              <RefreshCw aria-hidden="true" className={`size-4 ${loading ? 'animate-spin motion-reduce:animate-none' : ''}`} />
              Refresh
            </button>
            <Link
              to="/admin/crm"
              className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-[#ead6ad] px-3.5 text-sm font-bold text-[#282117] no-underline transition hover:bg-[#f8e7c2] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-200"
            >
              Open enquiry pipeline <ArrowRight aria-hidden="true" className="size-4" />
            </Link>
          </div>
        </div>
      </section>

      {error && !dashboard ? (
        <div className="rounded-xl border border-rose-200 bg-rose-50 p-5 text-sm text-rose-900" role="alert">
          <p className="font-semibold">Sales overview unavailable</p>
          <p className="mt-1">{error}</p>
          <button type="button" onClick={loadDashboard} className="mt-3 min-h-11 rounded-lg bg-rose-800 px-4 font-semibold text-white">Try again</button>
        </div>
      ) : loading && !dashboard ? (
        <DashboardSkeleton />
      ) : (
        <>
          {error && (
            <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900" role="alert">
              The latest refresh failed. Showing the last loaded figures. {error}
            </div>
          )}
          <section aria-labelledby="sales-queue-heading">
            <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
              <h2 id="sales-queue-heading" className="text-lg font-bold tracking-tight">Enquiry queue</h2>
              {lastRefreshed && <p className="flex items-center gap-1.5 text-xs text-stone-600" aria-live="polite"><Clock3 className="size-3.5" aria-hidden="true" /> Updated {formatCrmDate(lastRefreshed, { includeTime: true })}</p>}
            </div>
            <div className="grid gap-3 md:grid-cols-3">
              {SALES_QUEUE.map((item) => <SalesQueueCard item={item} count={stages[item.stage] ?? 0} key={item.stage} />)}
            </div>
          </section>

          <div className="grid gap-5 xl:grid-cols-[minmax(0,1.55fr)_minmax(17rem,1fr)]">
            <section className={CARD} aria-labelledby="recent-enquiries-heading">
              <div className="flex flex-wrap items-start justify-between gap-3 p-4 sm:p-5">
                <div>
                  <h2 id="recent-enquiries-heading" className="text-lg font-bold tracking-tight">Recent enquiries</h2>
                  <p className="mt-1 text-sm text-stone-600">The most recently updated records.</p>
                </div>
                <Link to="/admin/crm" className={`rounded text-sm font-semibold text-[#67522d] hover:underline ${FOCUS}`}>View pipeline <span aria-hidden="true">↗</span></Link>
              </div>
              {recent.length ? (
                <ul aria-label="Most recently updated enquiries">
                  {recent.map((lead) => <EnquiryRow lead={lead} key={lead._id} />)}
                </ul>
              ) : (
                <div className="border-t border-stone-100 px-5 py-12 text-center">
                  <Inbox className="mx-auto size-6 text-[#806d4d]" aria-hidden="true" />
                  <p className="mt-3 font-semibold">No enquiries yet</p>
                  <p className="mt-1 text-sm text-stone-600">New requests will appear after they have been saved to the CRM.</p>
                </div>
              )}
            </section>

            <section className={`${CARD} p-4 sm:p-5`} aria-labelledby="stage-heading">
              <h2 id="stage-heading" className="text-lg font-bold tracking-tight">Pipeline by stage</h2>
              <p className="mt-1 text-sm text-stone-600">{totalLeads} total enquiries · {customerCount} customer records</p>
              <ul className="mt-5 grid gap-4">
                {LEAD_STAGES.map(({ value, label }) => {
                  const count = stages[value] || 0;
                  return (
                    <li key={value} className="space-y-1.5">
                      <div className="flex items-center justify-between gap-3 text-sm">
                        <span className="text-stone-700">{label}</span>
                        <span className="font-semibold tabular-nums">{count}</span>
                      </div>
                      <div aria-hidden="true" className="h-1.5 overflow-hidden rounded-full bg-stone-100">
                        <div className="h-full rounded-full bg-[#657d68]" style={{ width: `${(count / stageMax) * 100}%` }} />
                      </div>
                    </li>
                  );
                })}
              </ul>
            </section>
          </div>

          <section className={`${CARD} p-4 sm:p-5`} aria-labelledby="lead-sources-heading">
            <h2 id="lead-sources-heading" className="text-lg font-bold tracking-tight">Enquiries by source</h2>
            <p className="mt-1 text-sm text-stone-600">Sources recorded on CRM enquiries, not website visits.</p>
            {activeSources.length ? (
              <ul className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {activeSources.map(([source, count]) => (
                  <li key={source} className="flex items-center justify-between gap-3 rounded-md border border-stone-200 bg-[#fcfbf8] px-3 py-2.5 text-sm">
                    <span className="text-stone-700">{labelLeadSource(source)}</span>
                    <span className="font-semibold tabular-nums">{count}</span>
                  </li>
                ))}
              </ul>
            ) : <p className="mt-4 text-sm text-stone-600">No enquiry sources have been recorded.</p>}
          </section>
        </>
      )}

      <section aria-labelledby="workspace-links-heading">
        <h2 id="workspace-links-heading" className="mb-3 text-lg font-bold tracking-tight">Business records</h2>
        <div className="grid gap-3 lg:grid-cols-3">
          {WORKSPACE_LINKS.map(({ label, description, href, icon }) => {
            const Icon = icon;
            return <Link key={href} to={href} className={`${CARD} ${FOCUS} flex items-start gap-3 p-4 text-stone-950 no-underline transition-colors hover:border-[#c2a775]`}>
              <Icon className="mt-0.5 size-5 shrink-0 text-[#806d4d]" aria-hidden="true" />
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-bold">{label}</span>
                <span className="mt-1 block text-xs leading-relaxed text-stone-600">{description}</span>
              </span>
              <ArrowUpRight className="size-4 shrink-0 text-[#806d4d]" aria-hidden="true" />
            </Link>;
          })}
        </div>
      </section>
    </div>
  );
}
