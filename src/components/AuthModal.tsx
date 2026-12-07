import React, { useState } from 'react';
import { LogOut, Shield, X } from 'lucide-react';
import { useApp } from '../context/AppContext.tsx';
import { apiRequest } from '../lib/api.ts';
import type { UserAccount } from '../shared/types.ts';

export function AuthModal({
  open,
  initialTab = 'login',
  onClose,
}: {
  open: boolean;
  initialTab?: 'login' | 'register' | 'admin';
  onClose: () => void;
}) {
  const { user, needsAdminSetup, setAuthSession, refreshBootstrap, logout, navigate, toast } =
    useApp();
  const [tab, setTab] = useState<'login' | 'register' | 'setup'>(
    initialTab === 'register' ? 'register' : needsAdminSetup && initialTab === 'admin' ? 'setup' : 'login'
  );
  const [email, setEmail] = useState('');
  const [name, setName] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const endpoint =
        tab === 'setup'
          ? '/api/auth/setup-admin'
          : tab === 'register'
            ? '/api/auth/register'
            : '/api/auth/login';

      const body =
        tab === 'login' ? { email, password } : { email, name, password };

      const res = await apiRequest<{ token: string; user: UserAccount }>(endpoint, {
        method: 'POST',
        body: JSON.stringify(body),
      });

      setAuthSession(res.token, res.user);
      await refreshBootstrap();
      toast(`Welcome, ${res.user.name}.`, 'success');
      onClose();
      if (['super_admin', 'admin', 'editor'].includes(res.user.role)) {
        navigate('/admin');
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="st-card w-full max-w-md p-6">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="font-display text-xl font-bold text-[var(--st-text)]">
              {user ? 'Your Account' : tab === 'setup' ? 'Claim Super Admin' : tab === 'register' ? 'Create Stark Account' : 'Sign In to Stark'}
            </h2>
            <p className="mt-1 text-xs text-[var(--st-muted)]">
              {user
                ? `${user.email} · Role: ${user.role.replace('_', ' ')}`
                : 'Access saved preferences or open the centralized Admin Portal.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="cursor-pointer rounded-md p-1.5 text-[var(--st-muted)] hover:bg-[var(--st-surface-alt)]"
          >
            <X size={18} />
          </button>
        </div>

        {user ? (
          <div className="mt-6 space-y-3">
            {['super_admin', 'admin', 'editor'].includes(user.role) && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  navigate('/admin');
                }}
                className="st-btn-primary flex w-full cursor-pointer items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold"
              >
                <Shield size={16} />
                Open Admin Portal
              </button>
            )}
            <button
              type="button"
              onClick={async () => {
                await logout();
                onClose();
              }}
              className="st-btn-secondary flex w-full cursor-pointer items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold"
            >
              <LogOut size={16} />
              Sign Out
            </button>
          </div>
        ) : (
          <>
            <div className="mt-5 flex gap-1 rounded-lg bg-[var(--st-surface-alt)] p-1">
              <button
                type="button"
                onClick={() => {
                  setTab('login');
                  setError('');
                }}
                className={`flex-1 cursor-pointer rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
                  tab === 'login'
                    ? 'bg-[var(--st-surface)] text-[var(--st-text)] shadow-sm'
                    : 'text-[var(--st-muted)]'
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => {
                  setTab('register');
                  setError('');
                }}
                className={`flex-1 cursor-pointer rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
                  tab === 'register'
                    ? 'bg-[var(--st-surface)] text-[var(--st-text)] shadow-sm'
                    : 'text-[var(--st-muted)]'
                }`}
              >
                Sign Up
              </button>
              {needsAdminSetup && (
                <button
                  type="button"
                  onClick={() => {
                    setTab('setup');
                    setError('');
                  }}
                  className={`flex-1 cursor-pointer rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
                    tab === 'setup'
                      ? 'bg-[var(--st-surface)] text-[var(--st-text)] shadow-sm'
                      : 'text-[var(--st-muted)]'
                  }`}
                >
                  Admin Setup
                </button>
              )}
            </div>

            {tab === 'setup' && (
              <p className="mt-3 rounded-md border border-[var(--st-border)] bg-[var(--st-surface-alt)] p-3 text-xs leading-relaxed text-[var(--st-muted)]">
                First-run setup: create the initial Super Admin account for this Stark instance. Once claimed, this setup route locks automatically.
              </p>
            )}

            <form onSubmit={handleSubmit} className="mt-4 space-y-3.5">
              {tab !== 'login' && (
                <div>
                  <label className="mb-1 block text-xs font-medium text-[var(--st-text)]">
                    Full Name
                  </label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Alex Morgan"
                    className="st-input w-full px-3 py-2 text-sm"
                  />
                </div>
              )}

              <div>
                <label className="mb-1 block text-xs font-medium text-[var(--st-text)]">
                  Email Address
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="owner@starktools.io"
                  className="st-input w-full px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-[var(--st-text)]">
                  Password
                </label>
                <input
                  type="password"
                  required
                  minLength={8}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="At least 8 characters"
                  className="st-input w-full px-3 py-2 text-sm"
                />
              </div>

              {error && (
                <p className="rounded-md bg-red-500/10 px-3 py-2 text-xs font-medium text-red-600 dark:text-red-400">
                  {error}
                </p>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="st-btn-primary w-full cursor-pointer px-4 py-2.5 text-sm font-semibold disabled:opacity-60"
              >
                {submitting
                  ? 'Please wait...'
                  : tab === 'setup'
                    ? 'Claim Super Admin & Open Portal'
                    : tab === 'register'
                      ? 'Create Account'
                      : 'Sign In'}
              </button>
            </form>

            {needsAdminSetup && tab !== 'setup' && (
              <div className="mt-4 border-t border-[var(--st-border)] pt-3 text-center text-xs text-[var(--st-muted)]">
                Setting up Stark for the first time?{' '}
                <button
                  type="button"
                  onClick={() => setTab('setup')}
                  className="cursor-pointer font-semibold underline"
                  style={{ color: 'var(--st-accent)' }}
                >
                  Claim Super Admin
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
