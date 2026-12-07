import React, { useEffect, useState } from 'react';
import { KeyRound, LogOut, Shield, X } from 'lucide-react';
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
  const [tab, setTab] = useState<'login' | 'register' | 'setup'>('login');
  const [email, setEmail] = useState('');
  const [name, setName] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Change Password state for signed-in users
  const [showChangePw, setShowChangePw] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [pwError, setPwError] = useState('');
  const [pwSaving, setPwSaving] = useState(false);

  // Sync tab and clear sensitive fields whenever modal opens
  useEffect(() => {
    if (!open) return;
    setTab(
      initialTab === 'register'
        ? 'register'
        : needsAdminSetup && initialTab === 'admin'
          ? 'setup'
          : 'login'
    );
    setPassword('');
    setError('');
    setShowChangePw(false);
    setCurrentPassword('');
    setNewPassword('');
    setConfirmPassword('');
    setPwError('');
  }, [open, initialTab, needsAdminSetup]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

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

      const body = tab === 'login' ? { email, password } : { email, name, password };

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

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwError('');
    if (newPassword.length < 8) {
      setPwError('New password must be at least 8 characters long.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setPwError('New password and confirmation do not match.');
      return;
    }

    setPwSaving(true);
    try {
      await apiRequest('/api/auth/change-password', {
        method: 'POST',
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setShowChangePw(false);
      toast('Password updated successfully. Other sessions were signed out.', 'success');
    } catch (err: unknown) {
      setPwError(err instanceof Error ? err.message : 'Could not change password.');
    } finally {
      setPwSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4"
      role="dialog"
      aria-modal="true"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="st-card max-h-[92vh] w-full max-w-md overflow-y-auto p-5 sm:p-6">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="font-display text-xl font-bold text-[var(--st-text)]">
              {user
                ? 'Your Account'
                : tab === 'setup'
                  ? 'Claim Super Admin'
                  : tab === 'register'
                    ? 'Create Stark Account'
                    : 'Sign In to Stark'}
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
            className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-md text-[var(--st-muted)] hover:bg-[var(--st-surface-alt)]"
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
                className="st-btn-primary flex min-h-[44px] w-full cursor-pointer items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold"
              >
                <Shield size={16} />
                Open Admin Portal
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                setShowChangePw((v) => !v);
                setPwError('');
              }}
              className="st-btn-secondary flex min-h-[44px] w-full cursor-pointer items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold"
            >
              <KeyRound size={16} />
              {showChangePw ? 'Hide Change Password' : 'Change Password'}
            </button>

            {showChangePw && (
              <form
                onSubmit={handleChangePassword}
                className="space-y-3 rounded-lg border border-[var(--st-border)] bg-[var(--st-surface-alt)] p-4"
              >
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[var(--st-text)]">
                    Current Password
                  </label>
                  <input
                    type="password"
                    required
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    placeholder="Enter current password"
                    className="st-input w-full px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[var(--st-text)]">
                    New Password
                  </label>
                  <input
                    type="password"
                    required
                    minLength={8}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="At least 8 characters"
                    className="st-input w-full px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[var(--st-text)]">
                    Confirm New Password
                  </label>
                  <input
                    type="password"
                    required
                    minLength={8}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Re-enter new password"
                    className="st-input w-full px-3 py-2 text-sm"
                  />
                </div>

                {pwError && (
                  <p className="rounded-md bg-red-500/10 px-3 py-2 text-xs font-medium text-red-600 dark:text-red-400">
                    {pwError}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={pwSaving}
                  className="st-btn-primary min-h-[42px] w-full cursor-pointer px-4 py-2 text-sm font-semibold disabled:opacity-60"
                >
                  {pwSaving ? 'Updating Password...' : 'Save New Password'}
                </button>
              </form>
            )}

            <button
              type="button"
              onClick={async () => {
                await logout();
                onClose();
              }}
              className="st-btn-secondary flex min-h-[44px] w-full cursor-pointer items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold"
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
                className={`min-h-[38px] flex-1 cursor-pointer rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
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
                className={`min-h-[38px] flex-1 cursor-pointer rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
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
                  className={`min-h-[38px] flex-1 cursor-pointer rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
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
                className="st-btn-primary min-h-[44px] w-full cursor-pointer px-4 py-2.5 text-sm font-semibold disabled:opacity-60"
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
