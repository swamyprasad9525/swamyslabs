import { Suspense, useEffect, useRef, useState } from 'react';
import {
  Archive,
  ArrowUpRight,
  Boxes,
  ChevronDown,
  ChevronRight,
  FileText,
  Inbox,
  LayoutDashboard,
  Layers3,
  LogOut,
  MoreHorizontal,
  Menu,
  Plus,
  Tags,
  Users,
  X,
} from 'lucide-react';
import { Helmet } from 'react-helmet-async';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useAdmin } from '../../context/AdminContext';
import './workspace.css';

const NAV_GROUPS = [
  {
    label: 'Export invoicing',
    items: [
      { label: 'Overview', path: '/admin/dashboard', icon: LayoutDashboard, end: true },
      { label: 'Export invoice drafts', path: '/admin/export-drafts', icon: FileText, end: true },
      { label: 'Export archive summary', path: '/admin/export-archive', icon: Archive },
    ],
  },
  { label: 'Business records', items: [
    { label: 'Products', path: '/admin/products', icon: Tags },
    { label: 'Customers', path: '/admin/customers', icon: Users },
  ] },
  {
    label: 'Domestic GST',
    items: [
      { label: 'GST invoices', path: '/admin/invoices', icon: FileText, end: true },
      { label: 'New GST invoice', path: '/admin/invoices/new', icon: Plus, end: true },
    ],
  },
];

const MORE_ITEMS = [
  { label: 'Enquiry pipeline', path: '/admin/crm', icon: Inbox },
  { label: 'Inventory', path: '/admin/inventory', icon: Boxes },
];
const routeMatches = (pathname, { path }) => pathname === path || pathname.startsWith(path + '/');
const focusableSelector = 'a[href], summary, button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

function AdminRouteFallback() {
  return (
    <div className="grid min-h-[42vh] place-items-center" role="status">
      <div className="flex items-center gap-3 text-sm font-semibold text-stone-700">
        <span className="h-5 w-5 animate-spin rounded-full border-2 border-stone-300 border-t-amber-700 motion-reduce:animate-none" aria-hidden="true" />
        Loading workspace…
      </div>
    </div>
  );
}

function SidebarLink({ item, onNavigate, selected }) {
  const Icon = item.icon;
  return (
    <NavLink
      to={item.path}
      end={item.end}
      onClick={onNavigate}
      className={({ isActive }) => [
        'group flex min-h-11 items-center gap-3 rounded-lg border px-3 py-2.5 text-sm font-semibold no-underline transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-300',
        isActive || selected
          ? 'border-amber-200/25 bg-[#ebd6ad] text-[#252d23]'
          : 'border-transparent text-stone-200 hover:bg-white/8 hover:text-white',
      ].join(' ')}
    >
      <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
      <span className="flex-1">{item.label}</span>
      <ChevronRight className="h-3.5 w-3.5 opacity-0 transition-opacity group-hover:opacity-70" aria-hidden="true" />
    </NavLink>
  );
}

