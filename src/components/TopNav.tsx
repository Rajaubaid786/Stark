import { useEffect, useRef, useState } from 'react';
import { ChevronDown, KeyRound, Menu, Shield, User, X } from 'lucide-react';
import { useApp } from '../context/AppContext.tsx';
import { ToolIcon } from './ToolIcon.tsx';
import type { ToolCategory } from '../shared/types.ts';

const PDF_MEGA_CATEGORIES: ToolCategory[] = [
  'Organize PDF',
  'Optimize PDF',
  'Convert PDF',
  'Edit PDF',
  'PDF Security',
  'PDF Intelligence',
];

const EXTRA_MEGA_CATEGORIES: ToolCategory[] = [
  'Image Tools',
  'Media Tools',
  'Utilities & Web',
];

export function TopNav({ onOpenAuth }: { onOpenAuth: (tab?: 'login' | 'register' | 'admin') => void }) {
  const { settings, tools, user, navigate, route } = useApp();
  const [megaOpen, setMegaOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const megaRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onOutside = (e: MouseEvent) => {
      if (megaRef.current && !megaRef.current.contains(e.target as Node)) {
        setMegaOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMegaOpen(false);
        setMobileOpen(false);
      }
    };
    document.addEventListener('mousedown', onOutside);
    window.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onOutside);
      window.removeEventListener('keydown', onKey);
    };
  }, []);

  const isAdmin = user && ['super_admin', 'admin', 'editor'].includes(user.role);

  const handleNav = (path: string) => {
    setMegaOpen(false);
    setMobileOpen(false);
    navigate(path);
  };

  return (
    <header
      className="sticky top-0 z-40 border-b"
      style={{
        backgroundColor: 'var(--st-header-bg)',
        color: 'var(--st-header-text)',
        borderColor: 'var(--st-header-border)',
      }}
    >
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:gap-8 sm:px-6 lg:px-8">
        {/* Zone 1: Single clean wordmark */}
        <button
          type="button"
          onClick={() => handleNav('/')}
          className="font-display cursor-pointer text-xl font-bold tracking-tight whitespace-nowrap shrink-0"
          style={{ color: 'var(--st-header-text)' }}
        >
          {settings.brand_name}
        </button>

        {/* Zone 2: 5 concise single-line navigation links */}
        <nav className="hidden items-center gap-6 text-sm font-medium lg:flex" aria-label="Primary navigation">
          <button
            type="button"
            onClick={() => handleNav('/tool/merge-pdf')}
            className={`cursor-pointer whitespace-nowrap shrink-0 transition-opacity hover:opacity-100 ${
              route === '/tool/merge-pdf' ? 'opacity-100 underline underline-offset-4' : 'opacity-80'
            }`}
          >
            Merge PDF
          </button>
          <button
            type="button"
            onClick={() => handleNav('/tool/split-pdf')}
            className={`cursor-pointer whitespace-nowrap shrink-0 transition-opacity hover:opacity-100 ${
              route === '/tool/split-pdf' ? 'opacity-100 underline underline-offset-4' : 'opacity-80'
            }`}
          >
            Split PDF
          </button>
          <button
            type="button"
            onClick={() => handleNav('/tool/compress-pdf')}
            className={`cursor-pointer whitespace-nowrap shrink-0 transition-opacity hover:opacity-100 ${
              route === '/tool/compress-pdf' ? 'opacity-100 underline underline-offset-4' : 'opacity-80'
            }`}
          >
            Compress PDF
          </button>
          <button
            type="button"
            onClick={() => handleNav('/tool/pdf-to-word')}
            className={`cursor-pointer whitespace-nowrap shrink-0 transition-opacity hover:opacity-100 ${
              route === '/tool/pdf-to-word' ? 'opacity-100 underline underline-offset-4' : 'opacity-80'
            }`}
          >
            Convert PDF
          </button>

          <div className="relative" ref={megaRef}>
            <button
              type="button"
              onClick={() => setMegaOpen((v) => !v)}
              aria-expanded={megaOpen}
              className="flex cursor-pointer items-center gap-1 whitespace-nowrap shrink-0 opacity-85 transition-opacity hover:opacity-100"
            >
              <span>All Tools</span>
              <ChevronDown size={15} className={`transition-transform ${megaOpen ? 'rotate-180' : ''}`} />
            </button>

            {megaOpen && (
              <div
                className="fixed left-1/2 top-16 z-50 max-h-[calc(100vh-5rem)] w-[min(96vw,1080px)] -translate-x-1/2 overflow-y-auto border p-6 shadow-xl"
                style={{
                  backgroundColor: 'var(--st-surface)',
                  color: 'var(--st-text)',
                  borderColor: 'var(--st-border)',
                  borderRadius: 'var(--st-radius-lg)',
                }}
              >
                <div className="grid grid-cols-2 gap-6 md:grid-cols-3 lg:grid-cols-6">
                  {PDF_MEGA_CATEGORIES.map((cat) => {
                    const catTools = tools.filter((t) => t.category === cat);
                    return (
                      <div key={cat}>
                        <h3 className="mb-3 text-xs font-semibold tracking-wide text-[var(--st-muted)]">
                          {cat}
                        </h3>
                        <ul className="space-y-1.5">
                          {catTools.map((tool) => (
                            <li key={tool.slug}>
                              <button
                                type="button"
                                onClick={() => handleNav(`/tool/${tool.slug}`)}
                                className="flex w-full cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-left text-xs font-medium text-[var(--st-text)] transition-colors hover:bg-[var(--st-surface-alt)]"
                              >
                                <ToolIcon name={tool.icon} color={tool.accent_color} size={15} />
                                <span className="truncate">{tool.name}</span>
                              </button>
                            </li>
                          ))}
                        </ul>
                      </div>
                    );
                  })}
                </div>

                {/* Image, Media & Web Utilities Row */}
                <div className="mt-5 grid grid-cols-1 gap-5 border-t border-[var(--st-border)] pt-5 md:grid-cols-3">
                  {EXTRA_MEGA_CATEGORIES.map((cat) => {
                    const catTools = tools.filter((t) => t.category === cat);
                    if (!catTools.length) return null;
                    return (
                      <div key={cat}>
                        <h3 className="mb-2.5 text-xs font-semibold tracking-wide text-[var(--st-muted)]">
                          {cat}
                        </h3>
                        <div className="grid grid-cols-2 gap-1">
                          {catTools.map((tool) => (
                            <button
                              key={tool.slug}
                              type="button"
                              onClick={() => handleNav(`/tool/${tool.slug}`)}
                              className="flex cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-left text-xs font-medium text-[var(--st-text)] transition-colors hover:bg-[var(--st-surface-alt)]"
                            >
                              <ToolIcon name={tool.icon} color={tool.accent_color} size={14} />
                              <span className="truncate">{tool.name}</span>
                            </button>
                          ))}
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--st-border)] pt-4 text-xs text-[var(--st-muted)]">
                  <span>{tools.length} active browser-first tools · PDF, Image, Media & Web Suites</span>
                  <button
                    type="button"
                    onClick={() => handleNav('/tool/workflows')}
                    className="cursor-pointer font-semibold hover:underline"
                    style={{ color: 'var(--st-accent)' }}
                  >
                    Automated PDF Workflows →
                  </button>
                </div>
              </div>
            )}
          </div>
        </nav>

        {/* Zone 3: Primary action + mobile menu button */}
        <div className="flex items-center gap-2 shrink-0">
          {isAdmin ? (
            <>
              <button
                type="button"
                onClick={() => onOpenAuth('login')}
                aria-label="Account and change password"
                title="Account & Change Password"
                className="hidden h-10 w-10 cursor-pointer items-center justify-center rounded-md border border-current/20 opacity-85 transition-opacity hover:opacity-100 sm:flex"
              >
                <KeyRound size={16} />
              </button>
              <button
                type="button"
                onClick={() => handleNav('/admin')}
                className="st-btn-primary flex min-h-[40px] cursor-pointer items-center gap-2 px-3.5 py-2 text-xs font-semibold whitespace-nowrap shrink-0 sm:px-4 sm:text-sm"
              >
                <Shield size={15} />
                <span>Admin</span>
              </button>
            </>
          ) : user ? (
            <button
              type="button"
              onClick={() => onOpenAuth('login')}
              className="st-btn-primary flex min-h-[40px] cursor-pointer items-center gap-2 px-3.5 py-2 text-xs font-semibold whitespace-nowrap shrink-0 sm:px-4 sm:text-sm"
            >
              <User size={15} />
              <span className="max-w-[96px] truncate sm:max-w-[120px]">{user.name}</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => onOpenAuth('login')}
              className="st-btn-primary min-h-[40px] cursor-pointer px-3.5 py-2 text-xs font-semibold whitespace-nowrap shrink-0 sm:px-4 sm:text-sm"
            >
              Sign In
            </button>
          )}

          <button
            type="button"
            aria-label="Toggle navigation menu"
            aria-expanded={mobileOpen}
            onClick={() => setMobileOpen((v) => !v)}
            className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-md border border-current/20 lg:hidden"
          >
            {mobileOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>
      </div>

      {/* Responsive Mobile & Tablet Navigation Drawer */}
      {mobileOpen && (
        <div
          className="max-h-[calc(100vh-4rem)] overflow-y-auto border-t px-4 py-4 lg:hidden"
          style={{
            backgroundColor: 'var(--st-surface)',
            color: 'var(--st-text)',
            borderColor: 'var(--st-border)',
          }}
        >
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {[
              { label: `All ${tools.length} Tools`, path: '/' },
              { label: 'Merge PDF', path: '/tool/merge-pdf' },
              { label: 'Split PDF', path: '/tool/split-pdf' },
              { label: 'Compress PDF', path: '/tool/compress-pdf' },
              { label: 'PDF to Word', path: '/tool/pdf-to-word' },
              { label: 'Edit PDF', path: '/tool/edit-pdf' },
              { label: 'Compress Image', path: '/tool/compress-image' },
              { label: 'Resize Image', path: '/tool/resize-image' },
              { label: 'QR Generator', path: '/tool/qr-generator' },
              { label: 'ZIP Archiver', path: '/tool/zip-tools' },
              { label: 'PDF Workflows', path: '/tool/workflows' },
              { label: 'Admin Portal', path: '/admin' },
            ].map((item) => (
              <button
                key={item.path}
                type="button"
                onClick={() => handleNav(item.path)}
                className="min-h-[44px] cursor-pointer rounded-md border border-[var(--st-border)] bg-[var(--st-surface-alt)] px-3 py-2 text-left text-sm font-medium text-[var(--st-text)]"
              >
                {item.label}
              </button>
            ))}
          </div>

          {user && (
            <div className="mt-3 border-t border-[var(--st-border)] pt-3">
              <button
                type="button"
                onClick={() => {
                  setMobileOpen(false);
                  onOpenAuth('login');
                }}
                className="st-btn-secondary flex min-h-[44px] w-full cursor-pointer items-center justify-center gap-2 px-4 py-2 text-sm font-semibold"
              >
                <KeyRound size={15} />
                <span>Account & Change Password</span>
              </button>
            </div>
          )}
        </div>
      )}
    </header>
  );
}
