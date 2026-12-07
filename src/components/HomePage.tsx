import { useMemo, useState } from 'react';
import {
  ArrowRight,
  Check,
  Lock,
  Search,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { useApp } from '../context/AppContext.tsx';
import { ToolIcon } from './ToolIcon.tsx';
import { AdSlot } from './AdSlot.tsx';
import type { ToolCategory } from '../shared/types.ts';

const CATEGORIES: Array<'All' | ToolCategory> = [
  'All',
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

const SHOWCASE_IMAGES = {
  desktop: '/src/assets/images/stark_desktop_workspace_1796664004704.jpg',
  mobile: '/src/assets/images/stark_mobile_scanner_1796664005842.jpg',
  business: '/src/assets/images/stark_business_team_1796664008531.jpg',
  future: '/src/assets/images/stark_future_suites_1796664007160.jpg',
};

function EditorialImage({
  src,
  alt,
  aspect = 'aspect-[4/3]',
}: {
  src: string;
  alt: string;
  aspect?: string;
}) {
  const [failed, setFailed] = useState(false);
  if (failed) {
    return (
      <div
        className={`${aspect} flex w-full items-center justify-center bg-[var(--st-surface-alt)] text-sm font-medium text-[var(--st-muted)]`}
      >
        {alt}
      </div>
    );
  }
  return (
    <div className={`${aspect} w-full overflow-hidden bg-[var(--st-surface-alt)]`}>
      <img
        src={src}
        alt={alt}
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className="h-full w-full object-cover"
      />
    </div>
  );
}

export function HomePage({ onOpenAuth }: { onOpenAuth: (tab?: 'login' | 'register' | 'admin') => void }) {
  const { tools, cms, settings, navigate } = useApp();
  const [activeCategory, setActiveCategory] = useState<'All' | ToolCategory>('All');
  const [query, setQuery] = useState('');

  const filteredTools = useMemo(() => {
    const q = query.trim().toLowerCase();
    return tools.filter((t) => {
      const catOk = activeCategory === 'All' || t.category === activeCategory;
      const qOk =
        !q ||
        t.name.toLowerCase().includes(q) ||
        t.description.toLowerCase().includes(q) ||
        t.category.toLowerCase().includes(q);
      return catOk && qOk;
    });
  }, [tools, activeCategory, query]);

  const hero = cms.hero || {
    title: 'Every tool you need to work with PDFs in one place',
    subtitle:
      'Every tool you need to use PDFs, at your fingertips. All are 100% free and processed locally in your browser — merge, split, compress, convert, rotate, unlock, and watermark PDFs in seconds.',
    body: 'Zero cloud uploads. Zero mandatory sign-ups. Built for speed and privacy.',
    cta_label: 'Explore All Tools',
  };

  const workCards = [
    {
      cms: cms.work_desktop || {
        title: 'Work offline with Desktop',
        body: 'Batch edit and manage documents locally right on your machine with zero upload latency and no cloud storage overhead.',
        cta_label: 'Launch Local Workspace',
      },
      img: SHOWCASE_IMAGES.desktop,
      action: () => navigate('/tool/merge-pdf'),
    },
    {
      cms: cms.work_mobile || {
        title: 'On-the-go with Mobile',
        body: 'Scan paper pages with your camera, sign contracts on screen, and compress attachments from anywhere.',
        cta_label: 'Open Scan to PDF',
      },
      img: SHOWCASE_IMAGES.mobile,
      action: () => navigate('/tool/scan-to-pdf'),
    },
    {
      cms: cms.work_business || {
        title: 'Built for business',
        body: 'Chain repeatable PDF Workflows, enforce local zero-upload privacy for compliance teams, and manage every tool from Stark Admin.',
        cta_label: 'Build a Workflow',
      },
      img: SHOWCASE_IMAGES.business,
      action: () => navigate('/tool/workflows'),
    },
  ];

  const premium = cms.premium_banner || {
    title: 'Get more with Stark Pro',
    subtitle:
      'Scale from solo tasks to full team pipelines with ad-free workspaces, unlimited batch workflows, and optional AI document intelligence.',
    body: 'Ad-free workspace experience|Unlimited chained PDF workflows|Optional Gemini-powered document summarization & translation|Priority access to upcoming Stark Image & Video suites',
    cta_label: 'Explore Pro Plans',
  };
  const premiumBullets = premium.body.split('|').filter(Boolean);

  const future = cms.future_suites || {
    title: 'One hub built to grow beyond PDFs',
    subtitle: 'Stark Studio is engineered as a modular platform for all digital file tools.',
    body: 'Launch with 50 free PDF, Image, Media, and Web tools today—all running locally in the browser and toggleable from Stark Admin.',
    cta_label: 'Manage Tool Suites',
  };

  const trust = cms.trust_banner || {
    title: 'Document security built into the architecture',
    subtitle:
      'Stark processes your documents directly in local browser memory over encrypted HTTPS connections, keeping confidential contracts and records strictly under your control.',
    body: 'Local Zero-Upload Processing|Encrypted HTTPS Delivery|ISO 19005 PDF/A Archival Ready|Zero Third-Party File Retention',
    cta_label: 'Open Security Tool',
  };
  const trustItems = trust.body.split('|').filter(Boolean);

  return (
    <main>
      {/* Hero + Filter + 32-Tool Grid */}
      <section className="mx-auto max-w-7xl px-4 pb-16 pt-12 sm:px-6 lg:px-8 lg:pt-16">
        <div className="mx-auto max-w-3xl text-center">
          <h1
            className="font-display font-bold tracking-tight text-[var(--st-text)]"
            style={{ fontSize: 'clamp(2.1rem, 4vw, 3.35rem)', lineHeight: 1.12 }}
          >
            {hero.title}
          </h1>
          <p className="mx-auto mt-4 max-w-2xl text-base leading-relaxed text-[var(--st-muted)] sm:text-lg">
            {hero.subtitle}
          </p>

          {/* Instant Tool Search */}
          <div className="mx-auto mt-7 max-w-xl">
            <div className="relative">
              <Search
                size={18}
                className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-[var(--st-muted)]"
              />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={`Search ${tools.length} tools — e.g. Merge, Compress, PDF to Word, OCR, Redact...`}
                aria-label="Search PDF tools"
                className="st-input h-12 w-full pl-11 pr-4 text-sm"
              />
            </div>
          </div>
        </div>

        {/* Interactive Category Filter Controls (swipeable single row on mobile, centered wrap on desktop) */}
        <div className="-mx-4 mt-8 flex flex-nowrap items-center gap-1.5 overflow-x-auto px-4 pb-2 sm:mx-0 sm:flex-wrap sm:justify-center sm:overflow-visible sm:px-0 sm:pb-0">
          {CATEGORIES.map((cat) => {
            const active = activeCategory === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setActiveCategory(cat)}
                className={`min-h-[42px] cursor-pointer rounded-[var(--st-radius)] px-3.5 py-2 text-sm font-medium whitespace-nowrap shrink-0 transition-colors ${
                  active
                    ? 'bg-[var(--st-accent)] text-[var(--st-accent-fg)]'
                    : 'border border-[var(--st-border)] bg-[var(--st-surface)] text-[var(--st-text)] hover:bg-[var(--st-surface-alt)]'
                }`}
              >
                {cat}
              </button>
            );
          })}
        </div>

        {/* 32-Tool Responsive Grid */}
        {filteredTools.length === 0 ? (
          <div className="st-card mx-auto mt-10 max-w-lg p-10 text-center">
            <p className="font-display text-lg font-semibold text-[var(--st-text)]">
              No tools matched "{query}"
            </p>
            <p className="mt-1 text-sm text-[var(--st-muted)]">
              Try clearing your search or switching back to All tools.
            </p>
            <button
              type="button"
              onClick={() => {
                setQuery('');
                setActiveCategory('All');
              }}
              className="st-btn-primary mt-5 cursor-pointer px-4 py-2 text-sm font-semibold"
            >
              Show All Tools
            </button>
          </div>
        ) : (
          <div className="mt-9 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {filteredTools.map((tool) => (
              <button
                key={tool.slug}
                type="button"
                onClick={() => navigate(`/tool/${tool.slug}`)}
                className="st-card st-card-interactive group flex cursor-pointer flex-col items-start p-5 text-left"
              >
                <div className="flex w-full items-center justify-between gap-2">
                  <div
                    className="flex h-11 w-11 items-center justify-center rounded-lg"
                    style={{ backgroundColor: `${tool.accent_color}14` }}
                  >
                    <ToolIcon name={tool.icon} color={tool.accent_color} size={22} />
                  </div>
                  {tool.is_new === 1 && (
                    <span
                      className="text-xs font-semibold"
                      style={{ color: 'var(--st-accent)' }}
                    >
                      New
                    </span>
                  )}
                </div>

                <h2 className="font-display mt-4 text-base font-semibold text-[var(--st-text)] group-hover:underline">
                  {tool.name}
                </h2>
                <p className="mt-1.5 line-clamp-3 text-sm leading-relaxed text-[var(--st-muted)]">
                  {tool.description}
                </p>
                <div className="mt-auto pt-4 text-xs text-[var(--st-muted)]">
                  <span>{tool.category}</span>
                  {tool.suite !== 'pdf' && (
                    <>
                      <span> · </span>
                      <span className="capitalize">{tool.suite} Suite</span>
                    </>
                  )}
                </div>
              </button>
            ))}
          </div>
        )}

        {/* Programmatic Ad Placement (Toggleable in Admin) */}
        <AdSlot slotKey="home_leaderboard" className="mt-12" />
      </section>

      {/* Work Your Way Editorial Showcase */}
      <section className="border-t border-[var(--st-border)] bg-[var(--st-surface)] py-16 lg:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl">
            <h2 className="font-display text-2xl font-bold tracking-tight text-[var(--st-text)] sm:text-3xl">
              Work your way
            </h2>
            <p className="mt-2 text-base text-[var(--st-muted)]">
              Fast, consistent document tooling whether you work on desktop, mobile, or across an enterprise team.
            </p>
          </div>

          <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-3">
            {workCards.map((item, idx) => (
              <article key={idx} className="st-card flex flex-col overflow-hidden">
                <EditorialImage src={item.img} alt={item.cms.title} />
                <div className="flex flex-1 flex-col p-6">
                  <h3 className="font-display text-lg font-semibold text-[var(--st-text)]">
                    {item.cms.title}
                  </h3>
                  <p className="mt-2 flex-1 text-sm leading-relaxed text-[var(--st-muted)]">
                    {item.cms.body}
                  </p>
                  <button
                    type="button"
                    onClick={item.action}
                    className="mt-5 inline-flex cursor-pointer items-center gap-1.5 text-sm font-semibold hover:underline"
                    style={{ color: 'var(--st-accent)' }}
                  >
                    <span>{item.cms.cta_label || 'Open Tool'}</span>
                    <ArrowRight size={15} />
                  </button>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* Get More With Stark Pro + Future Suites Bento */}
      <section className="border-t border-[var(--st-border)] py-16 lg:py-20">
        <div className="mx-auto max-w-7xl space-y-12 px-4 sm:px-6 lg:px-8">
          <div className="st-card grid grid-cols-1 items-stretch overflow-hidden lg:grid-cols-12">
            <div className="flex flex-col justify-center p-8 lg:col-span-7 lg:p-10">
              <p className="text-xs font-semibold tracking-wide" style={{ color: 'var(--st-accent)' }}>
                {settings.brand_name} Pro & Team Automation
              </p>
              <h2 className="font-display mt-2 text-2xl font-bold tracking-tight text-[var(--st-text)] sm:text-3xl">
                {premium.title}
              </h2>
              <p className="mt-3 text-base leading-relaxed text-[var(--st-muted)]">
                {premium.subtitle}
              </p>
              <ul className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2">
                {premiumBullets.map((line, i) => (
                  <li key={i} className="flex items-start gap-2.5 text-sm text-[var(--st-text)]">
                    <Check size={17} className="mt-0.5 shrink-0" style={{ color: 'var(--st-accent)' }} />
                    <span>{line}</span>
                  </li>
                ))}
              </ul>
              <div className="mt-7 flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={() => onOpenAuth('register')}
                  className="st-btn-primary cursor-pointer px-5 py-2.5 text-sm font-semibold"
                >
                  {premium.cta_label}
                </button>
                <button
                  type="button"
                  onClick={() => navigate('/tool/workflows')}
                  className="st-btn-secondary cursor-pointer px-5 py-2.5 text-sm font-semibold"
                >
                  Try Workflows Free
                </button>
              </div>
            </div>

            <div className="flex flex-col justify-between border-t border-[var(--st-border)] bg-[var(--st-surface-alt)] p-8 lg:col-span-5 lg:border-l lg:border-t-0 lg:p-10">
              <div>
                <div className="flex items-center gap-2 text-xs font-semibold text-[var(--st-muted)]">
                  <Sparkles size={15} style={{ color: 'var(--st-accent)' }} />
                  <span>Modular Expansion Ready</span>
                </div>
                <h3 className="font-display mt-3 text-xl font-bold text-[var(--st-text)]">
                  {future.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-[var(--st-muted)]">
                  {future.body}
                </p>
              </div>

              <div className="mt-6 overflow-hidden rounded-[var(--st-radius)] border border-[var(--st-border)]">
                <EditorialImage src={SHOWCASE_IMAGES.future} alt="Stark Multi-Suite Platform" aspect="aspect-[16/9]" />
              </div>

              <div className="mt-5 flex items-center justify-between text-xs text-[var(--st-muted)]">
                <span>PDF Active · Image, Video & Audio Suites Ready</span>
                <button
                  type="button"
                  onClick={() => navigate('/admin')}
                  className="cursor-pointer font-semibold hover:underline"
                  style={{ color: 'var(--st-accent)' }}
                >
                  Admin Suites →
                </button>
              </div>
            </div>
          </div>

          {/* Security & Trust Section */}
          <div className="mx-auto max-w-4xl text-center">
            <h2 className="font-display text-2xl font-bold tracking-tight text-[var(--st-text)] sm:text-3xl">
              {trust.title}
            </h2>
            <p className="mx-auto mt-3 max-w-2xl text-base leading-relaxed text-[var(--st-muted)]">
              {trust.subtitle}
            </p>
            <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {trustItems.map((label, idx) => (
                <div
                  key={idx}
                  className="st-card flex flex-col items-center justify-center p-5 text-center"
                >
                  {idx % 2 === 0 ? (
                    <ShieldCheck size={22} style={{ color: 'var(--st-accent)' }} />
                  ) : (
                    <Lock size={22} style={{ color: 'var(--st-accent)' }} />
                  )}
                  <p className="mt-2.5 text-sm font-semibold text-[var(--st-text)]">{label}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}
