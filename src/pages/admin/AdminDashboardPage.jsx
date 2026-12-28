import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Archive,
  ArrowRight,
  ArrowUpRight,
  CalendarRange,
  ChevronDown,
  Download,
  FilePlus2,
  Files,
  LockKeyhole,
  RefreshCw,
  Tags,
} from 'lucide-react';
import { useAdmin } from '../../context/AdminContext';
import { archiveMonthCsv, archiveMonthIndex, formatArchiveMonth, getArchiveAxis, getArchivePeriod, readArchiveDashboard } from './archiveDashboardData';
import './invoiceDashboard.css';
import { LiveBusinessOverview } from './BusinessRecordsPanels.jsx';

const ARCHIVE_API = '/api/admin/export-drafts/archive-summary';
const REPORTS_PATH = '/admin/export-archive';
const DRAFTS_PATH = '/admin/export-drafts';
const GST_PATH = '/admin/invoices';
const NUMBER = new Intl.NumberFormat('en-IN');

function MaterialChart({ families }) {
  const peak = Math.max(1, ...families.map(({ mentions }) => mentions));
  return (
    <section className="overview-panel material-report" aria-labelledby="archive-material-chart">
      <header className="report-card-heading">
        <div>
          <p className="report-eyebrow"><Tags size={15} aria-hidden="true" /> Material reference</p>
          <h3 id="archive-material-chart">Most-mentioned materials</h3>
        </div>
        <span className="report-panel-label">All time</span>
      </header>
      <p className="report-description">Workbook mentions by material family, not items sold. This chart isn’t filtered by year.</p>
      {families.length ? (
        <ol className="material-report__list">
          {families.map(({ material, mentions }, index) => (
            <li key={material}>
              <div>
                <span className="material-report__rank" aria-hidden="true">{String(index + 1).padStart(2, '0')}</span>
                <span className="material-report__name">{material}</span>
                <strong>{NUMBER.format(mentions)}</strong>
              </div>
              <span className="material-report__track" aria-hidden="true">
                <span style={{ width: `${(mentions / peak) * 100}%` }} />
              </span>
            </li>
          ))}
        </ol>
      ) : <p className="report-empty-message">No material mention counts are available.</p>}
    </section>
  );
}

