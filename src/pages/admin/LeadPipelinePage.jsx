import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight, CalendarDays, ChevronRight, Filter, Inbox, MapPin, RefreshCw, Search, SlidersHorizontal } from 'lucide-react';
import { useAdmin } from '../../context/AdminContext';
import WorkspacePageHeading from '../../components/admin/WorkspacePageHeading';
import {
  formatCrmDate,
  labelLeadSource,
  LEAD_SOURCE_LABELS,
  LEAD_STAGES,
  LEAD_STAGE_STYLES,
  normalizeCountMap,
  parseAdminJsonResponse,
} from '../../lib/crm';

const EMPTY_FILTERS = Object.freeze({ search: '', source: '', from: '', to: '' });
const PAGE_SIZE = 20;

function leadContext(lead) {
  const material = lead.materialContext?.stoneName;
  const application = lead.project?.application || lead.materialContext?.application;
  const location = lead.project?.location;
  return material || application || location || 'General project enquiry';
}

function leadArea(lead) {
  const requiredArea = Number(lead.estimatorContext?.requiredAreaSqFt);
  if (Number.isFinite(requiredArea) && requiredArea > 0) return `${requiredArea.toLocaleString('en-IN')} sq ft planned`;
  return lead.project?.enteredArea || '';
}

function LeadCard({ lead }) {
  const name = lead.contact?.name || 'Unnamed contact';
  const company = lead.contact?.company;
  const area = leadArea(lead);

  return (
    <Link
      to={`/admin/crm/${lead._id}`}
      className="group block min-h-0 rounded-lg border border-stone-200 bg-white p-3.5 text-left no-underline shadow-sm transition hover:-translate-y-0.5 hover:border-stone-300 hover:shadow-md"
    >
      <div className="flex items-start justify-between gap-3">
        <span className="rounded-md bg-stone-100 px-2 py-1 font-mono text-[10px] font-bold text-stone-700">
          {lead.leadNumber || 'Lead'}
        </span>
        <ChevronRight className="h-4 w-4 shrink-0 text-stone-300 transition group-hover:translate-x-0.5 group-hover:text-stone-600" aria-hidden="true" />
      </div>
      <h3 className="mt-3 truncate text-sm font-black text-stone-950">{name}</h3>
      {company && <p className="mt-0.5 truncate text-xs font-medium text-stone-500">{company}</p>}

      <div className="mt-3 border-t border-stone-100 pt-3">
        <p className="line-clamp-2 text-xs font-semibold leading-5 text-stone-700">{leadContext(lead)}</p>
        {area && <p className="mt-1 text-[11px] text-stone-500">{area}</p>}
      </div>

      <div className="mt-3 flex items-end justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate text-[10px] font-bold uppercase tracking-[0.1em] text-amber-700">{labelLeadSource(lead.source)}</p>
          <p className="mt-1 text-[11px] text-stone-500">{formatCrmDate(lead.createdAt)}</p>
        </div>
        {lead.project?.location && (
          <MapPin className="h-3.5 w-3.5 shrink-0 text-stone-400" aria-label="Project location recorded" />
        )}
      </div>
    </Link>
  );
}

