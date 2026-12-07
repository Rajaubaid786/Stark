import React, { useCallback, useEffect, useState } from 'react';
import {
  ArrowLeft,
  BarChart3,
  BookOpen,
  Cpu,
  FileEdit,
  Globe,
  KeyRound,
  LogOut,
  Menu,
  Palette,
  Shield,
  Users,
  Wrench,
  X,
} from 'lucide-react';
import { useApp } from '../../context/AppContext.tsx';
import { apiRequest } from '../../lib/api.ts';
import type {
  AnalyticsSummary,
  AuditLogEntry,
  ToolRecord,
  UserAccount,
} from '../../shared/types.ts';
import { AdminToolsTab } from './AdminToolsTab.tsx';
import { AdminDesignTab } from './AdminDesignTab.tsx';
import { AdminCmsTab } from './AdminCmsTab.tsx';
import { AdminSeoAdsTab } from './AdminSeoAdsTab.tsx';
import {
  AdminEngineTab,
  AdminScalingPlaybookTab,
  AdminUsersTab,
} from './AdminOpsTab.tsx';

type AdminTab =
  | 'overview'
  | 'tools'
  | 'design'
  | 'cms'
  | 'seo-ads'
  | 'engine'
  | 'users'
  | 'playbook';

export function AdminPortal() {
  const {
    user,
    settings,
    needsAdminSetup,
    envAdminConfigured,
    setAuthSession,
    refreshBootstrap,
    logout,
    navigate,
    toast,
  } = useApp();

  const [activeTab, setActiveTab] = useState<AdminTab>('overview');
  const [sidebarOpen, setSidebarOpen] = useState(false);

  // Admin Login / First-Run Setup Form state
  const [email, setEmail] = useState('');
  const [name, setName] = useState('');
  const [password, setPassword] = useState('');
  const [authError, setAuthError] = useState('');
  const [authLoading, setAuthLoading] = useState(false);

  // Admin Dashboard Data
  const [analytics, setAnalytics] = useState<AnalyticsSummary | null>(null);
  const [adminTools, setAdminTools] = useState<ToolRecord[]>([]);
  const [users, setUsers] = useState<UserAccount[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([]);
  const [loadingData, setLoadingData] = useState(false);

  const isAdmin = Boolean(user && ['super_admin', 'admin', 'editor'].includes(user.role));

  const loadAdminData = useCallback(async () => {
    if (!isAdmin) return;
    setLoadingData(true);
    try {
      const [ov, tl, us] = await Promise.all([
        apiRequest<{ analytics: AnalyticsSummary; auditLogs: AuditLogEntry[] }>('/api/admin/overview'),
        apiRequest<{ tools: ToolRecord[] }>('/api/admin/tools'),
        apiRequest<{ users: UserAccount[] }>('/api/admin/users'),
      ]);
      setAnalytics(ov.analytics);
      setAuditLogs(ov.auditLogs);
      setAdminTools(tl.tools);
      setUsers(us.users);
    } catch (err) {
      console.error(err);
    } finally {
      setLoadingData(false);
    }
  }, [isAdmin]);

  useEffect(() => {
    loadAdminData();
  }, [loadAdminData]);

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    setAuthLoading(true);
    try {
      const endpoint = needsAdminSetup ? '/api/auth/setup-admin' : '/api/auth/login';
      const body = needsAdminSetup ? { email, name, password } : { email, password };
      const res = await apiRequest<{ token: string; user: UserAccount }>(endpoint, {
        method: 'POST',
        body: JSON.stringify(body),
      });
      if (!['super_admin', 'admin', 'editor'].includes(res.user.role)) {
        setAuthError('This account does not have administrator privileges.');
        return;
      }
      setAuthSession(res.token, res.user);
      await refreshBootstrap();
      toast('Signed in to Stark Admin Portal.', 'success');
    } catch (err: unknown) {
      setAuthError(err instanceof Error ? err.message : 'Sign in failed.');
    } finally {
      setAuthLoading(false);
    }
  };

  // Gate: Inline First-Run Super Admin Setup OR Admin Sign In
  if (!isAdmin) {
    return (
      <div className="mx-auto flex min-h-[78vh] max-w-md flex-col justify-center px-4 py-12">
        <div className="st-card p-8">
          <div className="flex items-center gap-2.5">
            <Shield size={22} style={{ color: 'var(--st-accent)' }} />
            <h1 className="font-display text-2xl font-bold text-[var(--st-text)]">
              {needsAdminSetup ? 'Claim Stark Super Admin' : `${settings.brand_name} Admin Portal`}
            </h1>
          </div>
          <p className="mt-2 text-sm leading-relaxed text-[var(--st-muted)]">
            {needsAdminSetup
              ? 'First-run security setup: register the initial Super Admin account to unlock tool toggles, the 6 design systems, CMS, SEO, and AdSense controls.'
              : envAdminConfigured
                ? 'Sign in with your administrator email and configured environment passcode or account password.'
                : 'Sign in with your administrator credentials to manage tools, themes, content, and security.'}
          </p>

          <form onSubmit={handleAuthSubmit} className="mt-6 space-y-4">
            {needsAdminSetup && (
              <div>
                <label className="mb-1 block text-xs font-semibold">Administrator Name</label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Platform Owner"
                  className="st-input w-full px-3 py-2 text-sm"
                />
              </div>
            )}
            <div>
              <label className="mb-1 block text-xs font-semibold">Admin Email</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="admin@starktools.io"
                className="st-input w-full px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">Password</label>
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

            {authError && (
              <p className="rounded-md bg-red-500/10 px-3 py-2 text-xs font-medium text-red-600 dark:text-red-400">
                {authError}
              </p>
            )}

            <button
              type="submit"
              disabled={authLoading}
              className="st-btn-primary w-full cursor-pointer px-4 py-2.5 text-sm font-semibold disabled:opacity-60"
            >
              {authLoading
                ? 'Authenticating...'
                : needsAdminSetup
                  ? 'Create Super Admin Account'
                  : 'Sign In to Admin Portal'}
            </button>
          </form>

          <div className="mt-5 border-t border-[var(--st-border)] pt-4 text-center">
            <button
              type="button"
              onClick={() => navigate('/')}
              className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-semibold text-[var(--st-muted)] hover:text-[var(--st-text)]"
            >
              <ArrowLeft size={14} />
              <span>Return to {settings.brand_name} Storefront</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  const navItems: Array<{ id: AdminTab; label: string; icon: React.ReactNode }> = [
    { id: 'overview', label: 'Overview', icon: <BarChart3 size={17} /> },
    { id: 'tools', label: 'Tools & Suites', icon: <Wrench size={17} /> },
    { id: 'design', label: '6 Design Systems', icon: <Palette size={17} /> },
    { id: 'cms', label: 'CMS & Content', icon: <FileEdit size={17} /> },
    { id: 'seo-ads', label: 'SEO & AdSense', icon: <Globe size={17} /> },
    { id: 'engine', label: 'AI & Engine Policy', icon: <Cpu size={17} /> },
    { id: 'users', label: 'Admins & Audit Log', icon: <Users size={17} /> },
    { id: 'playbook', label: 'Scaling Playbook', icon: <BookOpen size={17} /> },
  ];

  const activeLabel = navItems.find((n) => n.id === activeTab)?.label || 'Overview';

  return (
    <div className="flex min-h-screen bg-[var(--st-bg)] text-[var(--st-text)]">
      {/* Desktop Sidebar */}
      <aside className="hidden w-64 shrink-0 flex-col border-r border-[var(--st-border)] bg-[var(--st-surface)] lg:flex">
        <div className="flex h-16 items-center justify-between border-b border-[var(--st-border)] px-5">
          <span className="font-display text-lg font-bold tracking-tight">
            {settings.brand_name} Admin
          </span>
        </div>

        <nav className="flex-1 space-y-1 p-3">
          {navItems.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveTab(item.id)}
              className={`flex w-full cursor-pointer items-center gap-3 rounded-lg px-3.5 py-2.5 text-sm font-medium transition-colors ${
                activeTab === item.id
                  ? 'bg-[var(--st-accent)] text-[var(--st-accent-fg)]'
                  : 'text-[var(--st-muted)] hover:bg-[var(--st-surface-alt)] hover:text-[var(--st-text)]'
              }`}
            >
              {item.icon}
              <span className="truncate">{item.label}</span>
            </button>
          ))}
        </nav>

        <div className="border-t border-[var(--st-border)] p-4 text-xs">
          <p className="truncate font-semibold text-[var(--st-text)]">{user?.name}</p>
          <p className="truncate text-[var(--st-muted)]">{user?.email}</p>
          <button
            type="button"
            onClick={() => setActiveTab('users')}
            className="mt-2.5 inline-flex cursor-pointer items-center gap-1.5 text-xs font-semibold hover:underline"
            style={{ color: 'var(--st-accent)' }}
          >
            <KeyRound size={12} />
            <span>Change Password</span>
          </button>
          <div className="mt-3 flex gap-2">
            <button
              type="button"
              onClick={() => navigate('/')}
              className="st-btn-secondary flex-1 cursor-pointer px-2.5 py-1.5 text-center text-xs font-semibold"
            >
              View Site
            </button>
            <button
              type="button"
              onClick={async () => {
                await logout();
                navigate('/');
              }}
              aria-label="Sign out"
              className="st-btn-secondary cursor-pointer px-2.5 py-1.5 text-xs"
            >
              <LogOut size={14} />
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Admin Top Bar */}
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-[var(--st-border)] bg-[var(--st-surface)] px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen((v) => !v)}
              aria-label="Toggle admin sidebar"
              className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-md border border-[var(--st-border)] lg:hidden"
            >
              {sidebarOpen ? <X size={18} /> : <Menu size={18} />}
            </button>
            <div className="text-sm">
              <span className="text-[var(--st-muted)]">{settings.brand_name} Admin / </span>
              <span className="font-semibold text-[var(--st-text)]">{activeLabel}</span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => navigate('/')}
              className="st-btn-secondary inline-flex cursor-pointer items-center gap-1.5 px-3 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0"
            >
              <ArrowLeft size={14} />
              <span>Live Storefront</span>
            </button>
          </div>
        </header>

        {/* Mobile Admin Drawer */}
        {sidebarOpen && (
          <div className="border-b border-[var(--st-border)] bg-[var(--st-surface)] p-3 lg:hidden">
            <div className="grid grid-cols-2 gap-2">
              {navItems.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setActiveTab(item.id);
                    setSidebarOpen(false);
                  }}
                  className={`flex min-h-[44px] cursor-pointer items-center gap-2 rounded-lg px-3 py-2 text-xs font-semibold ${
                    activeTab === item.id
                      ? 'bg-[var(--st-accent)] text-[var(--st-accent-fg)]'
                      : 'border border-[var(--st-border)] bg-[var(--st-surface-alt)] text-[var(--st-text)]'
                  }`}
                >
                  {item.icon}
                  <span className="truncate">{item.label}</span>
                </button>
              ))}
            </div>
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--st-border)] pt-3 text-xs">
              <div className="min-w-0">
                <p className="truncate font-semibold text-[var(--st-text)]">{user?.name}</p>
                <p className="truncate text-[var(--st-muted)]">{user?.email}</p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setActiveTab('users');
                    setSidebarOpen(false);
                  }}
                  className="st-btn-secondary inline-flex min-h-[38px] cursor-pointer items-center gap-1 px-3 py-1.5 text-xs font-semibold"
                >
                  <KeyRound size={13} />
                  <span>Password</span>
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    setSidebarOpen(false);
                    await logout();
                    navigate('/');
                  }}
                  className="st-btn-secondary inline-flex min-h-[38px] cursor-pointer items-center gap-1 px-3 py-1.5 text-xs font-semibold"
                >
                  <LogOut size={13} />
                  <span>Sign Out</span>
                </button>
              </div>
            </div>
          </div>
        )}

        <main className="mx-auto w-full max-w-6xl flex-1 p-4 sm:p-6 lg:p-8">
          {activeTab === 'overview' && (
            <div className="space-y-8">
              <div>
                <h1 className="font-display text-2xl font-bold text-[var(--st-text)]">
                  Platform Control Overview
                </h1>
                <p className="mt-1 text-sm text-[var(--st-muted)]">
                  Live metrics recorded from your SQLite database across active tools, ad slots, and admin changes.
                </p>
              </div>

              {/* Real KPI Row */}
              <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
                {[
                  {
                    label: 'Total Tool Runs',
                    value: analytics?.totalRuns ?? 0,
                    sub: `${analytics?.runsLast24h ?? 0} in last 24h`,
                  },
                  {
                    label: 'Enabled Tools',
                    value: `${analytics?.enabledTools ?? 0} / ${analytics?.totalTools ?? 50}`,
                    sub: 'Instant toggle ready',
                  },
                  {
                    label: 'Active Design System',
                    value: settings.active_theme.toUpperCase(),
                    sub: settings.ai_enabled ? 'AI Boost: ON' : 'Code-First Mode',
                  },
                  {
                    label: 'Monetization Slots',
                    value: settings.ads_enabled ? `${analytics?.enabledAdSlots ?? 0} Active` : 'Paused',
                    sub: `${analytics?.totalUsers ?? 1} registered account(s)`,
                  },
                ].map((kpi) => (
                  <div key={kpi.label} className="st-card p-5">
                    <p className="text-xs font-medium text-[var(--st-muted)]">{kpi.label}</p>
                    <p className="font-display font-mono-tabular mt-2 text-2xl font-bold text-[var(--st-text)]">
                      {loadingData ? '—' : kpi.value}
                    </p>
                    <p className="mt-1 text-xs text-[var(--st-muted)]">{kpi.sub}</p>
                  </div>
                ))}
              </div>

              {/* Top Tools + Recent Audit Split */}
              <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
                <div className="st-card overflow-x-auto lg:col-span-7">
                  <div className="flex items-center justify-between border-b border-[var(--st-border)] px-5 py-4">
                    <h2 className="font-display text-base font-bold text-[var(--st-text)]">
                      Top Performing Tools
                    </h2>
                    <button
                      type="button"
                      onClick={() => setActiveTab('tools')}
                      className="cursor-pointer text-xs font-semibold hover:underline"
                      style={{ color: 'var(--st-accent)' }}
                    >
                      Manage All Tools →
                    </button>
                  </div>
                  <table className="w-full border-collapse text-left text-sm">
                    <thead>
                      <tr className="border-b border-[var(--st-border)] bg-[var(--st-surface-alt)] text-xs font-semibold text-[var(--st-muted)]">
                        <th className="px-4 py-2.5">Tool</th>
                        <th className="px-4 py-2.5">Category</th>
                        <th className="px-4 py-2.5 text-right">Runs</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--st-border)]">
                      {(analytics?.topTools || []).map((t) => (
                        <tr key={t.slug}>
                          <td className="px-4 py-2.5 font-medium text-[var(--st-text)]">{t.name}</td>
                          <td className="px-4 py-2.5 text-xs text-[var(--st-muted)]">{t.category}</td>
                          <td className="font-mono-tabular px-4 py-2.5 text-right font-semibold text-[var(--st-text)]">
                            {t.runs}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="st-card lg:col-span-5">
                  <div className="flex items-center justify-between border-b border-[var(--st-border)] px-5 py-4">
                    <h2 className="font-display text-base font-bold text-[var(--st-text)]">
                      Recent Admin Activity
                    </h2>
                    <button
                      type="button"
                      onClick={() => setActiveTab('users')}
                      className="cursor-pointer text-xs font-semibold hover:underline"
                      style={{ color: 'var(--st-accent)' }}
                    >
                      Full Audit →
                    </button>
                  </div>
                  <div className="divide-y divide-[var(--st-border)]">
                    {auditLogs.slice(0, 6).map((log) => (
                      <div key={log.id} className="px-5 py-3 text-xs">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono-tabular font-semibold text-[var(--st-text)]">
                            {log.action}
                          </span>
                          <span className="font-mono-tabular text-[var(--st-muted)]">
                            {log.created_at.slice(5, 16)}
                          </span>
                        </div>
                        <p className="mt-0.5 text-[var(--st-muted)]">{log.details}</p>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'tools' && (
            <AdminToolsTab
              adminTools={adminTools}
              onReload={async () => {
                await Promise.all([loadAdminData(), refreshBootstrap()]);
              }}
            />
          )}
          {activeTab === 'design' && <AdminDesignTab />}
          {activeTab === 'cms' && <AdminCmsTab />}
          {activeTab === 'seo-ads' && <AdminSeoAdsTab />}
          {activeTab === 'engine' && <AdminEngineTab />}
          {activeTab === 'users' && (
            <AdminUsersTab users={users} auditLogs={auditLogs} onReload={loadAdminData} />
          )}
          {activeTab === 'playbook' && <AdminScalingPlaybookTab />}
        </main>
      </div>
    </div>
  );
}