function downloadMonthCsv(period) {
  const url = URL.createObjectURL(new Blob([archiveMonthCsv(period.rows)], { type: 'text/csv;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = `swamy-invoice-archive-${period.year || 'all-years'}.csv`;
  document.body.append(link);
  try { link.click(); }
  finally {
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}

function MonthlyChart({ documents }) {
  const [selection, setSelection] = useState('');
  const period = getArchivePeriod(documents, selection);
  const firstIndex = archiveMonthIndex(period.start);
  const peak = Math.max(0, ...period.rows.map(({ count }) => count));
  const ticks = getArchiveAxis(peak);
  const axisMax = ticks.at(-1);
  const reportsHaveData = period.rows.length > 0;

  return (
    <section className="overview-panel monthly-report" aria-labelledby="archive-month-chart">
      <header className="report-card-heading">
        <div>
          <p className="report-eyebrow"><CalendarRange size={15} aria-hidden="true" /> Archive activity</p>
          <h3 id="archive-month-chart">Documents by month</h3>
        </div>
        {reportsHaveData && (
          <label className="report-period">
            <span>Calendar year</span>
            <select value={period.year} onChange={(event) => setSelection(event.target.value)}>
              <option value="">All years</option>
              {period.years.map((year) => <option key={year} value={year}>{year}</option>)}
            </select>
          </label>
        )}
      </header>
      <p className="report-description">Historical local tax invoices and export-format documents. This is not a sales or shipment report.</p>
      {reportsHaveData ? (
        <>
          <dl className="monthly-report__measures" aria-live="polite">
            <div><dt>Dated documents · {period.year || 'all years'}</dt><dd>{NUMBER.format(period.total)}</dd></div>
            <div><dt>Months reported</dt><dd>{NUMBER.format(period.rows.length)}</dd></div>
          </dl>
          <div className="monthly-report__plot" aria-hidden="true">
            <div className="monthly-report__axis">
              {ticks.map((tick) => (
                <span key={tick} style={{ bottom: `${(tick / axisMax) * 100}%` }}>{NUMBER.format(tick)}</span>
              ))}
            </div>
            <div className="monthly-report__graph">
              {ticks.map((tick) => <i key={tick} style={{ bottom: `${(tick / axisMax) * 100}%` }} />)}
              <div className="monthly-report__bars" style={{ '--period-months': period.monthCount }}>
                {period.rows.map(({ month, count }) => (
                  <span
                    key={month}
                    className={`monthly-report__bar${count === 0 ? ' monthly-report__bar--zero' : ''}${count > 0 && count === peak ? ' monthly-report__bar--peak' : ''}`}
                    title={`${formatArchiveMonth(month)}: ${NUMBER.format(count)}`}
                    style={{ height: count === 0 ? 3 : `${(count / axisMax) * 100}%`, gridColumn: archiveMonthIndex(month) - firstIndex + 1, gridRow: 1 }}
                  />
                ))}
              </div>
              <div className="monthly-report__time">
                <span>{formatArchiveMonth(period.start, true)}</span>
                {period.start !== period.end && <span>{formatArchiveMonth(period.end, true)}</span>}
              </div>
            </div>
          </div>
          <p className="monthly-report__note"><span aria-hidden="true" /> Blank months are unreported, not zero.</p>
          <footer className="monthly-report__bottom">
            <details className="monthly-report__data">
              <summary>View monthly counts <ChevronDown size={15} aria-hidden="true" /></summary>
              <div className="staff-scroll monthly-report__table" tabIndex={0} role="region" aria-label="Scrollable monthly count table">
                <table>
                  <caption className="sr-only">Invoice archive documents by month · {period.year || 'all years'}</caption>
                  <thead><tr><th scope="col">Month</th><th scope="col">Documents</th></tr></thead>
                  <tbody>
                    {period.rows.map(({ month, count }) => (
                      <tr key={month}><th scope="row">{formatArchiveMonth(month)}</th><td>{NUMBER.format(count)}</td></tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </details>
            <button type="button" className="report-download" onClick={() => downloadMonthCsv(period)}>
              <Download size={16} aria-hidden="true" /> Download monthly CSV
            </button>
          </footer>
        </>
      ) : (
        <div className="report-empty-message">
          <strong>No monthly report yet.</strong>
          <p>Set up a private report to see dated archive documents here.</p>
        </div>
      )}
    </section>
  );
}

function QuickActions() {
  return (
    <section aria-labelledby="staff-quick-actions">
      <header className="overview-section-heading">
        <p className="report-eyebrow">Daily work</p>
        <h2 id="staff-quick-actions" className="staff-display">Quick invoice actions</h2>
      </header>
      <div className="overview-shortcuts">
        <div className="overview-panel overview-shortcut">
          <span className="overview-shortcut__icon" aria-hidden="true"><FilePlus2 size={22} /></span>
          <div>
            <h3>Domestic GST invoices</h3>
            <p>Create a domestic GST invoice or open the existing register.</p>
            <div className="overview-shortcut__actions">
              <Link to={`${GST_PATH}/new`} className="staff-primary">Create domestic GST invoice <ArrowRight size={16} aria-hidden="true" /></Link>
              <Link to={GST_PATH} className="staff-secondary">View GST invoices</Link>
            </div>
          </div>
        </div>
        <div className="overview-panel overview-shortcut">
          <span className="overview-shortcut__icon" aria-hidden="true"><Files size={22} /></span>
          <div>
            <h3>Export invoice drafts</h3>
            <p>Prepare an export-format draft for review before issuing anything.</p>
            <div className="overview-shortcut__actions">
              <Link to={`${DRAFTS_PATH}/new`} className="staff-primary">Create export invoice draft <ArrowRight size={16} aria-hidden="true" /></Link>
              <Link to={DRAFTS_PATH} className="staff-secondary">View saved drafts</Link>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

export default function AdminDashboardPage() {
  const { authFetch } = useAdmin();
  const [archive, setArchive] = useState(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    async function loadArchive() {
      try {
        const response = await authFetch(ARCHIVE_API, { signal: controller.signal });
        if (response.status === 401 || controller.signal.aborted) return;
        if (!response.ok) throw new Error('Archive status is unavailable');
        const data = readArchiveDashboard(await response.json());
        if (!data) throw new Error('No valid archive data');
        if (!controller.signal.aborted) setArchive(data);
      } catch {
        if (!controller.signal.aborted) setFailed(true);
      }
    }
    loadArchive();
    return () => controller.abort();
  }, [authFetch, attempt]);

  return (
    <div className="invoice-overview">
      <header className="invoice-overview__mast">
        <p className="report-eyebrow">Swamy Slabs · Staff workspace</p>
        <h1 className="staff-display">Staff overview</h1>
        <p className="staff-description">Review the invoice archive and start domestic GST invoices or export drafts.</p>
      </header>

      <LiveBusinessOverview />

      <section aria-labelledby="historic-archive">
        <header className="overview-section-heading overview-section-heading--row">
          <div>
            <p className="report-eyebrow"><LockKeyhole size={14} aria-hidden="true" /> Private staff report</p>
            <h2 id="historic-archive" className="staff-display">Invoice archive</h2>
          </div>
          <Link to={REPORTS_PATH} className="staff-secondary">
            <Archive size={17} aria-hidden="true" /> {archive && !archive.documentsByMonth.length ? 'Set up reports' : 'Archive reports'} <ArrowUpRight size={15} aria-hidden="true" />
          </Link>
        </header>
        {archive ? (
          <div className="overview-charts">
            <MonthlyChart documents={archive.documentsByMonth} />
            <MaterialChart families={archive.families} />
          </div>
        ) : failed ? (
          <div className="overview-panel overview-status" role="alert">
            <div><strong>Archive data is unavailable.</strong><p>You can still create and edit invoices and drafts below.</p></div>
            <button type="button" className="staff-secondary" onClick={() => { setFailed(false); setAttempt((value) => value + 1); }}>
              <RefreshCw size={16} aria-hidden="true" /> Retry archive
            </button>
          </div>
        ) : <div className="overview-panel overview-status" role="status">Loading archive summary…</div>}
      </section>

      <QuickActions />
    </div>
  );
}
