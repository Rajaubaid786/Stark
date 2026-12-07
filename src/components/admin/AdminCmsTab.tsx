import React, { useEffect, useState } from 'react';
import { Save } from 'lucide-react';
import { useApp } from '../../context/AppContext.tsx';
import { apiRequest } from '../../lib/api.ts';

const SECTION_LABELS: Record<string, string> = {
  hero: 'Homepage Hero Banner',
  work_desktop: 'Work Your Way — Desktop',
  work_mobile: 'Work Your Way — Mobile',
  work_business: 'Work Your Way — Business',
  premium_banner: 'Stark Pro Banner (pipe-separated bullets)',
  future_suites: 'Future Suites Teaser (Image / Video / Audio)',
  trust_banner: 'Security & Trust Strip (pipe-separated items)',
};

export function AdminCmsTab() {
  const { cms, refreshBootstrap, toast } = useApp();
  const keys = Object.keys(SECTION_LABELS);
  const [activeKey, setActiveKey] = useState(keys[0]);
  const [title, setTitle] = useState('');
  const [subtitle, setSubtitle] = useState('');
  const [body, setBody] = useState('');
  const [ctaLabel, setCtaLabel] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const sec = cms[activeKey];
    if (sec) {
      setTitle(sec.title);
      setSubtitle(sec.subtitle);
      setBody(sec.body);
      setCtaLabel(sec.cta_label);
    }
  }, [activeKey, cms]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await apiRequest(`/api/admin/cms/${activeKey}`, {
        method: 'PUT',
        body: JSON.stringify({ title, subtitle, body, cta_label: ctaLabel }),
      });
      await refreshBootstrap();
      toast(`Published updates to "${SECTION_LABELS[activeKey]}".`, 'success');
    } catch (err: unknown) {
      toast(err instanceof Error ? err.message : 'Save failed.', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-xl font-bold text-[var(--st-text)]">
          CMS & Homepage Content Editor
        </h2>
        <p className="mt-1 text-sm text-[var(--st-muted)]">
          Modify headlines, descriptions, feature bullet points, and button labels live across Stark without touching source code.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="space-y-1.5 lg:col-span-4">
          {keys.map((k) => (
            <button
              key={k}
              type="button"
              onClick={() => setActiveKey(k)}
              className={`w-full cursor-pointer rounded-lg border px-3.5 py-2.5 text-left text-sm font-medium transition-colors ${
                activeKey === k
                  ? 'border-[var(--st-accent)] bg-[var(--st-surface-alt)] font-semibold text-[var(--st-text)]'
                  : 'border-[var(--st-border)] bg-[var(--st-surface)] text-[var(--st-muted)] hover:text-[var(--st-text)]'
              }`}
            >
              {SECTION_LABELS[k]}
            </button>
          ))}
        </div>

        <form onSubmit={handleSave} className="st-card space-y-4 p-6 lg:col-span-8">
          <h3 className="font-display text-base font-bold text-[var(--st-text)]">
            {SECTION_LABELS[activeKey]}
          </h3>
          <div>
            <label className="mb-1 block text-xs font-semibold">Heading / Title</label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="st-input w-full px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold">Subtitle</label>
            <textarea
              rows={2}
              value={subtitle}
              onChange={(e) => setSubtitle(e.target.value)}
              className="st-input w-full px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold">
              Body Copy (use | between items for bullet lists)
            </label>
            <textarea
              rows={4}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              className="st-input w-full px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold">Primary Action Label</label>
            <input
              type="text"
              value={ctaLabel}
              onChange={(e) => setCtaLabel(e.target.value)}
              className="st-input w-full max-w-sm px-3 py-2 text-sm"
            />
          </div>
          <div className="flex justify-end border-t border-[var(--st-border)] pt-4">
            <button
              type="submit"
              disabled={saving}
              className="st-btn-primary inline-flex cursor-pointer items-center gap-2 px-5 py-2 text-sm font-semibold disabled:opacity-60"
            >
              <Save size={15} />
              <span>{saving ? 'Publishing...' : 'Publish Content'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
