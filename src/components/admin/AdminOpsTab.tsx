import React, { useState } from 'react';
import { Cpu, HardDrive, Plus, Save, Shield, Users } from 'lucide-react';
import { useApp } from '../../context/AppContext.tsx';
import { apiRequest } from '../../lib/api.ts';
import type { AuditLogEntry, SiteSettings, UserAccount } from '../../shared/types.ts';

export function AdminEngineTab() {
  const { settings, geminiConfigured, refreshBootstrap, toast } = useApp();
  const [aiEnabled, setAiEnabled] = useState(settings.ai_enabled);
  const [maxFileMb, setMaxFileMb] = useState(settings.max_file_mb);
  const [storageMode, setStorageMode] = useState<SiteSettings['storage_mode']>(settings.storage_mode);
  const [saving, setSaving] = useState(false);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await apiRequest('/api/admin/settings', {
        method: 'PUT',
        body: JSON.stringify({
          ai_enabled: aiEnabled,
          max_file_mb: maxFileMb,
          storage_mode: storageMode,
        }),
      });
      await refreshBootstrap();
      toast('Processing & AI engine policy saved.', 'success');
    } catch (err: unknown) {
      toast(err instanceof Error ? err.message : 'Save failed.', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSave} className="space-y-6">
      <div>
        <h2 className="font-display text-xl font-bold text-[var(--st-text)]">
          AI Mode, Storage Adapter & File Limits
        </h2>
        <p className="mt-1 text-sm text-[var(--st-muted)]">
          Keep operational costs at $0 with code-first local execution, and toggle optional server-side AI or future cloud storage modes whenever you scale.
        </p>
      </div>

      <div className="st-card space-y-5 p-6">
        <div className="flex items-center gap-2 border-b border-[var(--st-border)] pb-3">
          <Cpu size={18} style={{ color: 'var(--st-accent)' }} />
          <h3 className="font-display text-base font-bold text-[var(--st-text)]">
            AI Summarizer & Translate PDF Engine Policy
          </h3>
        </div>

        <label className="flex cursor-pointer items-start justify-between gap-4 rounded-lg border border-[var(--st-border)] bg-[var(--st-surface-alt)] p-4">
          <div>
            <p className="text-sm font-semibold text-[var(--st-text)]">
              Enable Server-Side Gemini AI Enhancement (Optional)
            </p>
            <p className="mt-1 text-xs leading-relaxed text-[var(--st-muted)]">
              When OFF (Recommended at launch), AI Summarizer uses deterministic local TF-IDF sentence ranking and Translate PDF uses the zero-cost built-in glossary engine. When ON, text is routed via the server-side Gemini proxy (`gemini-4-hydrogen`) without ever exposing credentials to the browser.
            </p>
            <p className="mt-2 text-xs font-medium text-[var(--st-muted)]">
              Server key availability: {geminiConfigured ? 'Configured in runtime environment' : 'Not configured — code-first fallback active'}
            </p>
          </div>
          <input
            type="checkbox"
            checked={aiEnabled}
            onChange={(e) => setAiEnabled(e.target.checked)}
            className="mt-1 h-5 w-5 shrink-0"
          />
        </label>

        <div className="grid grid-cols-1 gap-4 pt-2 md:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-semibold">
              Browser Max File Size Limit (MB)
            </label>
            <input
              type="number"
              min={5}
              max={500}
              value={maxFileMb}
              onChange={(e) => setMaxFileMb(Math.max(5, Number(e.target.value) || 100))}
              className="st-input font-mono-tabular w-full px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold">Active File Storage Strategy</label>
            <select
              value={storageMode}
              onChange={(e) => setStorageMode(e.target.value as SiteSettings['storage_mode'])}
              className="st-input w-full px-3 py-2 text-sm"
            >
              <option value="browser_local">Browser-First RAM ($0/mo · Recommended)</option>
              <option value="hybrid_r2_ready">Hybrid Local + Cloudflare R2 Adapter (Phase 2)</option>
              <option value="ephemeral_server">Ephemeral Worker Disk · 2h Auto-Delete (Phase 3)</option>
            </select>
          </div>
        </div>

        <div className="flex justify-end border-t border-[var(--st-border)] pt-4">
          <button
            type="submit"
            disabled={saving}
            className="st-btn-primary inline-flex cursor-pointer items-center gap-2 px-5 py-2 text-sm font-semibold disabled:opacity-60"
          >
            <Save size={15} />
            <span>{saving ? 'Saving...' : 'Save Engine Policy'}</span>
          </button>
        </div>
      </div>
    </form>
  );
}

