export type DesignSystemId =
  | 'ilovepdf'
  | 'claude'
  | 'airbnb'
  | 'mongodb'
  | 'ec-council'
  | 'stripe';

export type ToolCategory =
  | 'Workflows'
  | 'Organize PDF'
  | 'Optimize PDF'
  | 'Convert PDF'
  | 'Edit PDF'
  | 'PDF Security'
  | 'PDF Intelligence'
  | 'Image Tools'
  | 'Media Tools'
  | 'Utilities & Web';

export type ToolSuite = 'pdf' | 'image' | 'video' | 'audio' | 'custom';

export interface HowToStep {
  title: string;
  detail: string;
}

export interface FaqItem {
  question: string;
  answer: string;
}

export interface ToolRecord {
  id: number;
  slug: string;
  name: string;
  suite: ToolSuite;
  category: ToolCategory;
  description: string;
  icon: string;
  accent_color: string;
  is_enabled: number;
  is_new: number;
  is_custom: number;
  sort_order: number;
  engine_type: string;
  seo_title: string;
  seo_description: string;
  howto_steps: HowToStep[];
  faqs: FaqItem[];
  run_count?: number;
}

export interface SiteSettings {
  brand_name: string;
  brand_tagline: string;
  active_theme: DesignSystemId;
  custom_accent: string;
  ai_enabled: boolean;
  ads_enabled: boolean;
  adsense_publisher_id: string;
  max_file_mb: number;
  storage_mode: 'browser_local' | 'hybrid_r2_ready' | 'ephemeral_server';
  global_seo_title: string;
  global_seo_description: string;
  support_email: string;
  footer_copyright: string;
}

export interface CmsSection {
  key: string;
  title: string;
  subtitle: string;
  body: string;
  cta_label: string;
  updated_at?: string;
}

export interface AdPlacement {
  id: number;
  slot_key: string;
  label: string;
  location: string;
  format: string;
  is_enabled: number;
  ad_slot_id: string;
  notes: string;
}

export interface UserAccount {
  id: number;
  email: string;
  name: string;
  role: 'super_admin' | 'admin' | 'editor' | 'member';
  is_active: number;
  created_at: string;
  last_login_at: string | null;
}

export interface AuditLogEntry {
  id: number;
  actor_email: string;
  action: string;
  target: string;
  details: string;
  created_at: string;
}

export interface AnalyticsSummary {
  totalRuns: number;
  runsLast24h: number;
  enabledTools: number;
  totalTools: number;
  totalUsers: number;
  enabledAdSlots: number;
  topTools: Array<{ slug: string; name: string; category: string; runs: number }>;
  dailyRuns: Array<{ day: string; runs: number }>;
}

export interface BootstrapPayload {
  settings: SiteSettings;
  tools: ToolRecord[];
  cms: Record<string, CmsSection>;
  ads: AdPlacement[];
  needsAdminSetup: boolean;
  envAdminConfigured: boolean;
  geminiConfigured: boolean;
}
