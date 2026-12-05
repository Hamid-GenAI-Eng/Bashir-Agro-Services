import React, { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/contexts/ToastContext';
import { loginSchema } from '@/lib/validators';

export const LoginPage: React.FC = () => {
  const { login } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const from = (location.state as { from?: { pathname?: string } } | null)?.from?.pathname || '/dashboard';

  const [identity, setIdentity] = useState('hamid@agricommerce.pk');
  const [password, setPassword] = useState('••••••••••••');
  const [rememberMe, setRememberMe] = useState(true);
  const [showPassword, setShowPassword] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    const parsed = loginSchema.safeParse({ identity, password, rememberMe });
    if (!parsed.success) {
      setErrorMsg(parsed.error.issues[0]?.message || 'Please check your credentials');
      return;
    }
    try {
      setSubmitting(true);
      await login(parsed.data.identity, parsed.data.password, parsed.data.rememberMe);
      showToast(`Welcome back, ${parsed.data.identity}!`, 'success');
      navigate(from, { replace: true });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to sign in');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen grid grid-cols-1 lg:grid-cols-12 bg-light-background">
      {/* Left Brand Panel (Deep Forest Navy + Farmland Photography) */}
      <aside className="relative overflow-hidden hidden lg:flex lg:col-span-5 bg-light-sidebar text-light-on-sidebar p-10 xl:p-12 flex-col justify-between border-r border-light-on-sidebar/10">
        <img
          src="/assets/login-bg-left.jpg"
          alt="Pakistani wheat farmland at sunrise"
          style={{ opacity: 0.72 }}
          className="absolute inset-0 w-full h-full object-cover pointer-events-none"
        />
        <div
          style={{
            background:
              'linear-gradient(180deg, rgba(18, 52, 59, 0.72) 0%, rgba(18, 52, 59, 0.56) 45%, rgba(18, 52, 59, 0.88) 100%)',
          }}
          className="absolute inset-0 pointer-events-none"
          aria-hidden="true"
        />

        {/* Brand Header */}
        <div className="relative z-10 flex items-center gap-3">
          <div className="bg-white rounded-md px-2 py-1 flex items-center justify-center shrink-0 shadow-sm">
            <img
              src="/assets/logo.png"
              alt="Bashir Agro Services"
              className="h-8 w-auto object-contain"
            />
          </div>
          <div className="flex flex-col">
            <span
              data-design-text-token="headline-sm"
              className="font-headline text-headline-sm text-light-on-sidebar leading-tight"
            >
              Agriculture Business
            </span>
            <span
              data-design-text-token="label-sm"
              className="font-label text-label-sm text-light-sidebar-muted"
            >
              Management System
            </span>
          </div>
        </div>

        {/* Core Philosophy & Operational Pillars */}
        <div className="relative z-10 flex flex-col gap-8 max-w-md">
          <div className="flex flex-col gap-3">
            <h1
              data-design-text-token="display-lg"
              className="font-display text-display-lg text-light-on-sidebar text-balance"
            >
              Business made simple.
            </h1>
            <p
              data-design-text-token="body-lg"
              className="font-body text-body-lg text-light-sidebar-muted text-pretty"
            >
              Stock, Sales, Khata and Aarat — all in one place. Built for Pakistani agricultural
              merchants and commission agents.
            </p>
          </div>

          <div className="flex flex-col gap-4 pt-6 border-t border-light-on-sidebar/15">
            <div className="flex items-start gap-3.5">
              <div className="w-9 h-9 rounded bg-light-on-sidebar/10 text-primary-95 flex items-center justify-center shrink-0 mt-0.5">
                <span className="material-symbols-outlined text-[20px]">storefront</span>
              </div>
              <div className="flex flex-col gap-0.5">
                <span
                  data-design-text-token="headline-sm"
                  className="font-headline text-headline-sm text-light-on-sidebar"
                >
                  Agriculture Store
                </span>
                <span
                  data-design-text-token="body-sm"
                  className="font-body text-body-sm text-light-sidebar-muted"
                >
                  Manage seeds, pesticides, fertilizers, stock alerts, and retail Khata.
                </span>
              </div>
            </div>

            <div className="flex items-start gap-3.5">
              <div className="w-9 h-9 rounded bg-light-on-sidebar/10 text-harvest-amber flex items-center justify-center shrink-0 mt-0.5">
                <span className="material-symbols-outlined text-[20px]">agriculture</span>
              </div>
              <div className="flex flex-col gap-0.5">
                <span
                  data-design-text-token="headline-sm"
                  className="font-headline text-headline-sm text-light-on-sidebar"
                >
                  Aarat &amp; Commodity Trading
                </span>
                <span
                  data-design-text-token="body-sm"
                  className="font-body text-body-sm text-light-sidebar-muted"
                >
                  Track farmer purchases, commodity stock, wholesale dispatch, and balances.
                </span>
              </div>
            </div>

            <div className="flex items-start gap-3.5">
              <div className="w-9 h-9 rounded bg-light-on-sidebar/10 text-secondary-95 flex items-center justify-center shrink-0 mt-0.5">
                <span className="material-symbols-outlined text-[20px]">account_balance_wallet</span>
              </div>
              <div className="flex flex-col gap-0.5">
                <span
                  data-design-text-token="headline-sm"
                  className="font-headline text-headline-sm text-light-on-sidebar"
                >
                  Unified PKR Ledger
                </span>
                <span
                  data-design-text-token="body-sm"
                  className="font-body text-body-sm text-light-sidebar-muted"
                >
                  Instant visibility into cash in hand, receivables, and supplier payables.
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Footer Note */}
        <div className="relative z-10 flex items-center justify-between gap-3 pt-6 border-t border-light-on-sidebar/15">
          <span
            data-design-text-token="label-md"
            className="font-label text-label-md text-light-sidebar-muted"
          >
            Version 2.4 • Secure Shop Access
          </span>
          <a
            href="https://hamidsaifullah.vercel.app/"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 font-label text-label-md text-primary-95 hover:text-light-on-sidebar transition-colors duration-state-change"
          >
            <span>By Code Envision Technologies</span>
            <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
              arrow_outward
            </span>
          </a>
        </div>
      </aside>

      {/* Right Sign-In Workspace */}
      <main className="relative overflow-hidden lg:col-span-7 flex flex-col items-center justify-center px-4 sm:px-8 py-10 bg-light-background">
        <img
          src="/assets/login-bg-right.jpg"
          alt="Golden wheat stalks in morning light"
          style={{ opacity: 0.92 }}
          className="absolute inset-0 w-full h-full object-cover pointer-events-none"
        />
        <div
          style={{ backgroundColor: 'rgba(245, 247, 244, 0.18)' }}
          className="absolute inset-0 pointer-events-none"
          aria-hidden="true"
        />

        {/* Mobile Brand Header */}
        <div className="relative z-10 flex lg:hidden items-center gap-3 mb-8">
          <div className="bg-white rounded-md px-2 py-1 flex items-center justify-center shrink-0 shadow-sm">
            <img
              src="/assets/logo.png"
              alt="Bashir Agro Services"
              className="h-8 w-auto object-contain"
            />
          </div>
          <div className="flex flex-col">
            <span
              data-design-text-token="headline-sm"
              className="font-headline text-headline-sm text-light-on-surface leading-tight"
            >
              Agriculture Business
            </span>
            <span
              data-design-text-token="label-sm"
              className="font-label text-label-sm text-light-on-surface/80"
            >
              Management System
            </span>
          </div>
        </div>

        {/* Login Card */}
        <section
          aria-label="Sign in"
          style={{
            boxShadow: '0 14px 38px -10px rgba(18, 52, 59, 0.14)',
            backgroundColor: 'rgba(255, 255, 255, 0.96)',
            backdropFilter: 'blur(8px)',
          }}
          className="relative z-10 w-full max-w-md border border-light-outline rounded-md p-6 sm:p-8 flex flex-col gap-6"
        >
          <header className="flex flex-col gap-1.5">
            <h2
              data-design-text-token="headline-lg"
              className="font-headline text-headline-lg text-light-on-surface"
            >
              Sign in to your shop
            </h2>
            <p
              data-design-text-token="body-md"
              className="font-body text-body-md text-light-on-surface-variant text-balance"
            >
              Enter your credentials to open your daily dashboard and Khata.
            </p>
          </header>

          <form id="login-form" onSubmit={handleSubmit} className="flex flex-col gap-4" noValidate>
            {errorMsg && (
              <div
                role="alert"
                className="px-3.5 py-2.5 rounded bg-error-95 border border-error/30 text-error-30 font-body text-body-sm"
              >
                {errorMsg}
              </div>
            )}

            {/* Phone / Username */}
            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="login-identity"
                data-design-text-token="label-lg"
                className="font-label text-label-lg text-light-on-surface"
              >
                Phone Number or Username
              </label>
              <div className="relative">
                <span className="material-symbols-outlined text-[18px] text-light-on-surface-variant absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none">
                  person
                </span>
                <input
                  id="login-identity"
                  name="identity"
                  type="text"
                  autoComplete="username"
                  placeholder="0300-4521890 or hamid"
                  value={identity}
                  onChange={(e) => setIdentity(e.target.value)}
                  required
                  className="w-full pl-10 pr-4 py-2.5 rounded bg-light-surface-variant border border-light-outline text-light-on-surface placeholder:text-light-on-surface-variant font-body text-body-md focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:bg-light-surface transition-colors duration-state-change"
                />
              </div>
            </div>

            {/* Password with Reveal Toggle */}
            <div className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="login-password"
                  data-design-text-token="label-lg"
                  className="font-label text-label-lg text-light-on-surface"
                >
                  Password
                </label>
                <button
                  type="button"
                  onClick={() =>
                    showToast('Demo account: hamid@agricommerce.pk (any password works)', 'info')
                  }
                  className="text-light-primary hover:underline cursor-pointer"
                >
                  <span data-design-text-token="label-md" className="font-label text-label-md">
                    Forgot password?
                  </span>
                </button>
              </div>
              <div className="relative">
                <span className="material-symbols-outlined text-[18px] text-light-on-surface-variant absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none">
                  lock
                </span>
                <input
                  id="login-password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  placeholder="Enter your password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  className="w-full pl-10 pr-11 py-2.5 rounded bg-light-surface-variant border border-light-outline text-light-on-surface placeholder:text-light-on-surface-variant font-body text-body-md focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:bg-light-surface transition-colors duration-state-change"
                />
                <button
                  id="toggle-password-btn"
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 w-8 h-8 rounded flex items-center justify-center text-light-on-surface-variant hover:text-light-on-surface hover:bg-light-outline/40 transition-colors duration-state-change cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[18px]">
                    {showPassword ? 'visibility_off' : 'visibility'}
                  </span>
                </button>
              </div>
            </div>

            {/* Remember Me */}
            <div className="flex items-center justify-between pt-1">
              <label htmlFor="remember-me" className="inline-flex items-center gap-2.5 cursor-pointer">
                <input
                  id="remember-me"
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                  className="w-4 h-4 rounded-sm border-light-outline-strong text-light-primary focus:ring-light-primary"
                />
                <span
                  data-design-text-token="body-sm"
                  className="font-body text-body-sm text-light-on-surface"
                >
                  Keep me signed in on this computer
                </span>
              </label>
            </div>

            {/* Submit Button */}
            <button
              type="submit"
              disabled={submitting}
              className="w-full mt-2 inline-flex items-center justify-center gap-2 px-4 py-3 rounded bg-light-primary text-light-on-primary hover:bg-primary-teal/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary focus-visible:ring-offset-2 transition-colors duration-state-change cursor-pointer disabled:opacity-60"
            >
              <span data-design-text-token="label-lg" className="font-label text-label-lg">
                {submitting ? 'Signing In...' : 'Sign In to Dashboard'}
              </span>
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                arrow_forward
              </span>
            </button>
          </form>

          <footer className="pt-5 border-t border-light-outline flex flex-col gap-3">
            <p
              data-design-text-token="body-sm"
              className="font-body text-body-sm text-light-on-surface-variant text-center"
            >
              Need access for a shop employee? Ask the business owner to add an account in Settings.
            </p>
          </footer>
        </section>

        {/* Developer Promotion Card */}
        <a
          href="https://hamidsaifullah.vercel.app/"
          target="_blank"
          rel="noopener noreferrer"
          style={{
            boxShadow: '0 10px 28px -10px rgba(18, 52, 59, 0.14)',
            backgroundColor: 'rgba(255, 255, 255, 0.94)',
            backdropFilter: 'blur(8px)',
          }}
          className="relative z-10 mt-4 w-full max-w-md border border-light-outline hover:border-light-primary/50 rounded-md px-4 py-3 flex items-center justify-between gap-3 group transition-all duration-state-change"
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-12 h-10 rounded bg-white border border-light-outline px-1.5 py-1 flex items-center justify-center shrink-0">
              <img
                src="/assets/code-envision-logo.jpg"
                alt="Code Envision Technologies"
                className="h-7 w-auto object-contain"
              />
            </div>
            <div className="flex flex-col min-w-0">
              <span className="font-label text-[10px] uppercase tracking-wider text-light-primary leading-none">
                Engineered &amp; Supported By
              </span>
              <span className="font-headline text-headline-sm text-light-on-surface leading-tight truncate mt-0.5">
                Code Envision Technologies
              </span>
              <span className="font-body text-[11px] text-light-on-surface-variant truncate">
                Enterprise Web, AI &amp; Custom Software Solutions
              </span>
            </div>
          </div>
          <span className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded bg-primary-95 text-light-on-primary-container group-hover:bg-light-primary group-hover:text-light-on-primary font-label text-label-md whitespace-nowrap shrink-0 transition-colors duration-state-change">
            <span>Visit</span>
            <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
              arrow_outward
            </span>
          </span>
        </a>
      </main>
    </div>
  );
};