export function AdminUsersTab({
  users,
  auditLogs,
  onReload,
}: {
  users: UserAccount[];
  auditLogs: AuditLogEntry[];
  onReload: () => Promise<void>;
}) {
  const { toast } = useApp();
  const [email, setEmail] = useState('');
  const [name, setName] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<'admin' | 'editor' | 'member'>('editor');
  const [creating, setCreating] = useState(false);

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreating(true);
    try {
      await apiRequest('/api/admin/users', {
        method: 'POST',
        body: JSON.stringify({ email, name, password, role }),
      });
      setEmail('');
      setName('');
      setPassword('');
      await onReload();
      toast(`Created ${role} account for ${email}.`, 'success');
    } catch (err: unknown) {
      toast(err instanceof Error ? err.message : 'Could not create account.', 'error');
    } finally {
      setCreating(false);
    }
  };

  const handleRoleChange = async (u: UserAccount, nextRole: string) => {
    try {
      await apiRequest(`/api/admin/users/${u.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ role: nextRole }),
      });
      await onReload();
      toast(`Updated role for ${u.email}.`, 'success');
    } catch (err: unknown) {
      toast(err instanceof Error ? err.message : 'Update failed.', 'error');
    }
  };

  return (
    <div className="space-y-8">
      <div>
        <h2 className="font-display text-xl font-bold text-[var(--st-text)]">
          Admin Accounts, Roles & Security Audit Log
        </h2>
        <p className="mt-1 text-sm text-[var(--st-muted)]">
          Manage team access with salted scrypt password hashing, role-based access control, and full mutation audit history.
        </p>
      </div>

      {/* Add Admin / Editor Form */}
      <form onSubmit={handleCreateUser} className="st-card p-6">
        <div className="flex items-center gap-2 border-b border-[var(--st-border)] pb-3">
          <Users size={17} style={{ color: 'var(--st-accent)' }} />
          <h3 className="font-display text-base font-bold text-[var(--st-text)]">
            Add Team Account
          </h3>
        </div>
        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <input
            type="text"
            required
            placeholder="Full Name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="st-input px-3 py-2 text-sm"
          />
          <input
            type="email"
            required
            placeholder="Email address"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="st-input px-3 py-2 text-sm"
          />
          <input
            type="password"
            required
            minLength={8}
            placeholder="Password (8+ chars)"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="st-input px-3 py-2 text-sm"
          />
          <select
            value={role}
            onChange={(e) => setRole(e.target.value as 'admin' | 'editor' | 'member')}
            className="st-input px-3 py-2 text-sm"
          >
            <option value="admin">Admin</option>
            <option value="editor">Editor</option>
            <option value="member">Member</option>
          </select>
          <button
            type="submit"
            disabled={creating}
            className="st-btn-primary inline-flex cursor-pointer items-center justify-center gap-1.5 px-4 py-2 text-sm font-semibold"
          >
            <Plus size={15} />
            <span>Add Account</span>
          </button>
        </div>
      </form>

      {/* Accounts Table */}
      <div className="st-card overflow-x-auto">
        <table className="w-full border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-[var(--st-border)] bg-[var(--st-surface-alt)] text-xs font-semibold text-[var(--st-muted)]">
              <th className="px-4 py-3">User</th>
              <th className="px-4 py-3">Role</th>
              <th className="px-4 py-3">Last Login</th>
              <th className="px-4 py-3 text-right">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--st-border)]">
            {users.map((u) => (
              <tr key={u.id}>
                <td className="px-4 py-3">
                  <p className="font-semibold text-[var(--st-text)]">{u.name}</p>
                  <p className="font-mono-tabular text-xs text-[var(--st-muted)]">{u.email}</p>
                </td>
                <td className="px-4 py-3">
                  <select
                    value={u.role}
                    onChange={(e) => handleRoleChange(u, e.target.value)}
                    className="st-input px-2.5 py-1 text-xs font-semibold"
                  >
                    <option value="super_admin">Super Admin</option>
                    <option value="admin">Admin</option>
                    <option value="editor">Editor</option>
                    <option value="member">Member</option>
                  </select>
                </td>
                <td className="font-mono-tabular px-4 py-3 text-xs text-[var(--st-muted)]">
                  {u.last_login_at ? u.last_login_at.replace('T', ' ').slice(0, 19) : 'Never'}
                </td>
                <td className="px-4 py-3 text-right text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                  {u.is_active ? 'Active' : 'Disabled'}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Audit Log */}
      <div className="st-card overflow-x-auto">
        <div className="border-b border-[var(--st-border)] px-5 py-4">
          <h3 className="font-display text-base font-bold text-[var(--st-text)]">
            Security & Configuration Audit Trail
          </h3>
        </div>
        <table className="w-full border-collapse text-left text-xs">
          <thead>
            <tr className="border-b border-[var(--st-border)] bg-[var(--st-surface-alt)] font-semibold text-[var(--st-muted)]">
              <th className="px-4 py-2.5">Timestamp</th>
              <th className="px-4 py-2.5">Actor</th>
              <th className="px-4 py-2.5">Action</th>
              <th className="px-4 py-2.5">Details</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--st-border)]">
            {auditLogs.map((log) => (
              <tr key={log.id}>
                <td className="font-mono-tabular whitespace-nowrap px-4 py-2.5 text-[var(--st-muted)]">
                  {log.created_at}
                </td>
                <td className="px-4 py-2.5 font-medium text-[var(--st-text)]">{log.actor_email}</td>
                <td className="font-mono-tabular px-4 py-2.5 font-semibold text-[var(--st-text)]">
                  {log.action}
                </td>
                <td className="px-4 py-2.5 text-[var(--st-muted)]">{log.details}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function AdminScalingPlaybookTab() {
  const phases = [
    {
      phase: '01. Launch Phase — $0/month Storage (Current Setup)',
      cost: '$0 Storage · ~$5–$10/mo VPS',
      stack: 'Browser-First WASM/JS Engine + SQLite + Cloudflare Free CDN',
      details:
        'Every PDF tool runs inside the visitor’s browser RAM. You pay $0 for cloud storage and $0 for egress bandwidth even with 100,000+ monthly users. You also gain a powerful marketing edge: "Your files never leave your device."',
    },
    {
      phase: '02. Growth Phase — Heavy Conversions & Media Tools (Image / Video)',
      cost: '~$10–$35/month',
      stack: 'Cloudflare R2 (Zero Egress Fees) + 2-Hour Auto-Delete Lifecycle + Hetzner / OVH Worker',
      details:
        'When you add server-side LibreOffice (for complex Word/PPT layouts) or FFmpeg (for Stark Video compression), DO NOT use AWS S3 where bandwidth egress bills explode. Use Cloudflare R2 (10 GB free, $0 egress) with a 2-hour auto-purge lifecycle rule—mirroring iLovePDF’s exact deletion policy.',
    },
    {
      phase: '03. High-Traffic Scale — Millions of Monthly Visits',
      cost: 'Predictable Bare-Metal Margin',
      stack: 'OVHcloud / Hetzner Dedicated Bare-Metal + Redis Queue + PostgreSQL + 26-Language SEO',
      details:
        'iLovePDF keeps infrastructure costs lean at massive scale by running CPU-heavy PDF/OCR workers on bare-metal dedicated servers behind Cloudflare CDN rather than pricey cloud VMs. Migrate Stark’s SQLite schema straight to PostgreSQL when scaling across multiple server regions.',
    },
  ];

  const founderEssentials = [
    {
      title: '1. Protect Your Brand & AdSense Approval',
      body: 'Launching under your own original brand ("Stark") avoids trademark takedowns and AdSense policy rejections. Keep Privacy Policy, Terms, Contact email, and rich 3-step How-To + FAQ text on every tool page—Google requires helpful original text to approve high-RPM ad inventory.',
    },
    {
      title: '2. How iLovePDF Wins Organic SEO Traffic',
      body: 'Every single tool has its own dedicated URL (/tool/merge-pdf, /tool/pdf-to-word), unique title/description, Schema.org WebApplication + HowTo + FAQPage JSON-LD, and XML sitemap entry—all already wired into Stark. Next growth lever: add localized subfolders (/es/, /fr/, /de/, /ar/) to multiply organic impressions globally.',
    },
    {
      title: '3. Expanding Into Image, Video & Audio Suites',
      body: 'Stark’s tool registry already includes a "suite" column (pdf, image, video, audio). For Image tools (Compress JPG, Resize, Remove Background, WebP Convert), run Canvas/WebAssembly right in the browser for $0 cost. For Video tools, start with client-side FFmpeg.wasm for clips under 100MB before adding R2 + server workers.',
    },
    {
      title: '4. Commercial Security Essentials',
      body: 'Keep your Admin Portal password strong (or configure ADMIN_INITIAL_PASSWORD in environment secrets before deploying publicly), enforce HTTPS via Cloudflare, keep AI Enhancement off until revenue covers API tokens, and review the Audit Log regularly.',
    },
  ];

  return (
    <div className="space-y-8">
      <div>
        <h2 className="font-display text-xl font-bold text-[var(--st-text)]">
          Founder’s Commercial Scaling & Infrastructure Playbook
        </h2>
        <p className="mt-1 text-sm text-[var(--st-muted)]">
          Everything you need to know to operate Stark at near-zero cost today and scale smoothly into a multi-suite commercial platform.
        </p>
      </div>

      {/* 3-Stage Infrastructure Roadmap */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        {phases.map((p) => (
          <div key={p.phase} className="st-card flex flex-col p-6">
            <div className="flex items-center gap-2 text-xs font-semibold" style={{ color: 'var(--st-accent)' }}>
              <HardDrive size={15} />
              <span>{p.cost}</span>
            </div>
            <h3 className="font-display mt-2 text-base font-bold text-[var(--st-text)]">
              {p.phase}
            </h3>
            <p className="font-mono-tabular mt-2 text-xs font-medium text-[var(--st-muted)]">
              {p.stack}
            </p>
            <p className="mt-3 flex-1 text-sm leading-relaxed text-[var(--st-muted)]">
              {p.details}
            </p>
          </div>
        ))}
      </div>

      {/* Founder Knowledge Checklist */}
      <div className="st-card p-6">
        <div className="flex items-center gap-2 border-b border-[var(--st-border)] pb-3">
          <Shield size={18} style={{ color: 'var(--st-accent)' }} />
          <h3 className="font-display text-base font-bold text-[var(--st-text)]">
            What Every Commercial Tool-Site Founder Must Know
          </h3>
        </div>
        <div className="mt-5 grid grid-cols-1 gap-6 md:grid-cols-2">
          {founderEssentials.map((item) => (
            <div key={item.title}>
              <h4 className="font-display text-sm font-bold text-[var(--st-text)]">{item.title}</h4>
              <p className="mt-1.5 text-sm leading-relaxed text-[var(--st-muted)]">{item.body}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
