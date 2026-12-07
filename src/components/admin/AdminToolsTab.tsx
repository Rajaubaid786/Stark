import React, { useMemo, useState } from 'react';
import { Edit3, Plus, Search, Trash2, X } from 'lucide-react';
import { apiRequest } from '../../lib/api.ts';
import { useApp } from '../../context/AppContext.tsx';
import { AVAILABLE_ICON_NAMES, ToolIcon } from '../ToolIcon.tsx';
import type { ToolCategory, ToolRecord, ToolSuite } from '../../shared/types.ts';

const CATEGORIES: ToolCategory[] = [
  'Workflows',
  'Organize PDF',
  'Optimize PDF',
  'Convert PDF',
  'Edit PDF',
  'PDF Security',
  'PDF Intelligence',
  'Image Tools',
  'Media Tools',
  'Utilities & Web',
];

const SUITES: ToolSuite[] = ['pdf', 'image', 'video', 'audio', 'custom'];

const ENGINE_OPTIONS = [
  'merge-pdf',
  'split-pdf',
  'compress-pdf',
  'organize-pdf',
  'rotate-pdf',
  'watermark',
  'page-numbers',
  'crop-pdf',
  'repair-pdf',
  'pdf-to-pdfa',
  'protect-pdf',
  'unlock-pdf',
  'edit-pdf',
  'sign-pdf',
  'redact-pdf',
  'pdf-forms',
  'pdf-to-jpg',
  'jpg-to-pdf',
  'scan-to-pdf',
  'pdf-to-word',
  'pdf-to-powerpoint',
  'pdf-to-excel',
  'word-to-pdf',
  'excel-to-pdf',
  'powerpoint-to-pdf',
  'html-to-pdf',
  'pdf-to-markdown',
  'ocr-pdf',
  'compare-pdf',
  'ai-summarizer',
  'translate-pdf',
  'workflows',
  'flatten-pdf',
  'pdf-to-grayscale',
  'extract-pdf-text',
  'edit-pdf-metadata',
  'pdf-to-png',
  'remove-pdf-pages',
  'header-footer-pdf',
  'nup-pdf',
  'compress-image',
  'resize-image',
  'convert-image',
  'watermark-image',
  'video-thumbnail',
  'audio-recorder',
  'qr-generator',
  'zip-tools',
  'dev-converter',
  'text-studio',
];

