import Database from 'better-sqlite3';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import {
  DEFAULT_AD_PLACEMENTS,
  DEFAULT_CMS_SECTIONS,
  DEFAULT_SETTINGS,
  SEED_TOOLS,
} from '../src/shared/seedData.ts';
import type {
  AdPlacement,
  AnalyticsSummary,
  AuditLogEntry,
  CmsSection,
  DesignSystemId,
  SiteSettings,
  ToolRecord,
  UserAccount,
} from '../src/shared/types.ts';

const DATA_DIR = path.resolve(process.cwd(), 'data');
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

const DB_PATH = path.join(DATA_DIR, 'stark.db');
export const db = new Database(DB_PATH);
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

export function initDatabase(): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS tools (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      slug TEXT UNIQUE NOT NULL,
      name TEXT NOT NULL,
      suite TEXT NOT NULL DEFAULT 'pdf',
      category TEXT NOT NULL,
      description TEXT NOT NULL,
      icon TEXT NOT NULL DEFAULT 'FileText',
      accent_color TEXT NOT NULL DEFAULT '#E5322D',
      is_enabled INTEGER NOT NULL DEFAULT 1,
      is_new INTEGER NOT NULL DEFAULT 0,
      is_custom INTEGER NOT NULL DEFAULT 0,
      sort_order INTEGER NOT NULL DEFAULT 100,
      engine_type TEXT NOT NULL DEFAULT 'custom-utility',
      seo_title TEXT NOT NULL,
      seo_description TEXT NOT NULL,
      howto_steps_json TEXT NOT NULL DEFAULT '[]',
      faq_json TEXT NOT NULL DEFAULT '[]',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS site_settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS cms_sections (
      key TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      subtitle TEXT NOT NULL,
      body TEXT NOT NULL,
      cta_label TEXT NOT NULL,
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS ad_placements (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      slot_key TEXT UNIQUE NOT NULL,
      label TEXT NOT NULL,
      location TEXT NOT NULL,
      format TEXT NOT NULL,
      is_enabled INTEGER NOT NULL DEFAULT 1,
      ad_slot_id TEXT NOT NULL DEFAULT '',
      notes TEXT NOT NULL DEFAULT ''
    );

    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      email TEXT UNIQUE NOT NULL,
      name TEXT NOT NULL,
      password_hash TEXT NOT NULL,
      password_salt TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'member',
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      last_login_at TEXT
    );

    CREATE TABLE IF NOT EXISTS sessions (
      token_hash TEXT PRIMARY KEY,
      user_id INTEGER NOT NULL,
      expires_at TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS audit_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      actor_email TEXT NOT NULL,
      action TEXT NOT NULL,
      target TEXT NOT NULL,
      details TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS tool_usage_events (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      tool_slug TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE INDEX IF NOT EXISTS idx_usage_slug ON tool_usage_events(tool_slug);
    CREATE INDEX IF NOT EXISTS idx_usage_created ON tool_usage_events(created_at);
  `);

  const insertTool = db.prepare(`
    INSERT OR IGNORE INTO tools (
      slug, name, suite, category, description, icon, accent_color,
      is_enabled, is_new, is_custom, sort_order, engine_type,
      seo_title, seo_description, howto_steps_json, faq_json
    ) VALUES (
      @slug, @name, @suite, @category, @description, @icon, @accent_color,
      1, @is_new, 0, @sort_order, @engine_type,
      @seo_title, @seo_description, @howto_steps_json, @faq_json
    )
  `);
  const seedMany = db.transaction(() => {
    for (const t of SEED_TOOLS) {
      insertTool.run({
        ...t,
        howto_steps_json: JSON.stringify(t.howto_steps),
        faq_json: JSON.stringify(t.faqs),
      });
    }
  });
  seedMany();

  const upsertSetting = db.prepare(
    'INSERT OR IGNORE INTO site_settings (key, value) VALUES (?, ?)'
  );
  const seedSettings = db.transaction(() => {
    for (const [k, v] of Object.entries(DEFAULT_SETTINGS)) {
      upsertSetting.run(k, String(v));
    }
  });
  seedSettings();

  const insertCms = db.prepare(`
    INSERT OR IGNORE INTO cms_sections (key, title, subtitle, body, cta_label)
    VALUES (@key, @title, @subtitle, @body, @cta_label)
  `);
  const seedCms = db.transaction(() => {
    for (const section of DEFAULT_CMS_SECTIONS) {
      insertCms.run(section);
    }
  });
  seedCms();

  const insertAd = db.prepare(`
    INSERT OR IGNORE INTO ad_placements (slot_key, label, location, format, is_enabled, ad_slot_id, notes)
    VALUES (@slot_key, @label, @location, @format, @is_enabled, @ad_slot_id, @notes)
  `);
  const seedAds = db.transaction(() => {
    for (const ad of DEFAULT_AD_PLACEMENTS) {
      insertAd.run(ad);
    }
  });
  seedAds();
}

export function hashPassword(password: string, existingSalt?: string): { hash: string; salt: string } {
  const salt = existingSalt || crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return { hash, salt };
}

export function verifyPassword(password: string, hash: string, salt: string): boolean {
  const derived = crypto.scryptSync(password, salt, 64);
  const stored = Buffer.from(hash, 'hex');
  if (derived.length !== stored.length) return false;
  return crypto.timingSafeEqual(derived, stored);
}

export function safeTimingCompare(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export function hashToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

export function createSession(userId: number): string {
  const rawToken = crypto.randomBytes(32).toString('hex');
  const tokenHash = hashToken(rawToken);
  const expiresAt = new Date(Date.now() + 1000 * 60 * 60 * 12).toISOString(); // 12 hours
  db.prepare('INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)').run(
    tokenHash,
    userId,
    expiresAt
  );
  return rawToken;
}

export function getUserByToken(rawToken: string): UserAccount | null {
  if (!rawToken) return null;
  const tokenHash = hashToken(rawToken);
  const row = db
    .prepare(
      `
      SELECT u.id, u.email, u.name, u.role, u.is_active, u.created_at, u.last_login_at, s.expires_at
      FROM sessions s
      JOIN users u ON u.id = s.user_id
      WHERE s.token_hash = ?
    `
    )
    .get(tokenHash) as (UserAccount & { expires_at: string }) | undefined;

  if (!row || !row.is_active) return null;
  if (new Date(row.expires_at).getTime() < Date.now()) {
    db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(tokenHash);
    return null;
  }

  return {
    id: row.id,
    email: row.email,
    name: row.name,
    role: row.role,
    is_active: row.is_active,
    created_at: row.created_at,
    last_login_at: row.last_login_at,
  };
}

export function deleteSession(rawToken: string): void {
  if (!rawToken) return;
  db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(hashToken(rawToken));
}

export function hasSuperAdmin(): boolean {
  const row = db
    .prepare("SELECT COUNT(*) as count FROM users WHERE role IN ('super_admin', 'admin')")
    .get() as { count: number };
  return row.count > 0;
}

export function logAudit(actorEmail: string, action: string, target: string, details = ''): void {
  db.prepare(
    'INSERT INTO audit_logs (actor_email, action, target, details) VALUES (?, ?, ?, ?)'
  ).run(actorEmail, action, target, details);
}

export function getSettings(): SiteSettings {
  const rows = db.prepare('SELECT key, value FROM site_settings').all() as Array<{
    key: string;
    value: string;
  }>;
  const map: Record<string, string> = {};
  for (const r of rows) map[r.key] = r.value;

  const validThemes: DesignSystemId[] = [
    'ilovepdf',
    'claude',
    'airbnb',
    'mongodb',
    'ec-council',
    'stripe',
  ];
  const rawTheme = (map.active_theme || DEFAULT_SETTINGS.active_theme) as DesignSystemId;

  return {
    brand_name: map.brand_name || DEFAULT_SETTINGS.brand_name,
    brand_tagline: map.brand_tagline || DEFAULT_SETTINGS.brand_tagline,
    active_theme: validThemes.includes(rawTheme) ? rawTheme : 'ilovepdf',
    custom_accent: map.custom_accent ?? '',
    ai_enabled: map.ai_enabled === 'true',
    ads_enabled: map.ads_enabled !== 'false',
    adsense_publisher_id: map.adsense_publisher_id ?? '',
    max_file_mb: Number(map.max_file_mb) || 100,
    storage_mode:
      (map.storage_mode as SiteSettings['storage_mode']) || DEFAULT_SETTINGS.storage_mode,
    global_seo_title: map.global_seo_title || DEFAULT_SETTINGS.global_seo_title,
    global_seo_description:
      map.global_seo_description || DEFAULT_SETTINGS.global_seo_description,
    support_email: map.support_email || DEFAULT_SETTINGS.support_email,
    footer_copyright: map.footer_copyright || DEFAULT_SETTINGS.footer_copyright,
  };
}

export function mapToolRow(row: Record<string, unknown>): ToolRecord {
  let howto: Array<{ title: string; detail: string }> = [];
  let faqs: Array<{ question: string; answer: string }> = [];
  try {
    howto = JSON.parse(String(row.howto_steps_json || '[]'));
  } catch {
    howto = [];
  }
  try {
    faqs = JSON.parse(String(row.faq_json || '[]'));
  } catch {
    faqs = [];
  }

  return {
    id: Number(row.id),
    slug: String(row.slug),
    name: String(row.name),
    suite: String(row.suite) as ToolRecord['suite'],
    category: String(row.category) as ToolRecord['category'],
    description: String(row.description),
    icon: String(row.icon),
    accent_color: String(row.accent_color),
    is_enabled: Number(row.is_enabled),
    is_new: Number(row.is_new),
    is_custom: Number(row.is_custom),
    sort_order: Number(row.sort_order),
    engine_type: String(row.engine_type),
    seo_title: String(row.seo_title),
    seo_description: String(row.seo_description),
    howto_steps: howto,
    faqs,
    run_count: row.run_count !== undefined ? Number(row.run_count) : undefined,
  };
}

export function listTools(includeDisabled: boolean): ToolRecord[] {
  const sql = includeDisabled
    ? `
      SELECT t.*, COALESCE(u.runs, 0) as run_count
      FROM tools t
      LEFT JOIN (SELECT tool_slug, COUNT(*) as runs FROM tool_usage_events GROUP BY tool_slug) u
        ON u.tool_slug = t.slug
      ORDER BY t.sort_order ASC, t.id ASC
    `
    : `
      SELECT t.*, COALESCE(u.runs, 0) as run_count
      FROM tools t
      LEFT JOIN (SELECT tool_slug, COUNT(*) as runs FROM tool_usage_events GROUP BY tool_slug) u
        ON u.tool_slug = t.slug
      WHERE t.is_enabled = 1
      ORDER BY t.sort_order ASC, t.id ASC
    `;
  const rows = db.prepare(sql).all() as Record<string, unknown>[];
  return rows.map(mapToolRow);
}

export function getCmsMap(): Record<string, CmsSection> {
  const rows = db.prepare('SELECT * FROM cms_sections').all() as CmsSection[];
  const out: Record<string, CmsSection> = {};
  for (const r of rows) out[r.key] = r;
  return out;
}

export function listAdPlacements(): AdPlacement[] {
  return db.prepare('SELECT * FROM ad_placements ORDER BY id ASC').all() as AdPlacement[];
}

export function getAnalyticsSummary(): AnalyticsSummary {
  const totalRuns = (
    db.prepare('SELECT COUNT(*) as c FROM tool_usage_events').get() as { c: number }
  ).c;
  const runsLast24h = (
    db
      .prepare(
        "SELECT COUNT(*) as c FROM tool_usage_events WHERE created_at >= datetime('now', '-1 day')"
      )
      .get() as { c: number }
  ).c;
  const enabledTools = (
    db.prepare('SELECT COUNT(*) as c FROM tools WHERE is_enabled = 1').get() as { c: number }
  ).c;
  const totalTools = (db.prepare('SELECT COUNT(*) as c FROM tools').get() as { c: number }).c;
  const totalUsers = (db.prepare('SELECT COUNT(*) as c FROM users').get() as { c: number }).c;
  const enabledAdSlots = (
    db.prepare('SELECT COUNT(*) as c FROM ad_placements WHERE is_enabled = 1').get() as {
      c: number;
    }
  ).c;

  const topTools = db
    .prepare(
      `
      SELECT t.slug, t.name, t.category, COUNT(e.id) as runs
      FROM tools t
      LEFT JOIN tool_usage_events e ON e.tool_slug = t.slug
      GROUP BY t.slug
      ORDER BY runs DESC, t.sort_order ASC
      LIMIT 8
    `
    )
    .all() as AnalyticsSummary['topTools'];

  const dailyRuns = db
    .prepare(
      `
      SELECT strftime('%Y-%m-%d', created_at) as day, COUNT(*) as runs
      FROM tool_usage_events
      WHERE created_at >= datetime('now', '-6 days')
      GROUP BY day
      ORDER BY day ASC
    `
    )
    .all() as AnalyticsSummary['dailyRuns'];

  return {
    totalRuns,
    runsLast24h,
    enabledTools,
    totalTools,
    totalUsers,
    enabledAdSlots,
    topTools,
    dailyRuns,
  };
}

export function listAuditLogs(limit = 40): AuditLogEntry[] {
  return db
    .prepare('SELECT * FROM audit_logs ORDER BY id DESC LIMIT ?')
    .all(limit) as AuditLogEntry[];
}
