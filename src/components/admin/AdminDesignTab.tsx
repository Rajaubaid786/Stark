import React, { useState } from 'react';
import { Check, Palette } from 'lucide-react';
import { useApp } from '../../context/AppContext.tsx';
import { apiRequest } from '../../lib/api.ts';
import { applyDesignSystem, DESIGN_SYSTEM_LIST } from '../../lib/themes.ts';
import type { DesignSystemId } from '../../shared/types.ts';

export function AdminDesignTab() {
  const { settings, refreshBootstrap, toast } = useApp();
  const [selectedTheme, setSelectedTheme] = useState<DesignSystemId>(settings.active_theme);
  const [brandName, setBrandName] = useState(settings.brand_name);
  const [tagline, setTagline] = useState(settings.brand_tagline);
  const [customAccent, setCustomAccent] = useState(settings.custom_accent);
  const [supportEmail, setSupportEmail] = useState(settings.support_email);
  const [copyright, setCopyright] = useState(settings.footer_copyright);
  const [saving, setSaving] = useState(false);

  const handleSelectTheme = async (id: DesignSystemId) => {
    setSelectedTheme(id);
    applyDesignSystem(id, customAccent);
    try {
      await apiRequest('/api/admin/settings', {
        method: 'PUT',
        body: JSON.stringify({ active_theme: id }),
      });
      await refreshBootstrap();
      toast(`Switched live design system to ${id.toUpperCase()}.`, 'success');
    } catch (err: unknown) {
      toast(err instanceof Error ? err.message : 'Theme switch failed.', 'error');
    }
  };

  const handleSaveBrand = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await apiRequest('/api/admin/settings', {
        method: 'PUT',
        body: JSON.stringify({
          active_theme: selectedTheme,
          brand_name: brandName,
          brand_tagline: tagline,
          custom_accent: customAccent,
          support_email: supportEmail,
          footer_copyright: copyright,
        }),
      });
      await refreshBootstrap();
      toast('Brand & design system settings saved.', 'success');
    } catch (err: unknown) {
      toast(err instanceof Error ? err.message : 'Could not save settings.', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-8">
      <div>
        <h2 className="font-display text-xl font-bold text-[var(--st-text)]">
          Design Systems Studio (6 Curated Systems)
        </h2>
        <p className="mt-1 text-sm text-[var(--st-muted)]">
          Click any design system below to transform the entire platform live — typography, color tokens, radii, and dark/light posture update instantaneously for all visitors.
        </p>
      </div>

      {/* 6 Design System Cards */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
        {DESIGN_SYSTEM_LIST.map((ds) => {
          const active = selectedTheme === ds.id;
          return (
            <button
              key={ds.id}
              type="button"
              onClick={() => handleSelectTheme(ds.id)}
              className={`st-card flex cursor-pointer flex-col items-start p-5 text-left transition-all ${
                active ? 'ring-2 ring-[var(--st-accent)]' : 'hover:border-[var(--st-accent)]'
              }`}
            >
              <div className="flex w-full items-center justify-between gap-2">
                <span className="font-display text-base font-bold text-[var(--st-text)]">
                  {ds.name}
                </span>
                {active && (
                  <span
                    className="inline-flex items-center gap-1 text-xs font-semibold"
                    style={{ color: 'var(--st-accent)' }}
                  >
                    <Check size={14} /> Active
                  </span>
                )}
              </div>
              <p className="mt-1 text-xs font-medium text-[var(--st-muted)]">{ds.subtitle}</p>
              <p className="mt-2.5 text-xs leading-relaxed text-[var(--st-muted)]">{ds.mood}</p>

              {/* Palette Swatches */}
              <div className="mt-4 flex w-full items-center gap-2">
                {ds.swatches.map((hex, i) => (
                  <div
                    key={i}
                    className="h-7 flex-1 rounded border border-black/15"
                    style={{ backgroundColor: hex }}
                    title={hex}
                  />
                ))}
              </div>

              <div className="mt-3 flex w-full items-center justify-between text-[11px] text-[var(--st-muted)]">
                <span>{ds.isDark ? 'Dark Mode' : 'Light Mode'}</span>
                <span className="truncate">{ds.tokens.fontDisplay.split(',')[0].replaceAll('"', '')}</span>
              </div>
            </button>
          );
        })}
      </div>

      {/* Brand Identity & Custom Accent Override */}
      <form onSubmit={handleSaveBrand} className="st-card p-6">
        <div className="flex items-center gap-2 border-b border-[var(--st-border)] pb-3">
          <Palette size={18} style={{ color: 'var(--st-accent)' }} />
          <h3 className="font-display text-base font-bold text-[var(--st-text)]">
            Brand Identity & Accent Override
          </h3>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-semibold">Platform Brand Name</label>
            <input
              type="text"
              required
              value={brandName}
              onChange={(e) => setBrandName(e.target.value)}
              className="st-input w-full px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold">Support Email</label>
            <input
              type="email"
              value={supportEmail}
              onChange={(e) => setSupportEmail(e.target.value)}
              className="st-input w-full px-3 py-2 text-sm"
            />
          </div>
          <div className="md:col-span-2">
            <label className="mb-1 block text-xs font-semibold">Brand Tagline</label>
            <input
              type="text"
              value={tagline}
              onChange={(e) => setTagline(e.target.value)}
              className="st-input w-full px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold">
              Optional Accent Color Override (leave blank to use theme default)
            </label>
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={customAccent}
                onChange={(e) => {
                  setCustomAccent(e.target.value);
                  if (/^#[0-9a-fA-F]{6}$/.test(e.target.value) || e.target.value === '') {
                    applyDesignSystem(selectedTheme, e.target.value);
                  }
                }}
                placeholder="#E5322D or blank"
                className="st-input font-mono-tabular flex-1 px-3 py-2 text-sm"
              />
              {customAccent && (
                <button
                  type="button"
                  onClick={() => {
                    setCustomAccent('');
                    applyDesignSystem(selectedTheme, '');
                  }}
                  className="st-btn-secondary cursor-pointer px-3 py-2 text-xs font-semibold"
                >
                  Reset
                </button>
              )}
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold">Footer Copyright Notice</label>
            <input
              type="text"
              value={copyright}
              onChange={(e) => setCopyright(e.target.value)}
              className="st-input w-full px-3 py-2 text-sm"
            />
          </div>
        </div>

        <div className="mt-6 flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="st-btn-primary cursor-pointer px-5 py-2 text-sm font-semibold disabled:opacity-60"
          >
            {saving ? 'Saving...' : 'Save Brand Identity'}
          </button>
        </div>
      </form>
    </div>
  );
}
