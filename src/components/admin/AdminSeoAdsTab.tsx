import React, { useState } from 'react';
import { ExternalLink, Globe, Megaphone, Save } from 'lucide-react';
import { useApp } from '../../context/AppContext.tsx';
import { apiRequest } from '../../lib/api.ts';
import type { AdPlacement } from '../../shared/types.ts';

export function AdminSeoAdsTab() {
  const { settings, ads, refreshBootstrap, toast } = useApp();
  const [seoTitle, setSeoTitle] = useState(settings.global_seo_title);
  const [seoDesc, setSeoDesc] = useState(settings.global_seo_description);
  const [adsEnabled, setAdsEnabled] = useState(settings.ads_enabled);
  const [publisherId, setPublisherId] = useState(settings.adsense_publisher_id);
  const [saving, setSaving] = useState(false);

  const handleSaveGlobal = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await apiRequest('/api/admin/settings', {
        method: 'PUT',
        body: JSON.stringify({
          global_seo_title: seoTitle,
          global_seo_description: seoDesc,
          ads_enabled: adsEnabled,
          adsense_publisher_id: publisherId,
        }),
      });
      await refreshBootstrap();
      toast('SEO and AdSense monetization settings saved.', 'success');
    } catch (err: unknown) {
      toast(err instanceof Error ? err.message : 'Save failed.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const toggleAdSlot = async (slot: AdPlacement) => {
    try {
      await apiRequest(`/api/admin/ads/${slot.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ is_enabled: slot.is_enabled ? 0 : 1 }),
      });
      await refreshBootstrap();
      toast(`${slot.label} ${slot.is_enabled ? 'disabled' : 'enabled'}.`, 'success');
    } catch (err: unknown) {
      toast(err instanceof Error ? err.message : 'Update failed.', 'error');
    }
  };

  const updateAdSlotId = async (slot: AdPlacement, nextSlotId: string) => {
    try {
      await apiRequest(`/api/admin/ads/${slot.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ ad_slot_id: nextSlotId }),
      });
      await refreshBootstrap();
      toast(`Updated Slot ID for ${slot.label}.`, 'success');
    } catch (err: unknown) {
      toast(err instanceof Error ? err.message : 'Update failed.', 'error');
    }
  };

  return (
    <div className="space-y-8">
      {/* Global SEO Form */}
      <form onSubmit={handleSaveGlobal} className="st-card space-y-5 p-6">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--st-border)] pb-3">
          <div className="flex items-center gap-2">
            <Globe size={18} style={{ color: 'var(--st-accent)' }} />
            <h2 className="font-display text-lg font-bold text-[var(--st-text)]">
              Organic SEO & Search Indexing
            </h2>
          </div>
          <div className="flex items-center gap-3 text-xs font-semibold">
            <a
              href="/sitemap.xml"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 hover:underline"
              style={{ color: 'var(--st-accent)' }}
            >
              <span>Inspect sitemap.xml</span>
              <ExternalLink size={12} />
            </a>
            <a
              href="/robots.txt"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 hover:underline"
              style={{ color: 'var(--st-accent)' }}
            >
              <span>Inspect robots.txt</span>
              <ExternalLink size={12} />
            </a>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4">
          <div>
            <div className="mb-1 flex items-center justify-between text-xs">
              <label className="font-semibold">Global Homepage Title</label>
              <span className="font-mono-tabular text-[var(--st-muted)]">
                {seoTitle.length} chars (target 30–60)
              </span>
            </div>
            <input
              type="text"
              value={seoTitle}
              onChange={(e) => setSeoTitle(e.target.value)}
              className="st-input w-full px-3 py-2 text-sm"
            />
          </div>

          <div>
            <div className="mb-1 flex items-center justify-between text-xs">
              <label className="font-semibold">Global Meta Description</label>
              <span className="font-mono-tabular text-[var(--st-muted)]">
                {seoDesc.length} chars (target 120–160)
              </span>
            </div>
            <textarea
              rows={2}
              value={seoDesc}
              onChange={(e) => setSeoDesc(e.target.value)}
              className="st-input w-full px-3 py-2 text-sm"
            />
          </div>

          {/* Search Snippet Preview */}
          <div className="rounded-lg border border-[var(--st-border)] bg-[var(--st-surface-alt)] p-4">
            <p className="text-xs font-semibold text-[var(--st-muted)]">Google Search Result Preview</p>
            <p className="mt-2 text-base font-semibold text-blue-700 dark:text-blue-400">{seoTitle}</p>
            <p className="font-mono-tabular text-xs text-emerald-700 dark:text-emerald-400">
              {window.location.origin}/
            </p>
            <p className="mt-1 text-xs leading-relaxed text-[var(--st-muted)]">{seoDesc}</p>
          </div>
        </div>

        {/* AdSense Master Control */}
        <div className="border-t border-[var(--st-border)] pt-5">
          <div className="flex items-center gap-2">
            <Megaphone size={18} style={{ color: 'var(--st-accent)' }} />
            <h3 className="font-display text-base font-bold text-[var(--st-text)]">
              AdSense & Revenue Monetization
            </h3>
          </div>

          <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
            <label className="flex cursor-pointer items-center justify-between rounded-lg border border-[var(--st-border)] bg-[var(--st-surface-alt)] px-4 py-3 text-sm font-medium">
              <span>Enable Site-Wide Ad Placements</span>
              <input
                type="checkbox"
                checked={adsEnabled}
                onChange={(e) => setAdsEnabled(e.target.checked)}
                className="h-4 w-4"
              />
            </label>

            <div>
              <label className="mb-1 block text-xs font-semibold">
                Google AdSense Publisher ID (e.g. ca-pub-1234567890123456)
              </label>
              <input
                type="text"
                value={publisherId}
                onChange={(e) => setPublisherId(e.target.value)}
                placeholder="ca-pub-xxxxxxxxxxxxxxxx"
                className="st-input font-mono-tabular w-full px-3 py-2 text-sm"
              />
            </div>
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="st-btn-primary inline-flex cursor-pointer items-center gap-2 px-5 py-2 text-sm font-semibold disabled:opacity-60"
          >
            <Save size={15} />
            <span>{saving ? 'Saving...' : 'Save SEO & AdSense Config'}</span>
          </button>
        </div>
      </form>

      {/* Individual Ad Placement Controls */}
      <div className="st-card overflow-x-auto">
        <div className="border-b border-[var(--st-border)] px-5 py-4">
          <h3 className="font-display text-base font-bold text-[var(--st-text)]">
            Programmatic Ad Slots
          </h3>
          <p className="mt-0.5 text-xs text-[var(--st-muted)]">
            Control each ad slot independently to balance user experience and revenue RPM.
          </p>
        </div>
        <table className="w-full border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-[var(--st-border)] bg-[var(--st-surface-alt)] text-xs font-semibold text-[var(--st-muted)]">
              <th className="px-4 py-3">Placement</th>
              <th className="px-4 py-3">Format</th>
              <th className="px-4 py-3">Ad Slot ID</th>
              <th className="px-4 py-3 text-right">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--st-border)]">
            {ads.map((slot) => (
              <tr key={slot.id}>
                <td className="px-4 py-3">
                  <p className="font-semibold text-[var(--st-text)]">{slot.label}</p>
                  <p className="text-xs text-[var(--st-muted)]">{slot.location}</p>
                </td>
                <td className="px-4 py-3 text-xs text-[var(--st-muted)]">{slot.format}</td>
                <td className="px-4 py-3">
                  <input
                    type="text"
                    defaultValue={slot.ad_slot_id}
                    onBlur={(e) => {
                      if (e.target.value !== slot.ad_slot_id) {
                        updateAdSlotId(slot, e.target.value);
                      }
                    }}
                    className="st-input font-mono-tabular w-48 px-2.5 py-1 text-xs"
                  />
                </td>
                <td className="px-4 py-3 text-right">
                  <button
                    type="button"
                    onClick={() => toggleAdSlot(slot)}
                    className={`cursor-pointer rounded-md px-3 py-1.5 text-xs font-semibold ${
                      slot.is_enabled
                        ? 'bg-emerald-600 text-white'
                        : 'border border-[var(--st-border)] bg-[var(--st-surface-alt)] text-[var(--st-muted)]'
                    }`}
                  >
                    {slot.is_enabled ? 'Active' : 'Paused'}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