export default function AdminLayout() {
  const { logout } = useAdmin();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);
  const drawerRef = useRef(null);
  const menuButtonRef = useRef(null);
  const contentRef = useRef(null);
  const shellRef = useRef(null);
  const activeMoreItem = MORE_ITEMS.find((item) => routeMatches(pathname, item));
  const currentGroup = NAV_GROUPS.find(({ items }) => items.some((item) => routeMatches(pathname, item)));
  const currentItem = activeMoreItem || currentGroup?.items.findLast((item) => routeMatches(pathname, item));
  const sectionLabel = pathname === '/admin/export-drafts/new' ? 'New export invoice draft' : (currentItem?.label || 'Workspace');

  const closeDrawer = (restoreFocus = false) => {
    setMobileOpen(false);
    if (restoreFocus) window.requestAnimationFrame(() => menuButtonRef.current?.focus());
  };

  const finishNavigation = () => {
    if (!mobileOpen) return;
    setMobileOpen(false);
    window.requestAnimationFrame(() => contentRef.current?.focus());
  };

  useEffect(() => {
    if (!mobileOpen) return undefined;

    const desktop = window.matchMedia('(min-width: 768px)');
    if (desktop.matches) return undefined;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const shell = shellRef.current;
    if (shell) shell.inert = true;

    const drawer = drawerRef.current;
    drawer?.querySelector(focusableSelector)?.focus();

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        setMobileOpen(false);
        window.requestAnimationFrame(() => menuButtonRef.current?.focus());
        return;
      }

      if (event.key !== 'Tab' || !drawer) return;
      const focusable = [...drawer.querySelectorAll(focusableSelector)].filter((node) => {
        const closedSection = node.closest('details:not([open])');
        return node.getClientRects().length && (!closedSection || node === closedSection.querySelector('summary'));
      });
      if (!focusable.length) return;

      if (event.shiftKey && document.activeElement === focusable[0]) {
        event.preventDefault();
        focusable.at(-1).focus();
      } else if (!event.shiftKey && document.activeElement === focusable.at(-1)) {
        event.preventDefault();
        focusable[0].focus();
      }
    };
    const handleResize = (event) => {
      if (event.matches) setMobileOpen(false);
    };

    desktop.addEventListener('change', handleResize);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      if (shell) shell.inert = false;
      desktop.removeEventListener('change', handleResize);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [mobileOpen]);

  const handleLogout = () => {
    logout();
    navigate('/admin/login', { replace: true });
  };

  return (
    <div className="admin-shell staff-workspace min-h-screen font-sans">
      <a href="#admin-main-content" className="no-print sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[70] focus:rounded-lg focus:bg-white focus:px-4 focus:py-3">Skip admin navigation</a>
      <Helmet>
        <title>{sectionLabel} | Swamy Slabs Operations</title>
        <meta name="robots" content="noindex, nofollow" />
      </Helmet>
      {mobileOpen && (
        <button
          type="button"
          tabIndex={-1}
          className="no-print fixed inset-0 z-40 h-full w-full cursor-default bg-stone-950/65 backdrop-blur-[2px] md:hidden"
          aria-label="Close admin navigation"
          onClick={() => closeDrawer(true)}
        />
      )}

      <aside
        ref={drawerRef}
        id="admin-navigation"
        aria-label="Admin navigation"
        role={mobileOpen ? 'dialog' : undefined}
        aria-modal={mobileOpen ? true : undefined}
        className={`staff-nav no-print fixed inset-y-0 left-0 z-50 flex w-64 max-w-[calc(100vw-2rem)] flex-col border-r border-[#38443a] text-white shadow-xl transition-transform duration-200 ease-out motion-reduce:transition-none md:visible md:translate-x-0 md:shadow-none ${
          mobileOpen ? 'visible translate-x-0' : 'invisible -translate-x-full'
        }`}
      >
        <div className="flex min-h-20 shrink-0 items-center justify-between gap-2 border-b border-white/12 px-4">
          <Link
            to="/admin/dashboard"
            onClick={finishNavigation}
            className="flex min-h-11 items-center gap-3 rounded-lg text-white no-underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-300"
          >
            <span className="grid size-10 shrink-0 place-items-center rounded-lg border border-[#c5ac81]/55 bg-[#343b2d] text-[#e2c99b]">
              <Layers3 className="size-5" aria-hidden="true" />
            </span>
            <span>
              <span className="staff-display block text-lg leading-tight">Swamy Slabs</span>
              <span className="block text-[10px] font-medium uppercase tracking-[.18em] text-stone-300">Operations</span>
            </span>
          </Link>

          <button
            type="button"
            className="grid size-11 shrink-0 place-items-center rounded-lg text-stone-300 hover:bg-white/10 hover:text-white md:hidden"
            aria-label="Close admin navigation"
            onClick={() => closeDrawer(true)}
          >
            <X className="size-5" aria-hidden="true" />
          </button>
        </div>

        <nav className="flex-1 space-y-6 overflow-y-auto px-3 py-6" aria-label="Primary admin navigation">
          {NAV_GROUPS.map(({ label, items }) => (
            <div key={label}>
              <p className="mb-1.5 px-3 text-[10px] font-bold uppercase tracking-[.16em] text-stone-400">{label}</p>
              <div className="space-y-1">
                {items.map((item) => (
                  <SidebarLink key={item.path} item={item} selected={currentItem === item} onNavigate={finishNavigation} />
                ))}
              </div>
            </div>
          ))}
          <details className="group/more" key={activeMoreItem ? 'active-more-tools' : 'more-tools'} open={activeMoreItem ? true : undefined}>
            <summary className="flex min-h-11 cursor-pointer list-none items-center gap-3 rounded-lg border border-white/15 px-3 text-sm font-semibold text-stone-200 hover:bg-white/8 [&::-webkit-details-marker]:hidden">
              <MoreHorizontal className="size-4 shrink-0" aria-hidden="true" />
              <span className="flex-1">More tools</span>
              <ChevronDown className="size-4 shrink-0 transition-transform group-open/more:rotate-180" aria-hidden="true" />
            </summary>
            <div className="mt-1.5 space-y-1">
              {MORE_ITEMS.map((item) => (
                <SidebarLink key={item.path} item={item} selected={currentItem === item} onNavigate={finishNavigation} />
              ))}
            </div>
          </details>
        </nav>

        <div className="space-y-1 border-t border-white/10 p-3">
          <Link
            to="/"
            target="_blank"
            rel="noreferrer"
            className="flex min-h-11 items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-stone-300 no-underline hover:bg-white/8 hover:text-white"
          >
            <ArrowUpRight className="size-4" aria-hidden="true" />
            <span>Public website</span>
            <span className="sr-only"> (opens in a new tab)</span>
          </Link>
          <button
            type="button"
            onClick={handleLogout}
            className="flex min-h-11 w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm font-semibold text-stone-200 hover:bg-white/8 hover:text-white"
          >
            <LogOut className="size-4" aria-hidden="true" />
            Sign out
          </button>
        </div>
      </aside>

      <div ref={shellRef} className="admin-shell__main min-h-screen md:pl-64">
        <header className="no-print sticky top-0 z-30 flex min-h-16 items-center justify-between gap-3 border-b border-[#e4ded2] bg-[#fffdfa]/95 px-4 backdrop-blur sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <button
              ref={menuButtonRef}
              type="button"
              className="grid size-11 shrink-0 place-items-center rounded-lg border border-stone-300 text-stone-700 hover:bg-stone-100 md:hidden"
              aria-label="Open admin navigation"
              aria-controls="admin-navigation"
              aria-expanded={mobileOpen}
              onClick={() => setMobileOpen(true)}
            >
              <Menu className="size-5" aria-hidden="true" />
            </button>
            <nav aria-label="Breadcrumb" className="flex min-w-0 items-center gap-2 text-sm">
              <Link to="/admin/dashboard" className="hidden shrink-0 font-medium text-stone-600 no-underline hover:underline sm:inline">Workspace</Link>
              <ChevronRight aria-hidden="true" className="hidden size-3 shrink-0 text-stone-500 sm:block" />
              <span aria-current="page" className="truncate font-semibold text-stone-950">{sectionLabel}</span>
            </nav>
          </div>

          <span className="flex shrink-0 items-center gap-2 rounded-md border border-[#e3ded4] bg-white px-2.5 py-1.5 text-xs font-semibold text-stone-700">
            <span className="size-1.5 rounded-full bg-[#4c6b54]" aria-hidden="true" />
            <span className="hidden min-[380px]:inline">Staff workspace</span><span className="min-[380px]:hidden">Staff</span>
          </span>
        </header>

        <main ref={contentRef} id="admin-main-content" tabIndex={-1} className="admin-shell__content min-w-0 p-4 outline-none sm:p-6 lg:p-8">
          <Suspense fallback={<AdminRouteFallback />}>
            <Outlet />
          </Suspense>
        </main>
      </div>
    </div>
  );
}