function PipelineColumn({ stage, leads, total, loading, focused, onOpen }) {
  return (
    <section className="min-w-0 rounded-xl border border-[#e4ded2] bg-[#eeebe2]" aria-labelledby={`stage-${stage.value}`}>
      <div className="flex items-center justify-between gap-3 border-b border-[#e4ded2] px-3.5 py-3">
        <h2 id={`stage-${stage.value}`} className="text-xs font-black uppercase tracking-[0.1em] text-stone-800">{stage.label}</h2>
        <span className={`rounded-full border px-2 py-0.5 text-[10px] font-black tabular-nums ${LEAD_STAGE_STYLES[stage.value]}`}>
          {total}
        </span>
      </div>
      <div className={focused ? "grid gap-2.5 p-2.5 min-[560px]:grid-cols-2 xl:grid-cols-3" : "staff-scroll max-h-[62vh] min-h-32 space-y-2.5 overflow-y-auto p-2.5"}>
        {loading ? (
          Array.from({ length: 3 }, (_, index) => (
            <div key={index} className="h-36 animate-pulse rounded-lg border border-stone-200 bg-white" />
          ))
        ) : leads.length > 0 ? (
          leads.map((lead) => <LeadCard key={lead._id} lead={lead} />)
        ) : (
          <div className="col-span-full grid min-h-32 place-items-center rounded-lg border border-dashed border-stone-300 bg-white/60 px-4 text-center">
            <p className="text-xs font-semibold text-stone-500">No matching leads</p>
          </div>
        )}
      </div>
      {!focused && !loading && total > leads.length && (
        <div className="flex flex-wrap items-center justify-between gap-1 border-t border-[#e4ded2] px-3 text-xs">
          <span className="text-stone-600">Showing newest {leads.length} of {total}</span>
          <button type="button" onClick={onOpen} className="min-h-11 font-semibold text-[#6c4d25] hover:underline">View all</button>
        </div>
      )}
    </section>
  );
}

