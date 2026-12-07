import { useState } from 'react';
import { Globe, Lock, ShieldCheck, X } from 'lucide-react';
import { useApp } from '../context/AppContext.tsx';

type LegalDocKey = 'security' | 'privacy' | 'terms' | 'cookies' | null;

const LEGAL_COPY: Record<Exclude<LegalDocKey, null>, { title: string; paragraphs: string[] }> = {
  security: {
    title: 'Security & Zero-Upload Architecture',
    paragraphs: [
      'Stark processes PDF documents directly inside your browser memory using deterministic client-side WebAssembly and JavaScript libraries. Your uploaded documents never leave your device for standard PDF operations.',
      'All network communication runs exclusively over encrypted HTTPS connections. Administrative controls are protected by salted scrypt password hashing, role-based access enforcement, and timestamped audit logs.',
      'Optional AI summarization and translation are turned off by default and strictly controlled by your site administrator.',
    ],
  },
  privacy: {
    title: 'Privacy Policy',
    paragraphs: [
      'Stark collects zero contents, filenames, or personal text from documents processed in our browser-first PDF tools. Anonymized aggregate tool run counts are stored solely to measure tool popularity.',
      'If you register an account, only your email address, display name, and salted password hash are stored in our database. We never sell personal data to third parties.',
      'Advertising partners such as Google AdSense may serve contextual or consent-based ads on free tool pages in accordance with regional privacy regulations.',
    ],
  },
  terms: {
    title: 'Terms & Conditions',
    paragraphs: [
      'By using Stark, you confirm that you have the legal right to edit, merge, unlock, or convert the files you process in your browser.',
      'Free browser tools are provided as-is without storage warranties. Always retain backups of original mission-critical legal or financial records.',
    ],
  },
  cookies: {
    title: 'Cookie Policy',
    paragraphs: [
      'Stark operates with minimal essential browser storage and keeps admin session credentials in memory rather than persistent local storage.',
      'When AdSense placements are activated by the platform owner, standard advertising consent signals govern non-essential cookies.',
    ],
  },
};

