import React, { useState } from 'react';
import { Eye, EyeOff, KeyRound, Lock, ShieldCheck } from 'lucide-react';

interface LoginScreenProps {
  mode: 'setup' | 'login';
  loadingStatus: boolean;
  onAuthenticated: (token: string, envManaged: boolean) => void;
}

export function LoginScreen({ mode, loadingStatus, onAuthenticated }: LoginScreenProps) {
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (password.length < 4) {
      setError('Password must be at least 4 characters.');
      return;
    }

    if (mode === 'setup' && password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setSubmitting(true);
    try {
      const endpoint = mode === 'setup' ? '/api/auth/setup' : '/api/auth/login';
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password }),
      });

      const data = (await res.json()) as {
        ok?: boolean;
        token?: string;
        envManaged?: boolean;
        error?: string;
      };

      if (!res.ok || !data.ok || !data.token) {
        setError(data.error || 'Authentication failed. Please try again.');
        return;
      }

      setPassword('');
      setConfirmPassword('');
      onAuthenticated(data.token, Boolean(data.envManaged));
    } catch {
      setError('Unable to reach authentication server. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-zinc-950 px-4 py-10 text-zinc-100">
      <div className="w-full max-w-sm rounded-3xl border border-zinc-800/90 bg-zinc-900/70 p-6 shadow-2xl backdrop-blur-md sm:p-7">
        {/* Brand Icon & Title */}
        <div className="flex flex-col items-center text-center">
          <div className="relative flex h-16 w-16 items-center justify-center overflow-hidden rounded-2xl border border-zinc-700/80 bg-zinc-950 shadow-lg">
            <img
              src="/pwa-192x192.png"
              alt="SiteFleet Logo"
              className="h-full w-full object-cover"
              onError={(e) => {
                (e.currentTarget as HTMLImageElement).style.display = 'none';
              }}
            />
          </div>

          <h1 className="mt-4 font-display text-xl font-bold tracking-tight text-zinc-50">
            SiteFleet TUV Monitor
          </h1>
          <p className="mt-1 text-xs text-zinc-400">
            {loadingStatus
              ? 'Checking security status...'
              : mode === 'setup'
              ? 'Create a password to protect your equipment dashboard.'
              : 'Enter your site password to unlock equipment records.'}
          </p>
        </div>

        {loadingStatus ? (
          <div className="mt-8 space-y-3">
            <div className="h-11 w-full animate-pulse rounded-xl bg-zinc-800/70" />
            <div className="h-12 w-full animate-pulse rounded-xl bg-zinc-800/50" />
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            {error && (
              <div
                role="alert"
                className="rounded-xl border border-red-500/40 bg-red-950/45 px-3.5 py-2.5 text-xs text-red-200"
              >
                {error}
              </div>
            )}

            <div>
              <label
                htmlFor="login-password"
                className="mb-1.5 block text-xs font-semibold text-zinc-300"
              >
                {mode === 'setup' ? 'Create Password' : 'Password'}
              </label>
              <div className="relative">
                <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-zinc-500">
                  {mode === 'setup' ? (
                    <KeyRound className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <Lock className="h-4 w-4" aria-hidden="true" />
                  )}
                </span>
                <input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete={mode === 'setup' ? 'new-password' : 'current-password'}
                  autoFocus
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={mode === 'setup' ? 'Minimum 4 characters' : 'Enter password'}
                  className="h-12 w-full rounded-xl border border-zinc-800 bg-zinc-950/90 pl-10 pr-11 text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-amber-500/60 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-2 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-lg text-zinc-400 hover:text-zinc-200"
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <Eye className="h-4 w-4" aria-hidden="true" />
                  )}
                </button>
              </div>
            </div>

            {mode === 'setup' && (
              <div>
                <label
                  htmlFor="confirm-password"
                  className="mb-1.5 block text-xs font-semibold text-zinc-300"
                >
                  Confirm Password
                </label>
                <input
                  id="confirm-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  required
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter password"
                  className="h-12 w-full rounded-xl border border-zinc-800 bg-zinc-950/90 px-3.5 text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-amber-500/60 focus:outline-none"
                />
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-amber-500 px-5 text-sm font-bold text-zinc-950 hover:bg-amber-400 disabled:opacity-60 active:scale-[0.99] transition-all"
            >
              <ShieldCheck className="h-4 w-4" aria-hidden="true" />
              <span>
                {submitting
                  ? mode === 'setup'
                    ? 'Setting Password...'
                    : 'Verifying...'
                  : mode === 'setup'
                  ? 'Set Password & Login'
                  : 'Unlock Dashboard'}
              </span>
            </button>

            {mode === 'setup' && (
              <p className="text-center text-[11px] leading-relaxed text-zinc-500">
                For a permanent password across deployments, you can also set{' '}
                <span className="font-mono text-zinc-400">APP_PASSWORD</span> in Settings → Secrets.
              </p>
            )}
          </form>
        )}
      </div>
    </div>
  );
}
