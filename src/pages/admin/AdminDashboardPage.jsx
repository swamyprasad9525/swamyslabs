import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Archive,
  ArrowRight,
  ArrowUpRight,
  CalendarRange,
  ChevronDown,
  FilePlus2,
  Files,
  LockKeyhole,
  RefreshCw,
  Tags,
} from 'lucide-react';
import { useAdmin } from '../../context/AdminContext';
import { archiveMonthIndex, formatArchiveMonth, readArchiveDashboard } from './archiveDashboardData';
import './invoiceDashboard.css';

const ARCHIVE_API = '/api/admin/export-drafts/archive-summary';
const DRAFTS_PATH = '/admin/export-drafts';
const NUMBER = new Intl.NumberFormat('en-IN');

function Stat({ label, value }) {
  if (value === null) return null;
  return (
    <div className="invoice-dashboard__stat">
      <dt>{label}</dt>
      <dd>{NUMBER.format(value)}</dd>
    </div>
  );
}

function MaterialChart({ families }) {
  const peak = Math.max(1, ...families.map(({ mentions }) => mentions));
  return (
    <section className="staff-panel invoice-dashboard__chart" aria-labelledby="archive-material-chart">
      <div className="invoice-dashboard__chart-heading">
        <span className="staff-page-mark" aria-hidden="true"><Tags size={18} /></span>
        <div>
          <h3 id="archive-material-chart">Most-mentioned materials</h3>
          <p>Workbook mentions by material family, not items sold.</p>
        </div>
      </div>
      {families.length ? (
        <ol className="invoice-dashboard__materials">
          {families.map(({ material, mentions }) => (
            <li key={material}>
              <div><span>{material}</span><strong>{NUMBER.format(mentions)}</strong></div>
              <span className="invoice-dashboard__material-track" aria-hidden="true">
                <span style={{ width: `${(mentions / peak) * 100}%` }} />
              </span>
            </li>
          ))}
        </ol>
      ) : <p className="invoice-dashboard__empty">No material counts are available.</p>}
    </section>
  );
}

function MonthlyChart({ documents, docsDated }) {
  const peak = Math.max(1, ...documents.map(({ count }) => count));
  const first = documents[0]?.month;
  const last = documents.at(-1)?.month;
  const firstMonthIndex = archiveMonthIndex(first);
  const monthColumns = documents.length ? archiveMonthIndex(last) - firstMonthIndex + 1 : 0;
  return (
    <section className="staff-panel invoice-dashboard__chart" aria-labelledby="archive-month-chart">
      <div className="invoice-dashboard__chart-heading">
        <span className="staff-page-mark" aria-hidden="true"><CalendarRange size={18} /></span>
        <div>
          <h3 id="archive-month-chart">Documents by month</h3>
          <p>Dated local tax-invoice and export-format records, not sales or shipments.</p>
        </div>
      </div>
      {documents.length ? (
        <>
          <div className="invoice-dashboard__month-plot" aria-hidden="true">
            <div className="invoice-dashboard__month-bars" style={{ '--month-count': monthColumns }}>
              {documents.map(({ month, count }) => (
                <span key={month} className="invoice-dashboard__month-bar"
                  title={`${formatArchiveMonth(month)}: ${NUMBER.format(count)}`}
                  style={{ height: count ? `${(count / peak) * 100}%` : 0, gridColumn: archiveMonthIndex(month) - firstMonthIndex + 1, gridRow: 1 }}
                />
              ))}
            </div>
            <div className="invoice-dashboard__month-caption">
              <span>{formatArchiveMonth(first, true)}</span>
              {first !== last && <span>{formatArchiveMonth(last, true)}</span>}
            </div>
          </div>
          <p className="invoice-dashboard__month-note">
            {docsDated !== null && <strong>{NUMBER.format(docsDated)} dated {docsDated === 1 ? 'document' : 'documents'}. </strong>}
            Blank months are unreported. Ambiguous dates and duplicate documents are excluded.
          </p>
          <details className="invoice-dashboard__month-data">
            <summary>View monthly counts <ChevronDown size={16} aria-hidden="true" /></summary>
            <div className="staff-scroll invoice-dashboard__month-table" tabIndex={0} role="region" aria-label="Scrollable monthly count table">
              <table>
                <caption className="sr-only">Archive documents by month</caption>
                <thead><tr><th scope="col">Month</th><th scope="col">Documents</th></tr></thead>
                <tbody>
                  {documents.map(({ month, count }) => (
                    <tr key={month}><th scope="row">{formatArchiveMonth(month)}</th><td>{NUMBER.format(count)}</td></tr>
                  ))}
                </tbody>
              </table>
            </div>
          </details>
        </>
      ) : <p className="invoice-dashboard__empty">No monthly counts are available.</p>}
    </section>
  );
}