export function AdminToolsTab({
  adminTools,
  onReload,
}: {
  adminTools: ToolRecord[];
  onReload: () => Promise<void>;
}) {
  const { toast } = useApp();
  const [search, setSearch] = useState('');
  const [suiteFilter, setSuiteFilter] = useState<'all' | ToolSuite>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'on' | 'off'>('all');
  const [editing, setEditing] = useState<ToolRecord | null>(null);
  const [creating, setCreating] = useState(false);

  const [newForm, setNewForm] = useState({
    name: '',
    slug: '',
    suite: 'pdf' as ToolSuite,
    category: 'Workflows' as ToolCategory,
    description: '',
    icon: 'Sparkles',
    accent_color: '#E5322D',
    engine_type: 'merge-pdf',
    seo_title: '',
    seo_description: '',
  });

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return adminTools.filter((t) => {
      if (suiteFilter !== 'all' && t.suite !== suiteFilter) return false;
      if (statusFilter === 'on' && !t.is_enabled) return false;
      if (statusFilter === 'off' && t.is_enabled) return false;
      if (q && !t.name.toLowerCase().includes(q) && !t.slug.toLowerCase().includes(q) && !t.category.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [adminTools, search, suiteFilter, statusFilter]);

  const toggleEnabled = async (tool: ToolRecord) => {
    try {
      await apiRequest(`/api/admin/tools/${tool.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ is_enabled: tool.is_enabled ? 0 : 1 }),
      });
      await onReload();
      toast(`${tool.name} turned ${tool.is_enabled ? 'OFF' : 'ON'}.`, 'success');
    } catch (err: unknown) {
      toast(err instanceof Error ? err.message : 'Toggle failed.', 'error');
    }
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    try {
      await apiRequest(`/api/admin/tools/${editing.id}`, {
        method: 'PATCH',
        body: JSON.stringify(editing),
      });
      setEditing(null);
      await onReload();
      toast(`Saved changes to ${editing.name}.`, 'success');
    } catch (err: unknown) {
      toast(err instanceof Error ? err.message : 'Save failed.', 'error');
    }
  };

  const handleCreateTool = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiRequest('/api/admin/tools', {
        method: 'POST',
        body: JSON.stringify({
          ...newForm,
          slug: newForm.slug || newForm.name.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
          seo_title: newForm.seo_title || `${newForm.name} Online Free | Stark`,
          seo_description: newForm.seo_description || newForm.description,
        }),
      });
      setCreating(false);
      setNewForm({
        name: '',
        slug: '',
        suite: 'pdf',
        category: 'Workflows',
        description: '',
        icon: 'Sparkles',
        accent_color: '#E5322D',
        engine_type: 'merge-pdf',
        seo_title: '',
        seo_description: '',
      });
      await onReload();
      toast('New tool added and published live.', 'success');
    } catch (err: unknown) {
      toast(err instanceof Error ? err.message : 'Could not create tool.', 'error');
    }
  };

  const handleDelete = async (tool: ToolRecord) => {
    try {
      await apiRequest(`/api/admin/tools/${tool.id}`, { method: 'DELETE' });
      await onReload();
      toast(`Deleted "${tool.name}".`, 'info');
    } catch (err: unknown) {
      toast(err instanceof Error ? err.message : 'Delete failed.', 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-xl font-bold text-[var(--st-text)]">
            Tools & Modular Suites Registry
          </h2>
          <p className="mt-1 text-sm text-[var(--st-muted)]">
            Toggle any tool on or off immediately, edit descriptions and SEO metadata, or add new tools across PDF, Image, Video, and Audio suites.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setCreating(true)}
          className="st-btn-primary inline-flex cursor-pointer items-center gap-2 px-4 py-2 text-sm font-semibold whitespace-nowrap shrink-0"
        >
          <Plus size={16} />
          <span>Add New Tool</span>
        </button>
      </div>

      {/* Filters Row */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <Search
            size={16}
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--st-muted)]"
          />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter by tool name, slug, or category..."
            className="st-input w-full py-2 pl-9 pr-3 text-sm"
          />
        </div>
        <select
          value={suiteFilter}
          onChange={(e) => setSuiteFilter(e.target.value as 'all' | ToolSuite)}
          className="st-input px-3 py-2 text-sm"
        >
          <option value="all">All Suites</option>
          {SUITES.map((s) => (
            <option key={s} value={s}>
              Suite: {s.toUpperCase()}
            </option>
          ))}
        </select>
        <div className="flex rounded-lg border border-[var(--st-border)] bg-[var(--st-surface)] p-0.5 text-xs">
          {(['all', 'on', 'off'] as const).map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`cursor-pointer rounded-md px-3 py-1.5 font-semibold uppercase ${
                statusFilter === st
                  ? 'bg-[var(--st-accent)] text-[var(--st-accent-fg)]'
                  : 'text-[var(--st-muted)]'
              }`}
            >
              {st}
            </button>
          ))}
        </div>
      </div>

      {/* High-Density Tools Data Table */}
      <div className="st-card overflow-x-auto">
        <table className="w-full border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-[var(--st-border)] bg-[var(--st-surface-alt)] text-xs font-semibold text-[var(--st-muted)]">
              <th className="px-4 py-3">Tool</th>
              <th className="px-4 py-3">Category · Suite</th>
              <th className="px-4 py-3 text-right">Runs</th>
              <th className="px-4 py-3 text-center">Live Status</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--st-border)]">
            {filtered.map((tool) => (
              <tr key={tool.id} className="hover:bg-[var(--st-surface-alt)]/60">
                <td className="px-4 py-3">
                  <div className="flex items-center gap-3">
                    <div
                      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg"
                      style={{ backgroundColor: `${tool.accent_color}18` }}
                    >
                      <ToolIcon name={tool.icon} color={tool.accent_color} size={18} />
                    </div>
                    <div className="min-w-0">
                      <p className="font-semibold text-[var(--st-text)]">
                        {tool.name}
                        {tool.is_new === 1 && (
                          <span className="ml-2 text-xs font-semibold" style={{ color: 'var(--st-accent)' }}>
                            New
                          </span>
                        )}
                      </p>
                      <p className="font-mono-tabular text-xs text-[var(--st-muted)]">/tool/{tool.slug}</p>
                    </div>
                  </div>
                </td>
                <td className="px-4 py-3 text-xs text-[var(--st-muted)]">
                  <span>{tool.category}</span>
                  <span> · </span>
                  <span className="uppercase">{tool.suite}</span>
                </td>
                <td className="font-mono-tabular px-4 py-3 text-right text-xs font-semibold text-[var(--st-text)]">
                  {tool.run_count ?? 0}
                </td>
                <td className="px-4 py-3 text-center">
                  <button
                    type="button"
                    role="switch"
                    aria-checked={Boolean(tool.is_enabled)}
                    onClick={() => toggleEnabled(tool)}
                    className={`inline-flex h-6 w-11 cursor-pointer items-center rounded-full p-0.5 transition-colors ${
                      tool.is_enabled ? 'bg-emerald-600' : 'bg-slate-400/50'
                    }`}
                  >
                    <span
                      className={`h-5 w-5 rounded-full bg-white shadow-sm transition-transform ${
                        tool.is_enabled ? 'translate-x-5' : 'translate-x-0'
                      }`}
                    />
                  </button>
                  <span className="ml-2 text-xs font-medium text-[var(--st-muted)]">
                    {tool.is_enabled ? 'On' : 'Off'}
                  </span>
                </td>
                <td className="px-4 py-3 text-right">
                  <div className="inline-flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setEditing({ ...tool })}
                      className="st-btn-secondary inline-flex cursor-pointer items-center gap-1 px-2.5 py-1.5 text-xs font-medium"
                    >
                      <Edit3 size={13} />
                      <span>Edit</span>
                    </button>
                    {tool.is_custom === 1 && (
                      <button
                        type="button"
                        onClick={() => handleDelete(tool)}
                        aria-label={`Delete ${tool.name}`}
                        className="cursor-pointer rounded-md border border-red-500/30 p-1.5 text-red-600 hover:bg-red-500/10"
                      >
                        <Trash2 size={14} />
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Edit Existing Tool Modal */}
      {editing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4" role="dialog" aria-modal="true">
          <form onSubmit={handleSaveEdit} className="st-card max-h-[90vh] w-full max-w-2xl overflow-y-auto p-6">
            <div className="flex items-center justify-between border-b border-[var(--st-border)] pb-3">
              <h3 className="font-display text-lg font-bold text-[var(--st-text)]">
                Edit Tool — {editing.name}
              </h3>
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="cursor-pointer rounded p-1 text-[var(--st-muted)] hover:bg-[var(--st-surface-alt)]"
              >
                <X size={18} />
              </button>
            </div>

            <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold">Tool Name</label>
                <input
                  type="text"
                  required
                  value={editing.name}
                  onChange={(e) => setEditing({ ...editing, name: e.target.value })}
                  className="st-input w-full px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">Category</label>
                <select
                  value={editing.category}
                  onChange={(e) => setEditing({ ...editing, category: e.target.value as ToolCategory })}
                  className="st-input w-full px-3 py-2 text-sm"
                >
                  {CATEGORIES.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">Suite</label>
                <select
                  value={editing.suite}
                  onChange={(e) => setEditing({ ...editing, suite: e.target.value as ToolSuite })}
                  className="st-input w-full px-3 py-2 text-sm"
                >
                  {SUITES.map((s) => (
                    <option key={s} value={s}>{s.toUpperCase()}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">Icon</label>
                <select
                  value={editing.icon}
                  onChange={(e) => setEditing({ ...editing, icon: e.target.value })}
                  className="st-input w-full px-3 py-2 text-sm"
                >
                  {AVAILABLE_ICON_NAMES.map((ic) => (
                    <option key={ic} value={ic}>{ic}</option>
                  ))}
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-semibold">Card Description</label>
                <textarea
                  rows={2}
                  required
                  value={editing.description}
                  onChange={(e) => setEditing({ ...editing, description: e.target.value })}
                  className="st-input w-full px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">Accent Color</label>
                <input
                  type="color"
                  value={editing.accent_color}
                  onChange={(e) => setEditing({ ...editing, accent_color: e.target.value })}
                  className="h-10 w-full cursor-pointer rounded border border-[var(--st-border)]"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">Display Order</label>
                <input
                  type="number"
                  value={editing.sort_order}
                  onChange={(e) => setEditing({ ...editing, sort_order: Number(e.target.value) || 1 })}
                  className="st-input w-full px-3 py-2 text-sm tabular-nums"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-semibold">SEO Page Title</label>
                <input
                  type="text"
                  value={editing.seo_title}
                  onChange={(e) => setEditing({ ...editing, seo_title: e.target.value })}
                  className="st-input w-full px-3 py-2 text-sm"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-semibold">SEO Meta Description</label>
                <textarea
                  rows={2}
                  value={editing.seo_description}
                  onChange={(e) => setEditing({ ...editing, seo_description: e.target.value })}
                  className="st-input w-full px-3 py-2 text-sm"
                />
              </div>
              <div className="flex items-center gap-6 sm:col-span-2">
                <label className="flex items-center gap-2 text-xs font-semibold">
                  <input
                    type="checkbox"
                    checked={editing.is_enabled === 1}
                    onChange={(e) => setEditing({ ...editing, is_enabled: e.target.checked ? 1 : 0 })}
                  />
                  Enabled on storefront
                </label>
                <label className="flex items-center gap-2 text-xs font-semibold">
                  <input
                    type="checkbox"
                    checked={editing.is_new === 1}
                    onChange={(e) => setEditing({ ...editing, is_new: e.target.checked ? 1 : 0 })}
                  />
                  Mark as "New"
                </label>
              </div>
            </div>

            <div className="mt-6 flex justify-end gap-2 border-t border-[var(--st-border)] pt-4">
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="st-btn-secondary cursor-pointer px-4 py-2 text-sm font-semibold"
              >
                Cancel
              </button>
              <button type="submit" className="st-btn-primary cursor-pointer px-4 py-2 text-sm font-semibold">
                Save Tool
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Add New Custom Tool Modal */}
      {creating && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4" role="dialog" aria-modal="true">
          <form onSubmit={handleCreateTool} className="st-card max-h-[90vh] w-full max-w-2xl overflow-y-auto p-6">
            <div className="flex items-center justify-between border-b border-[var(--st-border)] pb-3">
              <h3 className="font-display text-lg font-bold text-[var(--st-text)]">
                Add New Tool to Stark
              </h3>
              <button
                type="button"
                onClick={() => setCreating(false)}
                className="cursor-pointer rounded p-1 text-[var(--st-muted)] hover:bg-[var(--st-surface-alt)]"
              >
                <X size={18} />
              </button>
            </div>

            <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold">Tool Name</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Compress JPG or Invoice Merger"
                  value={newForm.name}
                  onChange={(e) =>
                    setNewForm({
                      ...newForm,
                      name: e.target.value,
                      slug: e.target.value.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''),
                    })
                  }
                  className="st-input w-full px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">URL Slug (/tool/...)</label>
                <input
                  type="text"
                  required
                  value={newForm.slug}
                  onChange={(e) => setNewForm({ ...newForm, slug: e.target.value })}
                  className="st-input font-mono-tabular w-full px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">Target Suite</label>
                <select
                  value={newForm.suite}
                  onChange={(e) => setNewForm({ ...newForm, suite: e.target.value as ToolSuite })}
                  className="st-input w-full px-3 py-2 text-sm"
                >
                  {SUITES.map((s) => (
                    <option key={s} value={s}>{s.toUpperCase()} Suite</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">Category</label>
                <select
                  value={newForm.category}
                  onChange={(e) => setNewForm({ ...newForm, category: e.target.value as ToolCategory })}
                  className="st-input w-full px-3 py-2 text-sm"
                >
                  {CATEGORIES.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">Underlying Code Engine</label>
                <select
                  value={newForm.engine_type}
                  onChange={(e) => setNewForm({ ...newForm, engine_type: e.target.value })}
                  className="st-input w-full px-3 py-2 text-sm"
                >
                  {ENGINE_OPTIONS.map((eng) => (
                    <option key={eng} value={eng}>{eng}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">Icon & Accent</label>
                <div className="flex gap-2">
                  <select
                    value={newForm.icon}
                    onChange={(e) => setNewForm({ ...newForm, icon: e.target.value })}
                    className="st-input flex-1 px-3 py-2 text-sm"
                  >
                    {AVAILABLE_ICON_NAMES.map((ic) => (
                      <option key={ic} value={ic}>{ic}</option>
                    ))}
                  </select>
                  <input
                    type="color"
                    value={newForm.accent_color}
                    onChange={(e) => setNewForm({ ...newForm, accent_color: e.target.value })}
                    className="h-10 w-12 cursor-pointer rounded border border-[var(--st-border)]"
                  />
                </div>
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-semibold">Description</label>
                <textarea
                  rows={2}
                  required
                  placeholder="Describe clearly what this tool helps visitors accomplish..."
                  value={newForm.description}
                  onChange={(e) => setNewForm({ ...newForm, description: e.target.value })}
                  className="st-input w-full px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div className="mt-6 flex justify-end gap-2 border-t border-[var(--st-border)] pt-4">
              <button
                type="button"
                onClick={() => setCreating(false)}
                className="st-btn-secondary cursor-pointer px-4 py-2 text-sm font-semibold"
              >
                Cancel
              </button>
              <button type="submit" className="st-btn-primary cursor-pointer px-4 py-2 text-sm font-semibold">
                Publish Tool
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