export function Footer({ onOpenAuth }: { onOpenAuth: (tab?: 'login' | 'register' | 'admin') => void }) {
  const { settings, navigate } = useApp();
  const [legalDoc, setLegalDoc] = useState<LegalDocKey>(null);
  const [lang, setLang] = useState('English');

  return (
    <footer className="border-t border-[var(--st-border)] bg-[var(--st-surface)] text-[var(--st-text)]">
      <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="grid grid-cols-2 gap-8 md:grid-cols-5">
          <div>
            <h3 className="font-display text-sm font-semibold text-[var(--st-text)]">Product</h3>
            <ul className="mt-4 space-y-2.5 text-sm text-[var(--st-muted)]">
              <li>
                <button type="button" onClick={() => navigate('/')} className="cursor-pointer hover:text-[var(--st-text)]">
                  Home
                </button>
              </li>
              <li>
                <button type="button" onClick={() => navigate('/tool/workflows')} className="cursor-pointer hover:text-[var(--st-text)]">
                  Workflows
                </button>
              </li>
              <li>
                <button type="button" onClick={() => navigate('/tool/merge-pdf')} className="cursor-pointer hover:text-[var(--st-text)]">
                  Merge PDF
                </button>
              </li>
              <li>
                <button type="button" onClick={() => navigate('/tool/compress-pdf')} className="cursor-pointer hover:text-[var(--st-text)]">
                  Compress PDF
                </button>
              </li>
              <li>
                <button type="button" onClick={() => navigate('/tool/ocr-pdf')} className="cursor-pointer hover:text-[var(--st-text)]">
                  OCR PDF
                </button>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="font-display text-sm font-semibold text-[var(--st-text)]">Resources</h3>
            <ul className="mt-4 space-y-2.5 text-sm text-[var(--st-muted)]">
              <li>
                <button type="button" onClick={() => navigate('/tool/scan-to-pdf')} className="cursor-pointer hover:text-[var(--st-text)]">
                  Stark Mobile Scan
                </button>
              </li>
              <li>
                <button type="button" onClick={() => navigate('/tool/sign-pdf')} className="cursor-pointer hover:text-[var(--st-text)]">
                  Stark Sign
                </button>
              </li>
              <li>
                <button type="button" onClick={() => navigate('/tool/pdf-to-markdown')} className="cursor-pointer hover:text-[var(--st-text)]">
                  PDF to Markdown
                </button>
              </li>
              <li>
                <a href="/sitemap.xml" target="_blank" rel="noreferrer" className="hover:text-[var(--st-text)]">
                  XML Sitemap
                </a>
              </li>
              <li>
                <a href="/robots.txt" target="_blank" rel="noreferrer" className="hover:text-[var(--st-text)]">
                  Robots.txt
                </a>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="font-display text-sm font-semibold text-[var(--st-text)]">Solutions</h3>
            <ul className="mt-4 space-y-2.5 text-sm text-[var(--st-muted)]">
              <li>
                <button type="button" onClick={() => navigate('/tool/pdf-to-pdfa')} className="cursor-pointer hover:text-[var(--st-text)]">
                  Business Archiving
                </button>
              </li>
              <li>
                <button type="button" onClick={() => navigate('/tool/ai-summarizer')} className="cursor-pointer hover:text-[var(--st-text)]">
                  Education & Research
                </button>
              </li>
              <li>
                <button type="button" onClick={() => navigate('/tool/redact-pdf')} className="cursor-pointer hover:text-[var(--st-text)]">
                  Legal Redaction
                </button>
              </li>
              <li>
                <button type="button" onClick={() => navigate('/tool/pdf-forms')} className="cursor-pointer hover:text-[var(--st-text)]">
                  Interactive Forms
                </button>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="font-display text-sm font-semibold text-[var(--st-text)]">Legal</h3>
            <ul className="mt-4 space-y-2.5 text-sm text-[var(--st-muted)]">
              <li>
                <button type="button" onClick={() => setLegalDoc('security')} className="cursor-pointer hover:text-[var(--st-text)]">
                  Security
                </button>
              </li>
              <li>
                <button type="button" onClick={() => setLegalDoc('privacy')} className="cursor-pointer hover:text-[var(--st-text)]">
                  Privacy policy
                </button>
              </li>
              <li>
                <button type="button" onClick={() => setLegalDoc('terms')} className="cursor-pointer hover:text-[var(--st-text)]">
                  Terms & conditions
                </button>
              </li>
              <li>
                <button type="button" onClick={() => setLegalDoc('cookies')} className="cursor-pointer hover:text-[var(--st-text)]">
                  Cookies
                </button>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="font-display text-sm font-semibold text-[var(--st-text)]">Platform</h3>
            <ul className="mt-4 space-y-2.5 text-sm text-[var(--st-muted)]">
              <li>
                <button type="button" onClick={() => navigate('/admin')} className="cursor-pointer font-medium hover:text-[var(--st-text)]">
                  Admin Console
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onOpenAuth('register')} className="cursor-pointer hover:text-[var(--st-text)]">
                  Create Free Account
                </button>
              </li>
              <li>
                <a href={`mailto:${settings.support_email}`} className="hover:text-[var(--st-text)]">
                  Contact Support
                </a>
              </li>
              <li className="pt-2">
                <label className="sr-only" htmlFor="stark-lang-select">
                  Language
                </label>
                <div className="inline-flex items-center gap-2 rounded-md border border-[var(--st-border)] bg-[var(--st-surface-alt)] px-2.5 py-1.5 text-xs">
                  <Globe size={14} />
                  <select
                    id="stark-lang-select"
                    value={lang}
                    onChange={(e) => setLang(e.target.value)}
                    className="bg-transparent text-[var(--st-text)] focus:outline-none"
                  >
                    <option value="English">English</option>
                    <option value="Español">Español</option>
                    <option value="Français">Français</option>
                    <option value="Deutsch">Deutsch</option>
                    <option value="Português">Português</option>
                  </select>
                </div>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-12 flex flex-col items-start justify-between gap-4 border-t border-[var(--st-border)] pt-6 text-xs text-[var(--st-muted)] sm:flex-row sm:items-center">
          <p>{settings.footer_copyright}</p>
          <div className="flex flex-wrap items-center gap-4">
            <span className="inline-flex items-center gap-1.5">
              <Lock size={13} />
              HTTPS Encrypted
            </span>
            <span>·</span>
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck size={13} />
              Zero-Upload Browser Engine
            </span>
          </div>
        </div>
      </div>

      {legalDoc && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="st-card max-h-[85vh] w-full max-w-xl overflow-y-auto p-6">
            <div className="flex items-start justify-between gap-4">
              <h2 className="font-display text-xl font-bold text-[var(--st-text)]">
                {LEGAL_COPY[legalDoc].title}
              </h2>
              <button
                type="button"
                onClick={() => setLegalDoc(null)}
                className="cursor-pointer rounded-md p-1.5 text-[var(--st-muted)] hover:bg-[var(--st-surface-alt)]"
                aria-label="Close dialog"
              >
                <X size={18} />
              </button>
            </div>
            <div className="mt-4 space-y-3 text-sm leading-relaxed text-[var(--st-muted)]">
              {LEGAL_COPY[legalDoc].paragraphs.map((p, i) => (
                <p key={i}>{p}</p>
              ))}
            </div>
            <div className="mt-6 flex justify-end">
              <button
                type="button"
                onClick={() => setLegalDoc(null)}
                className="st-btn-primary cursor-pointer px-4 py-2 text-sm font-semibold"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </footer>
  );
}
