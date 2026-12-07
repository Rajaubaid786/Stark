import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { DEFAULT_SETTINGS } from '../shared/seedData.ts';
import type {
  AdPlacement,
  BootstrapPayload,
  CmsSection,
  SiteSettings,
  ToolRecord,
  UserAccount,
} from '../shared/types.ts';
import { apiRequest, setMemoryToken } from '../lib/api.ts';
import { applyDesignSystem } from '../lib/themes.ts';

export interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'info';
  text: string;
}

interface AppContextValue {
  loading: boolean;
  settings: SiteSettings;
  tools: ToolRecord[];
  cms: Record<string, CmsSection>;
  ads: AdPlacement[];
  needsAdminSetup: boolean;
  envAdminConfigured: boolean;
  geminiConfigured: boolean;
  user: UserAccount | null;
  route: string;
  navigate: (path: string) => void;
  refreshBootstrap: () => Promise<void>;
  setAuthSession: (token: string, user: UserAccount) => void;
  logout: () => Promise<void>;
  toast: (text: string, type?: ToastMessage['type']) => void;
  toasts: ToastMessage[];
  dismissToast: (id: string) => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [loading, setLoading] = useState(true);
  const [settings, setSettings] = useState<SiteSettings>(DEFAULT_SETTINGS);
  const [tools, setTools] = useState<ToolRecord[]>([]);
  const [cms, setCms] = useState<Record<string, CmsSection>>({});
  const [ads, setAds] = useState<AdPlacement[]>([]);
  const [needsAdminSetup, setNeedsAdminSetup] = useState(false);
  const [envAdminConfigured, setEnvAdminConfigured] = useState(false);
  const [geminiConfigured, setGeminiConfigured] = useState(false);
  const [user, setUser] = useState<UserAccount | null>(null);
  const [route, setRoute] = useState<string>(() => window.location.pathname || '/');
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const toast = useCallback((text: string, type: ToastMessage['type'] = 'info') => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setToasts((prev) => [...prev, { id, text, type }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3600);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const refreshBootstrap = useCallback(async () => {
    try {
      const data = await apiRequest<BootstrapPayload>('/api/bootstrap');
      setSettings(data.settings);
      setTools(data.tools);
      setCms(data.cms);
      setAds(data.ads);
      setNeedsAdminSetup(data.needsAdminSetup);
      setEnvAdminConfigured(data.envAdminConfigured);
      setGeminiConfigured(data.geminiConfigured);
      applyDesignSystem(data.settings.active_theme, data.settings.custom_accent);
    } catch (err) {
      console.error('Bootstrap failed:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshBootstrap();
  }, [refreshBootstrap]);

  useEffect(() => {
    const onPop = () => {
      setRoute(window.location.pathname || '/');
      window.scrollTo({ top: 0, behavior: 'auto' });
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  const navigate = useCallback((path: string) => {
    if (path !== window.location.pathname) {
      window.history.pushState({}, '', path);
    }
    setRoute(path);
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  const setAuthSession = useCallback((token: string, account: UserAccount) => {
    setMemoryToken(token);
    setUser(account);
  }, []);

  const logout = useCallback(async () => {
    try {
      await apiRequest('/api/auth/logout', { method: 'POST' });
    } catch {
      // Ignore network error on logout
    }
    setMemoryToken('');
    setUser(null);
    toast('Signed out safely.', 'info');
  }, [toast]);

  return (
    <AppContext.Provider
      value={{
        loading,
        settings,
        tools,
        cms,
        ads,
        needsAdminSetup,
        envAdminConfigured,
        geminiConfigured,
        user,
        route,
        navigate,
        refreshBootstrap,
        setAuthSession,
        logout,
        toast,
        toasts,
        dismissToast,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