export default function LeadPipelinePage() {
  const { authFetch, logout } = useAdmin();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const stageParam = params.get('stage');
  const focusedStage = LEAD_STAGES.find(({ value }) => value === stageParam);
  const requestedPage = Number(params.get('page'));
  const stagePage = focusedStage && Number.isSafeInteger(requestedPage) && requestedPage > 0 ? requestedPage : 1;
  const [draftFilters, setDraftFilters] = useState(EMPTY_FILTERS);
  const [filters, setFilters] = useState(EMPTY_FILTERS);
  const [columns, setColumns] = useState({});
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadPipeline = useCallback(async (signal) => {
    setLoading(true);
    setError('');
    try {
      const commonParams = new URLSearchParams();
      if (filters.search) commonParams.set('search', filters.search);
      if (filters.source) commonParams.set('source', filters.source);
      if (filters.from) commonParams.set('from', filters.from);
      if (filters.to) commonParams.set('to', filters.to);

      const stagesToLoad = focusedStage ? [focusedStage] : LEAD_STAGES;
      const requests = stagesToLoad.map(({ value }) => {
        const query = new URLSearchParams(commonParams);
        query.set('stage', value);
        query.set('page', String(stagePage));
        query.set('limit', String(PAGE_SIZE));
        return authFetch(`/api/admin/leads?${query.toString()}`, { signal });
      });
      requests.push(authFetch('/api/admin/leads/summary', { signal }));

      const responses = await Promise.all(requests);
      if (signal?.aborted) return;
      if (responses.some((response) => response.status === 401)) {
        logout();
        navigate('/admin/login', { replace: true });
        return;
      }

      const payloads = await Promise.all(
        responses.map((response) => parseAdminJsonResponse(response, 'Unable to load CRM leads.')),
      );
      const nextColumns = Object.fromEntries(
        stagesToLoad.map(({ value }, index) => [value, {
          leads: Array.isArray(payloads[index]?.leads) ? payloads[index].leads : [],
          total: Number(payloads[index]?.total) || 0,
        }]),
      );
      if (!signal?.aborted) {
        setColumns(nextColumns);
        setSummary(payloads.at(-1)?.summary || null);
      }
    } catch (requestError) {
      if (!signal?.aborted) setError(requestError.message || 'Unable to load CRM leads.');
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, [authFetch, filters, focusedStage, stagePage, logout, navigate]);

  useEffect(() => {
    const request = new AbortController();
    loadPipeline(request.signal);
    return () => request.abort();
  }, [loadPipeline]);

  const filteredTotal = useMemo(
    () => LEAD_STAGES.reduce((sum, { value }) => sum + (columns[value]?.total || 0), 0),
    [columns],
  );
  const allStageCounts = useMemo(() => normalizeCountMap(summary?.byStage), [summary?.byStage]);
  const hasFilters = Object.values(filters).some(Boolean);
  const currentTotal = focusedStage ? columns[focusedStage.value]?.total || 0 : filteredTotal;
  const pageCount = Math.max(1, Math.ceil(currentTotal / PAGE_SIZE));
  const selectStage = (stage, page = 1) => {
    const next = new URLSearchParams(params);
    if (stage) next.set('stage', stage);
    else next.delete('stage');
    if (stage && page > 1) next.set('page', String(page));
    else next.delete('page');
    setParams(next);
  };

  const submitFilters = (event) => {
    event.preventDefault();
    if (stagePage > 1) selectStage(focusedStage?.value);
    setFilters({
      search: draftFilters.search.trim(),
      source: draftFilters.source,
      from: draftFilters.from,
      to: draftFilters.to,
    });
  };

  const resetFilters = () => {
    if (stagePage > 1) selectStage(focusedStage?.value);
    setDraftFilters(EMPTY_FILTERS);
    setFilters(EMPTY_FILTERS);
  };

  const updateDraft = (key) => (event) => {
    setDraftFilters((current) => ({ ...current, [key]: event.target.value }));
  };

  return (
    <div className="mx-auto w-full max-w-[1600px]">
      <div className="mb-5">
        <WorkspacePageHeading
          label="Sales · enquiries"
          title="CRM Pipeline"
          description="Review buyer requests by stage. Open an enquiry to record follow-up or move it to the next stage."
          icon={Inbox}
          actions={<>
            <span className="rounded-md border border-[#e4ded2] bg-[#fffdfa] px-3 py-2 text-xs font-semibold text-stone-700">
              {loading ? 'Loading records…' : hasFilters || focusedStage ? `${currentTotal} matching` : `${Number(summary?.total) || filteredTotal} total`}
            </span>
            <button type="button" onClick={() => loadPipeline()} disabled={loading} className="staff-secondary">
              <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" /> Refresh
            </button>
          </>}
        />
      </div>

      <form onSubmit={submitFilters} className="staff-panel mb-5 rounded-xl border border-stone-200 bg-white p-4 shadow-sm">
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)_auto] xl:items-end">
          <label className="block min-w-0">
            <span className="mb-1.5 flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.12em] text-stone-500">
              <Search className="h-3.5 w-3.5" /> Search
            </span>
            <input
              type="search"
              value={draftFilters.search}
              onChange={updateDraft('search')}
              maxLength={120}
              placeholder="Lead, contact, company, stone or location"
              className="staff-field min-h-11 w-full rounded-lg border border-stone-300 bg-white px-3 text-sm text-stone-900 outline-none transition placeholder:text-stone-400 focus:border-amber-600 focus:ring-2 focus:ring-amber-600/15"
            />
          </label>
          <label className="block min-w-0">
            <span className="mb-1.5 flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.12em] text-stone-500">
              <Filter className="h-3.5 w-3.5" /> Source
            </span>
            <select
              value={draftFilters.source}
              onChange={updateDraft('source')}
              className="staff-field min-h-11 w-full rounded-lg border border-stone-300 bg-white px-3 text-sm text-stone-900 outline-none transition focus:border-amber-600 focus:ring-2 focus:ring-amber-600/15"
            >
              <option value="">All sources</option>
              {Object.entries(LEAD_SOURCE_LABELS).map(([value, label]) => (
                <option key={value} value={value}>{label}</option>
              ))}
            </select>
          </label>
          <label className="block min-w-0">
            <span className="mb-1.5 flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.12em] text-stone-500">
              <CalendarDays className="h-3.5 w-3.5" /> From
            </span>
            <input
              type="date"
              value={draftFilters.from}
              onChange={updateDraft('from')}
              className="staff-field min-h-11 w-full rounded-lg border border-stone-300 bg-white px-3 text-sm text-stone-900 outline-none transition focus:border-amber-600 focus:ring-2 focus:ring-amber-600/15"
            />
          </label>
          <label className="block min-w-0">
            <span className="mb-1.5 flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.12em] text-stone-500">
              <CalendarDays className="h-3.5 w-3.5" /> To
            </span>
            <input
              type="date"
              value={draftFilters.to}
              onChange={updateDraft('to')}
              className="staff-field min-h-11 w-full rounded-lg border border-stone-300 bg-white px-3 text-sm text-stone-900 outline-none transition focus:border-amber-600 focus:ring-2 focus:ring-amber-600/15"
            />
          </label>
          <div className="flex gap-2 sm:col-span-2 xl:col-span-1">
            <button type="submit" className="staff-primary flex-1">
              <SlidersHorizontal className="h-4 w-4" /> Apply
            </button>
            <button type="button" onClick={resetFilters} className="staff-secondary">
              Reset
            </button>
          </div>
        </div>
      </form>

      {error && (
        <div className="mb-5 flex flex-col gap-3 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800 sm:flex-row sm:items-center sm:justify-between" role="alert">
          <span>{error}</span>
          <button type="button" onClick={() => loadPipeline()} className="shrink-0 rounded-lg bg-rose-800 px-4 py-2 text-xs font-bold text-white">Try again</button>
        </div>
      )}

      <div className="mb-3 flex flex-wrap gap-2" aria-label="Pipeline stage view">
        {[{ value: '', label: 'All stages' }, ...LEAD_STAGES].map(({ value, label }) => (
          <button type="button" key={value} onClick={() => selectStage(value)} aria-pressed={(focusedStage?.value || '') === value}
            className={`min-h-11 rounded-lg border px-3 text-xs font-semibold transition ${(focusedStage?.value || '') === value ? 'border-[#5e7364] bg-[#e4ece4] text-[#243e2e]' : 'border-[#e4ded2] bg-[#fffdfa] text-stone-700 hover:bg-[#f3f0e7]'}`}>
            {label}
          </button>
        ))}
      </div>

      {focusedStage ? (
        <>
          <PipelineColumn stage={focusedStage} focused loading={loading} leads={columns[focusedStage.value]?.leads || []}
            total={loading && !columns[focusedStage.value] ? allStageCounts[focusedStage.value] || 0 : currentTotal} />
          {!loading && (pageCount > 1 || stagePage > 1) && (
            <nav aria-label="Enquiry pages" className="mt-3 flex flex-wrap items-center gap-2">
              <button type="button" className="staff-secondary" disabled={stagePage <= 1} onClick={() => selectStage(focusedStage.value, stagePage - 1)}><ArrowLeft className="size-4" aria-hidden="true" /> Previous</button>
              <span className="px-2 text-xs font-semibold text-stone-700">Page {stagePage} of {pageCount}</span>
              <button type="button" className="staff-secondary" disabled={stagePage >= pageCount} onClick={() => selectStage(focusedStage.value, stagePage + 1)}>Next <ArrowRight className="size-4" aria-hidden="true" /></button>
            </nav>
          )}
        </>
      ) : (
        <>
          <div className="staff-scroll overflow-x-auto overscroll-x-contain rounded-xl" aria-label="Lead pipeline columns" tabIndex={0}>
            <div className="grid min-w-[1080px] grid-cols-5 gap-3 pb-3">
              {LEAD_STAGES.map((stage) => (
                <PipelineColumn key={stage.value} stage={stage} leads={columns[stage.value]?.leads || []}
                  total={loading && !columns[stage.value] ? allStageCounts[stage.value] || 0 : columns[stage.value]?.total || 0}
                  loading={loading} onOpen={() => selectStage(stage.value)} />
              ))}
            </div>
          </div>
          <p className="mt-1 text-xs text-stone-600 xl:hidden">Choose a stage above for a single-column view, or scroll across the board.</p>
        </>
      )}
    </div>
  );
}
