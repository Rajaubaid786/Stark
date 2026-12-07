import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { AppProvider, useApp } from './context/AppContext.tsx';
import { applyPageSeo } from './lib/seo.ts';
import { TopNav } from './components/TopNav.tsx';
import { Footer } from './components/Footer.tsx';
import { HomePage } from './components/HomePage.tsx';
import { ToolWorkspace } from './components/ToolWorkspace.tsx';
import { AuthModal } from './components/AuthModal.tsx';
import { AdminPortal } from './components/admin/AdminPortal.tsx';

function StarkRouter() {
  const { loading, settings, tools, route, navigate, toasts, dismissToast } = useApp();
  const [authModal, setAuthModal] = useState<{ open: boolean; tab: 'login' | 'register' | 'admin' }>({
    open: false,
    tab: 'login',
  });

  const isAdminRoute = route === '/admin' || route.startsWith('/admin/');
  const toolMatch = route.match(/^\/tool\/([a-z0-9-]+)\/?$/i);
  const activeTool = toolMatch ? tools.find((t) => t.slug === toolMatch[1].toLowerCase()) || null : null;

  useEffect(() => {
    if (loading) return;
    if (isAdminRoute) {
      applyPageSeo(settings, null, 'Admin Portal');
    } else if (activeTool) {
      applyPageSeo(settings, activeTool);
    } else {
      applyPageSeo(settings, null);
    }
  }, [loading, settings, activeTool, isAdminRoute]);

  const openAuth = (tab: 'login' | 'register' | 'admin' = 'login') => {
    setAuthModal({ open: true, tab });
  };

  return (
    <div className="min-h-screen bg-[var(--st-bg)] text-[var(--st-text)]">
      {isAdminRoute ? (
        <AdminPortal />
      ) : (
        <div className="flex min-h-screen flex-col">
          <TopNav onOpenAuth={openAuth} />
          <div className="flex-1">
            {loading ? (
              <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
                <div className="mx-auto h-10 w-80 animate-pulse rounded bg-[var(--st-surface-alt)]" />
                <div className="mt-10 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                  {Array.from({ length: 8 }).map((_, i) => (
                    <div key={i} className="h-44 animate-pulse rounded-lg bg-[var(--st-surface-alt)]" />
                  ))}
                </div>
              </div>
            ) : toolMatch ? (
              activeTool ? (
                <ToolWorkspace tool={activeTool} />
              ) : (
                <main className="mx-auto max-w-xl px-4 py-20 text-center">
                  <div className="st-card p-8">
                    <h1 className="font-display text-2xl font-bold text-[var(--st-text)]">
                      Tool Currently Unavailable
                    </h1>
                    <p className="mt-2 text-sm text-[var(--st-muted)]">
                      This tool is either disabled in Stark Admin or the URL does not match an active utility.
                    </p>
                    <button
                      type="button"
                      onClick={() => navigate('/')}
                      className="st-btn-primary mt-6 cursor-pointer px-5 py-2.5 text-sm font-semibold"
                    >
                      Browse All Active Tools
                    </button>
                  </div>
                </main>
              )
            ) : (
              <HomePage onOpenAuth={openAuth} />
            )}
          </div>
          <Footer onOpenAuth={openAuth} />
        </div>
      )}

      <AuthModal
        open={authModal.open}
        initialTab={authModal.tab}
        onClose={() => setAuthModal((prev) => ({ ...prev, open: false }))}
      />

      {/* Toast Stack */}
      {toasts.length > 0 && (
        <div
          aria-live="polite"
          className="fixed bottom-4 left-4 right-4 z-50 flex flex-col gap-2 sm:left-auto sm:right-4 sm:max-w-sm"
        >
          {toasts.map((t) => (
            <div
              key={t.id}
              className="st-card flex items-center justify-between gap-3 px-4 py-3 text-sm shadow-lg"
            >
              <span
                className={
                  t.type === 'error'
                    ? 'font-medium text-red-600 dark:text-red-400'
                    : t.type === 'success'
                      ? 'font-medium text-emerald-700 dark:text-emerald-400'
                      : 'font-medium text-[var(--st-text)]'
                }
              >
                {t.text}
              </span>
              <button
                type="button"
                onClick={() => dismissToast(t.id)}
                aria-label="Dismiss notification"
                className="cursor-pointer text-[var(--st-muted)] hover:text-[var(--st-text)]"
              >
                <X size={14} />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <AppProvider>
      <StarkRouter />
    </AppProvider>
  );
}