function ExportActions() {
  return (
    <section className="invoice-dashboard__hero" aria-labelledby="invoice-workspace-title">
      <div className="invoice-dashboard__hero-copy">
        <p className="invoice-dashboard__eyebrow"><span aria-hidden="true" /> Swamy Slabs · Staff workspace</p>
        <h1 id="invoice-workspace-title" className="staff-display">Export invoice workspace</h1>
        <p className="invoice-dashboard__intro">Enter the shipment details, save your progress, and review the draft in your export invoice layout.</p>
        <div className="invoice-dashboard__actions">
          <Link to={`${DRAFTS_PATH}/new`} className="invoice-dashboard__create">
            <FilePlus2 size={19} aria-hidden="true" />
            Create export invoice draft
            <ArrowRight className="invoice-dashboard__create-arrow" size={17} aria-hidden="true" />
          </Link>
          <Link to={DRAFTS_PATH} className="invoice-dashboard__drafts">
            <Files size={17} aria-hidden="true" />
            View saved drafts
          </Link>
        </div>
      </div>
      <div className="invoice-dashboard__paper" aria-hidden="true">
        <span className="invoice-dashboard__leaf invoice-dashboard__leaf--back" />
        <div className="invoice-dashboard__leaf invoice-dashboard__leaf--front">
          <FilePlus2 size={31} strokeWidth={1.45} />
          <span className="invoice-dashboard__paper-rule" />
          <span className="invoice-dashboard__paper-rule invoice-dashboard__paper-rule--short" />
          <span className="invoice-dashboard__paper-divider" />
          <span className="invoice-dashboard__paper-rule invoice-dashboard__paper-rule--long" />
          <span className="invoice-dashboard__paper-rule invoice-dashboard__paper-rule--short" />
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
    <div className="invoice-dashboard">
      <ExportActions />
      <section aria-labelledby="historic-archive">
        <header className="invoice-dashboard__archive-heading">
          <div>
            <p className="staff-section-label">Historical reference</p>
            <h2 id="historic-archive" className="staff-display">Export archive at a glance</h2>
            <p className="staff-description">A summary of the supplied legacy records. These documents are separate from new export drafts.</p>
          </div>
          <Link to="/admin/export-archive" className="staff-secondary"><Archive size={17} aria-hidden="true" /> Archive details <ArrowUpRight size={15} aria-hidden="true" /></Link>
        </header>
        {archive ? (
          <>
            <dl className="invoice-dashboard__stats">
              <Stat label="Workbooks reviewed" value={archive.workbooksReviewed} />
              <Stat label={archive.pdfsReviewed === 1 ? 'PDF reviewed' : 'PDFs reviewed'} value={archive.pdfsReviewed} />
              <Stat label="Temporary files skipped" value={archive.officeFilesSkipped} />
            </dl>
            <div className="invoice-dashboard__charts">
              <MonthlyChart documents={archive.documentsByMonth} docsDated={archive.docsDated} />
              <MaterialChart families={archive.families} />
            </div>
          </>
        ) : failed ? (
          <div className="staff-panel invoice-dashboard__empty-state" role="alert">
            <div><strong>Archive data is unavailable.</strong><p>You can still create and edit export drafts.</p></div>
            <button type="button" className="staff-secondary" onClick={() => { setFailed(false); setAttempt((value) => value + 1); }}>
              <RefreshCw size={16} aria-hidden="true" /> Retry archive
            </button>
          </div>
        ) : <div className="staff-panel invoice-dashboard__empty-state" role="status">Loading archive summary…</div>}
        <p className="invoice-dashboard__privacy"><LockKeyhole size={15} aria-hidden="true" /> Staff only. No buyer details or commercial values are shown here.</p>
      </section>
    </div>
  );
}
