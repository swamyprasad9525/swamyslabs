import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import { ArrowLeft, ArrowRight, Eye, EyeOff, Layers3, LockKeyhole } from 'lucide-react';
import { useAdmin } from '../../context/AdminContext';

export default function AdminLoginPage() {
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const { login } = useAdmin();
  const navigate = useNavigate();
  const location = useLocation();

  const from = location.state?.from?.pathname || '/admin';

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError('');
    setLoading(true);
    try {
      await login(password);
      navigate(from, { replace: true });
    } catch (err) {
      setError(err.message || 'Login failed. Check your password.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="grid min-h-screen bg-[#f5f3ef] font-sans text-[#23291f] lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      <Helmet>
        <title>Staff sign-in | Swamy Slabs Operations</title>
        <meta name="robots" content="noindex, nofollow" />
      </Helmet>
      <section className="relative isolate grid min-h-36 content-between gap-5 overflow-hidden bg-[#222d25] px-6 py-6 text-[#fffdf8] sm:px-10 lg:min-h-screen lg:gap-8 lg:px-14 lg:py-12">
        <div className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_top_right,#475643_0%,transparent_66%)]" aria-hidden="true" />
        <div className="flex items-center gap-3">
          <span className="grid size-11 place-items-center rounded-lg border border-[#c5ac81]/65 bg-[#343b2d] text-[#e2c99b]">
            <Layers3 className="size-5" aria-hidden="true" />
          </span>
          <div>
            <p className="font-semibold tracking-tight">Swamy Slabs</p>
            <p className="text-[11px] uppercase tracking-[.17em] text-[#e1c69a]">Operations</p>
          </div>
        </div>
        <div className="hidden max-w-xl lg:block">
          <p className="text-[11px] font-semibold uppercase tracking-[.21em] text-[#e1c69a]">Staff workspace</p>
          <p className="mt-4 max-w-[14ch] text-5xl font-semibold leading-none tracking-tight xl:text-6xl">Sales and operations.</p>
          <p className="mt-5 max-w-sm text-sm leading-relaxed text-[#e8e7df]">Manage enquiries, buyer records, stock and domestic GST invoicing.</p>
        </div>
        <Link to="/" className="inline-flex w-fit items-center gap-2 rounded text-sm font-medium text-[#f3e6cb] no-underline hover:underline focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-amber-200">
          <ArrowLeft className="size-4" aria-hidden="true" /> Back to the website
        </Link>
      </section>

      <section className="grid place-items-center px-4 py-9 sm:px-10 sm:py-14" aria-labelledby="staff-sign-in-heading">
        <div className="w-full max-w-md rounded-xl border border-[#e4dfd4] bg-white p-6 shadow-[0_8px_36px_rgba(48,38,26,.07)] sm:p-9">
          <span className="grid size-11 place-items-center rounded-lg border border-[#e7dfcc] bg-[#f7f3e8] text-[#6a542e]">
            <LockKeyhole className="size-5" aria-hidden="true" />
          </span>
          <h1 id="staff-sign-in-heading" className="mt-4 text-3xl font-semibold tracking-tight">Staff sign-in</h1>
          <p className="mt-2 text-sm leading-relaxed text-stone-600">Use your admin password to continue to the operations workspace.</p>

          <form onSubmit={handleSubmit} className="mt-7 space-y-4">
            <div>
              <label htmlFor="admin-password" className="mb-2 block text-sm font-semibold">Admin password</label>
              <div className="relative">
                <input
                  id="admin-password"
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  required
                  autoComplete="current-password"
                  aria-describedby={error ? 'admin-sign-in-error' : undefined}
                  className="min-h-12 w-full rounded-lg border border-stone-300 bg-[#fcfbf8] py-2.5 pl-3.5 pr-12 text-sm text-stone-950 outline-none transition-colors focus:border-[#866b41] focus:ring-2 focus:ring-[#d6c6a7]"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((visible) => !visible)}
                  className="absolute inset-y-0 right-0 grid w-12 place-items-center rounded-r-lg text-stone-600 hover:text-stone-950 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[#866b41]"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff className="size-[18px]" aria-hidden="true" /> : <Eye className="size-[18px]" aria-hidden="true" />}
                </button>
              </div>
            </div>

            {error && <p id="admin-sign-in-error" className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-900" role="alert">{error}</p>}

            <button
              id="admin-login-btn"
              type="submit"
              disabled={loading}
              className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-lg bg-[#2a3b30] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#3b5142] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#866b41] disabled:cursor-wait disabled:opacity-65"
            >
              {loading ? 'Signing in…' : 'Sign in to workspace'}
              {!loading && <ArrowRight className="size-4" aria-hidden="true" />}
            </button>
          </form>
        </div>
      </section>
    </main>
  );
}
