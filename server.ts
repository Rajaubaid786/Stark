import 'dotenv/config';
import express, { type NextFunction, type Request, type Response } from 'express';
import path from 'node:path';
import { GoogleGenAI } from '@google/genai';
import {
  createSession,
  db,
  deleteSession,
  getAnalyticsSummary,
  getCmsMap,
  getSettings,
  getUserByToken,
  hashPassword,
  hasSuperAdmin,
  initDatabase,
  listAdPlacements,
  listAuditLogs,
  listTools,
  logAudit,
  mapToolRow,
  safeTimingCompare,
  verifyPassword,
} from './server/db.ts';
import type { DesignSystemId, UserAccount } from './src/shared/types.ts';

initDatabase();

const app = express();
const PORT = Number(process.env.PORT) || 3000;

app.disable('x-powered-by');
app.use(express.json({ limit: '2mb' }));

// Security headers suitable for embedded preview and standalone commercial hosting
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(self), microphone=(self), geolocation=()');
  next();
});

// Simple in-memory rate limiter for auth and AI routes
const rateHits = new Map<string, { count: number; resetAt: number }>();
function rateLimit(maxPerMin: number) {
  return (req: Request, res: Response, next: NextFunction) => {
    const key = `${req.ip || 'local'}:${req.path}`;
    const now = Date.now();
    const rec = rateHits.get(key);
    if (!rec || rec.resetAt < now) {
      rateHits.set(key, { count: 1, resetAt: now + 60_000 });
      return next();
    }
    if (rec.count >= maxPerMin) {
      return res.status(429).json({ error: 'Too many requests. Please wait a moment and try again.' });
    }
    rec.count += 1;
    next();
  };
}

interface AuthedRequest extends Request {
  user?: UserAccount;
  token?: string;
}

function extractBearer(req: Request): string {
  const header = req.headers.authorization || '';
  if (header.startsWith('Bearer ')) {
    return header.slice(7).trim();
  }
  return '';
}

function attachUser(req: AuthedRequest, _res: Response, next: NextFunction) {
  const token = extractBearer(req);
  if (token) {
    const user = getUserByToken(token);
    if (user) {
      req.user = user;
      req.token = token;
    }
  }
  next();
}

function requireAdmin(req: AuthedRequest, res: Response, next: NextFunction) {
  if (!req.user) {
    return res.status(401).json({ error: 'Authentication required.' });
  }
  if (!['super_admin', 'admin', 'editor'].includes(req.user.role)) {
    return res.status(403).json({ error: 'Administrator privileges required.' });
  }
  next();
}

app.use(attachUser);

function xmlEscape(str: string): string {
  return str
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&apos;');
}

// Dynamic SEO sitemap.xml & robots.txt
app.get('/robots.txt', (req, res) => {
  const origin = process.env.APP_URL || `${req.protocol}://${req.get('host')}`;
  res.type('text/plain').send(
    [
      'User-agent: *',
      'Allow: /',
      'Disallow: /admin',
      'Disallow: /api/',
      `Sitemap: ${origin.replace(/\/$/, '')}/sitemap.xml`,
    ].join('\n')
  );
});

app.get('/sitemap.xml', (req, res) => {
  const origin = (process.env.APP_URL || `${req.protocol}://${req.get('host')}`).replace(/\/$/, '');
  const enabledTools = listTools(false);
  const today = new Date().toISOString().slice(0, 10);

  const urls = [
    `<url><loc>${xmlEscape(origin)}/</loc><lastmod>${today}</lastmod><changefreq>daily</changefreq><priority>1.0</priority></url>`,
    ...enabledTools.map(
      (t) =>
        `<url><loc>${xmlEscape(origin)}/tool/${xmlEscape(t.slug)}</loc><lastmod>${today}</lastmod><changefreq>weekly</changefreq><priority>0.9</priority></url>`
    ),
  ];

  res.type('application/xml').send(
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>`
  );
});

// Public bootstrap payload
app.get('/api/bootstrap', (_req, res) => {
  const envPass = (process.env.ADMIN_INITIAL_PASSWORD || '').trim();
  const hasAdmin = hasSuperAdmin();
  res.json({
    settings: getSettings(),
    tools: listTools(false),
    cms: getCmsMap(),
    ads: listAdPlacements(),
    needsAdminSetup: !hasAdmin && envPass.length === 0,
    envAdminConfigured: envPass.length > 0,
    geminiConfigured: Boolean((process.env.GEMINI_API_KEY || '').trim()),
  });
});

// Public anonymized tool run telemetry (stores tool slug only, never user filenames or content)
app.post('/api/analytics/run', rateLimit(120), (req, res) => {
  const slug = typeof req.body?.slug === 'string' ? req.body.slug.trim().slice(0, 80) : '';
  if (!slug || !/^[a-z0-9-]+$/.test(slug)) {
    return res.status(400).json({ error: 'Invalid tool identifier.' });
  }
  db.prepare('INSERT INTO tool_usage_events (tool_slug) VALUES (?)').run(slug);
  res.json({ ok: true });
});

// Auth routes
app.get('/api/auth/me', (req: AuthedRequest, res) => {
  if (!req.user) {
    return res.json({ user: null });
  }
  res.json({ user: req.user });
});

app.post('/api/auth/setup-admin', rateLimit(20), (req, res) => {
  const envPass = (process.env.ADMIN_INITIAL_PASSWORD || '').trim();
  if (envPass.length > 0 || hasSuperAdmin()) {
    return res.status(403).json({ error: 'Admin setup is already complete.' });
  }

  const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
  const password = typeof req.body?.password === 'string' ? req.body.password : '';

  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return res.status(400).json({ error: 'Please provide a valid email address.' });
  }
  if (!name || name.length < 2) {
    return res.status(400).json({ error: 'Please provide your display name.' });
  }
  if (password.length < 8) {
    return res.status(400).json({ error: 'Password must be at least 8 characters long.' });
  }

  const { hash, salt } = hashPassword(password);
  try {
    const info = db
      .prepare(
        `INSERT INTO users (email, name, password_hash, password_salt, role, is_active, last_login_at)
         VALUES (?, ?, ?, ?, 'super_admin', 1, datetime('now'))`
      )
      .run(email, name, hash, salt);

    const userId = Number(info.lastInsertRowid);
    const token = createSession(userId);
    logAudit(email, 'ADMIN_CLAIMED', 'super_admin', 'Initial Super Admin account claimed via first-run setup.');

    const user = db
      .prepare('SELECT id, email, name, role, is_active, created_at, last_login_at FROM users WHERE id = ?')
      .get(userId) as UserAccount;

    return res.status(201).json({ token, user });
  } catch {
    return res.status(409).json({ error: 'An account with this email already exists.' });
  }
});

app.post('/api/auth/register', rateLimit(20), (req, res) => {
  const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
  const password = typeof req.body?.password === 'string' ? req.body.password : '';

  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return res.status(400).json({ error: 'Please enter a valid email address.' });
  }
  if (!name || name.length < 2) {
    return res.status(400).json({ error: 'Please enter your name.' });
  }
  if (password.length < 8) {
    return res.status(400).json({ error: 'Password must be at least 8 characters.' });
  }

  const { hash, salt } = hashPassword(password);
  try {
    const info = db
      .prepare(
        `INSERT INTO users (email, name, password_hash, password_salt, role, is_active, last_login_at)
         VALUES (?, ?, ?, ?, 'member', 1, datetime('now'))`
      )
      .run(email, name, hash, salt);

    const userId = Number(info.lastInsertRowid);
    const token = createSession(userId);
    const user = db
      .prepare('SELECT id, email, name, role, is_active, created_at, last_login_at FROM users WHERE id = ?')
      .get(userId) as UserAccount;

    return res.status(201).json({ token, user });
  } catch {
    return res.status(409).json({ error: 'That email is already registered.' });
  }
});

app.post('/api/auth/login', rateLimit(30), (req, res) => {
  const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  const password = typeof req.body?.password === 'string' ? req.body.password : '';

  if (!email || !password) {
    return res.status(400).json({ error: 'Email and password are required.' });
  }

  // Optional environment override passcode always takes precedence for Admin sign-in
  const envPass = (process.env.ADMIN_INITIAL_PASSWORD || '').trim();
  if (envPass.length > 0 && safeTimingCompare(password, envPass)) {
    let existing = db
      .prepare('SELECT id, email, name, role, is_active, created_at, last_login_at FROM users WHERE email = ?')
      .get(email) as UserAccount | undefined;

    if (!existing) {
      const { hash, salt } = hashPassword(password);
      const info = db
        .prepare(
          `INSERT INTO users (email, name, password_hash, password_salt, role, is_active, last_login_at)
           VALUES (?, ?, ?, ?, 'super_admin', 1, datetime('now'))`
        )
        .run(email, 'Stark Administrator', hash, salt);
      existing = db
        .prepare('SELECT id, email, name, role, is_active, created_at, last_login_at FROM users WHERE id = ?')
        .get(Number(info.lastInsertRowid)) as UserAccount;
    } else {
      db.prepare("UPDATE users SET role = 'super_admin', is_active = 1, last_login_at = datetime('now') WHERE id = ?").run(
        existing.id
      );
      existing.role = 'super_admin';
    }

    const token = createSession(existing.id);
    logAudit(existing.email, 'ADMIN_LOGIN', 'auth', 'Signed in via environment passcode.');
    return res.json({ token, user: existing });
  }

  const row = db
    .prepare('SELECT * FROM users WHERE email = ?')
    .get(email) as
    | (UserAccount & { password_hash: string; password_salt: string })
    | undefined;

  if (!row || !row.is_active || !verifyPassword(password, row.password_hash, row.password_salt)) {
    return res.status(401).json({ error: 'Invalid email or password.' });
  }

  db.prepare("UPDATE users SET last_login_at = datetime('now') WHERE id = ?").run(row.id);
  const token = createSession(row.id);
  if (['super_admin', 'admin', 'editor'].includes(row.role)) {
    logAudit(row.email, 'ADMIN_LOGIN', 'auth', 'Signed in to Stark Admin Portal.');
  }

  return res.json({
    token,
    user: {
      id: row.id,
      email: row.email,
      name: row.name,
      role: row.role,
      is_active: row.is_active,
      created_at: row.created_at,
      last_login_at: new Date().toISOString(),
    },
  });
});

app.post('/api/auth/logout', (req: AuthedRequest, res) => {
  if (req.token) {
    deleteSession(req.token);
  }
  res.json({ ok: true });
});

// Optional server-side Gemini endpoint (code-first by default; gated by Admin ai_enabled toggle)
app.post('/api/ai/process', rateLimit(25), async (req, res) => {
  const settings = getSettings();
  if (!settings.ai_enabled) {
    return res.status(403).json({
      error: 'AI Enhancement is currently turned off in Stark Admin. Using code-first local engine.',
    });
  }

  const apiKey = (process.env.GEMINI_API_KEY || '').trim();
  if (!apiKey) {
    return res.status(503).json({
      error: 'Gemini API key is not configured on the server.',
    });
  }

  const mode = req.body?.mode === 'translate' ? 'translate' : 'summarize';
  const text = typeof req.body?.text === 'string' ? req.body.text.trim().slice(0, 30_000) : '';
  const targetLang =
    typeof req.body?.targetLang === 'string' ? req.body.targetLang.trim().slice(0, 40) : 'Spanish';
  const style =
    typeof req.body?.style === 'string' ? req.body.style.trim().slice(0, 40) : 'executive';

  if (!text) {
    return res.status(400).json({ error: 'No extracted text provided for processing.' });
  }

  try {
    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });

    const prompt =
      mode === 'translate'
        ? `Translate the following PDF document text accurately into ${targetLang}. Preserve headings, bullet points, and paragraph breaks cleanly. Return only the translated text.\n\n${text}`
        : `Summarize the following PDF document text in a ${style} style. Provide a brief 2-sentence overview followed by clear bullet-point key takeaways. Return clean plain text / Markdown.\n\n${text}`;

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: prompt,
    });

    return res.json({
      result: response.text || '',
      model: 'gemini-4-hydrogen',
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'AI request failed.';
    return res.status(502).json({ error: message });
  }
});

// ======================== ADMIN PROTECTED ROUTES ========================

app.get('/api/admin/overview', requireAdmin, (_req, res) => {
  res.json({
    analytics: getAnalyticsSummary(),
    auditLogs: listAuditLogs(25),
    settings: getSettings(),
  });
});

app.get('/api/admin/tools', requireAdmin, (_req, res) => {
  res.json({ tools: listTools(true) });
});

app.post('/api/admin/tools', requireAdmin, (req: AuthedRequest, res) => {
  const b = req.body || {};
  const rawSlug = String(b.slug || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/^-+|-+$/g, '');
  const name = String(b.name || '').trim();
  const suite = ['pdf', 'image', 'video', 'audio', 'custom'].includes(b.suite) ? b.suite : 'pdf';
  const category = String(b.category || 'Workflows').trim();
  const description = String(b.description || '').trim();
  const icon = String(b.icon || 'Sparkles').trim();
  const accentColor = /^#[0-9a-fA-F]{6}$/.test(String(b.accent_color || ''))
    ? String(b.accent_color)
    : '#E5322D';
  const engineType = String(b.engine_type || 'merge-pdf').trim();
  const seoTitle = String(b.seo_title || `${name} Online Free | Stark`).trim();
  const seoDesc = String(b.seo_description || description).trim();

  if (!rawSlug || !name || !description) {
    return res.status(400).json({ error: 'Tool name, slug, and description are required.' });
  }

  const defaultHowto = [
    { title: `Upload your file to ${name}`, detail: 'Select or drag a file directly into your local browser workspace.' },
    { title: 'Configure parameters', detail: 'Adjust options for your workflow without uploading files to external servers.' },
    { title: 'Export result', detail: 'Download your processed file immediately.' },
  ];
  const defaultFaqs = [
    { question: `How does ${name} work?`, answer: `${name} processes documents locally in your browser via Stark.` },
  ];

  try {
    const maxOrder = (db.prepare('SELECT COALESCE(MAX(sort_order), 0) as m FROM tools').get() as { m: number }).m;
    const info = db
      .prepare(
        `INSERT INTO tools (
          slug, name, suite, category, description, icon, accent_color,
          is_enabled, is_new, is_custom, sort_order, engine_type,
          seo_title, seo_description, howto_steps_json, faq_json
        ) VALUES (?, ?, ?, ?, ?, ?, ?, 1, 1, 1, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        rawSlug,
        name,
        suite,
        category,
        description,
        icon,
        accentColor,
        maxOrder + 1,
        engineType,
        seoTitle,
        seoDesc,
        JSON.stringify(Array.isArray(b.howto_steps) ? b.howto_steps : defaultHowto),
        JSON.stringify(Array.isArray(b.faqs) ? b.faqs : defaultFaqs)
      );

    const created = db.prepare('SELECT * FROM tools WHERE id = ?').get(Number(info.lastInsertRowid)) as Record<
      string,
      unknown
    >;
    logAudit(req.user!.email, 'TOOL_CREATED', rawSlug, `Added custom tool "${name}" in suite "${suite}".`);
    return res.status(201).json({ tool: mapToolRow(created) });
  } catch {
    return res.status(409).json({ error: 'A tool with that URL slug already exists.' });
  }
});

app.patch('/api/admin/tools/:id', requireAdmin, (req: AuthedRequest, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) {
    return res.status(400).json({ error: 'Invalid tool ID.' });
  }
  const existing = db.prepare('SELECT * FROM tools WHERE id = ?').get(id) as Record<string, unknown> | undefined;
  if (!existing) {
    return res.status(404).json({ error: 'Tool not found.' });
  }

  const b = req.body || {};
  const name = b.name !== undefined ? String(b.name).trim() : String(existing.name);
  const suite = b.suite !== undefined ? String(b.suite).trim() : String(existing.suite);
  const category = b.category !== undefined ? String(b.category).trim() : String(existing.category);
  const description = b.description !== undefined ? String(b.description).trim() : String(existing.description);
  const icon = b.icon !== undefined ? String(b.icon).trim() : String(existing.icon);
  const accentColor =
    b.accent_color !== undefined && /^#[0-9a-fA-F]{6}$/.test(String(b.accent_color))
      ? String(b.accent_color)
      : String(existing.accent_color);
  const isEnabled = b.is_enabled !== undefined ? (b.is_enabled ? 1 : 0) : Number(existing.is_enabled);
  const isNew = b.is_new !== undefined ? (b.is_new ? 1 : 0) : Number(existing.is_new);
  const sortOrder = b.sort_order !== undefined ? Number(b.sort_order) || 100 : Number(existing.sort_order);
  const seoTitle = b.seo_title !== undefined ? String(b.seo_title).trim() : String(existing.seo_title);
  const seoDesc = b.seo_description !== undefined ? String(b.seo_description).trim() : String(existing.seo_description);
  const howtoJson =
    Array.isArray(b.howto_steps) ? JSON.stringify(b.howto_steps) : String(existing.howto_steps_json);
  const faqJson = Array.isArray(b.faqs) ? JSON.stringify(b.faqs) : String(existing.faq_json);

  db.prepare(
    `UPDATE tools SET
      name = ?, suite = ?, category = ?, description = ?, icon = ?, accent_color = ?,
      is_enabled = ?, is_new = ?, sort_order = ?, seo_title = ?, seo_description = ?,
      howto_steps_json = ?, faq_json = ?
     WHERE id = ?`
  ).run(
    name,
    suite,
    category,
    description,
    icon,
    accentColor,
    isEnabled,
    isNew,
    sortOrder,
    seoTitle,
    seoDesc,
    howtoJson,
    faqJson,
    id
  );

  const updated = db.prepare('SELECT * FROM tools WHERE id = ?').get(id) as Record<string, unknown>;
  logAudit(
    req.user!.email,
    'TOOL_UPDATED',
    String(existing.slug),
    `Updated "${name}" (enabled=${isEnabled === 1 ? 'ON' : 'OFF'}).`
  );
  res.json({ tool: mapToolRow(updated) });
});

app.delete('/api/admin/tools/:id', requireAdmin, (req: AuthedRequest, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT slug, name FROM tools WHERE id = ?').get(id) as
    | { slug: string; name: string }
    | undefined;
  if (!existing) {
    return res.status(404).json({ error: 'Tool not found.' });
  }
  db.prepare('DELETE FROM tools WHERE id = ?').run(id);
  logAudit(req.user!.email, 'TOOL_DELETED', existing.slug, `Deleted tool "${existing.name}".`);
  res.json({ ok: true });
});

app.put('/api/admin/settings', requireAdmin, (req: AuthedRequest, res) => {
  const b = req.body || {};
  const allowedThemes: DesignSystemId[] = [
    'ilovepdf',
    'claude',
    'airbnb',
    'mongodb',
    'ec-council',
    'stripe',
  ];
  const allowedKeys = new Set([
    'brand_name',
    'brand_tagline',
    'active_theme',
    'custom_accent',
    'ai_enabled',
    'ads_enabled',
    'adsense_publisher_id',
    'max_file_mb',
    'storage_mode',
    'global_seo_title',
    'global_seo_description',
    'support_email',
    'footer_copyright',
  ]);

  const upsert = db.prepare(
    'INSERT INTO site_settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value'
  );
  const changed: string[] = [];

  const applySettings = db.transaction(() => {
    for (const [k, v] of Object.entries(b)) {
      if (!allowedKeys.has(k)) continue;
      if (k === 'active_theme' && !allowedThemes.includes(v as DesignSystemId)) continue;
      if (k === 'custom_accent' && v !== '' && !/^#[0-9a-fA-F]{6}$/.test(String(v))) continue;
      upsert.run(k, String(v));
      changed.push(`${k}=${String(v).slice(0, 40)}`);
    }
  });
  applySettings();

  logAudit(req.user!.email, 'SETTINGS_UPDATED', 'site_settings', changed.join(', '));
  res.json({ settings: getSettings() });
});

app.put('/api/admin/cms/:key', requireAdmin, (req: AuthedRequest, res) => {
  const key = String(req.params.key || '').trim();
  if (!/^[a-z0-9_]+$/.test(key)) {
    return res.status(400).json({ error: 'Invalid CMS section key.' });
  }
  const title = String(req.body?.title || '').trim();
  const subtitle = String(req.body?.subtitle || '').trim();
  const body = String(req.body?.body || '').trim();
  const ctaLabel = String(req.body?.cta_label || '').trim();

  db.prepare(
    `INSERT INTO cms_sections (key, title, subtitle, body, cta_label, updated_at)
     VALUES (?, ?, ?, ?, ?, datetime('now'))
     ON CONFLICT(key) DO UPDATE SET
       title = excluded.title,
       subtitle = excluded.subtitle,
       body = excluded.body,
       cta_label = excluded.cta_label,
       updated_at = datetime('now')`
  ).run(key, title, subtitle, body, ctaLabel);

  logAudit(req.user!.email, 'CMS_UPDATED', key, `Updated content section "${key}".`);
  res.json({ cms: getCmsMap() });
});

app.patch('/api/admin/ads/:id', requireAdmin, (req: AuthedRequest, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM ad_placements WHERE id = ?').get(id) as
    | Record<string, unknown>
    | undefined;
  if (!existing) {
    return res.status(404).json({ error: 'Ad slot not found.' });
  }

  const isEnabled =
    req.body?.is_enabled !== undefined ? (req.body.is_enabled ? 1 : 0) : Number(existing.is_enabled);
  const adSlotId =
    req.body?.ad_slot_id !== undefined ? String(req.body.ad_slot_id).trim() : String(existing.ad_slot_id);
  const format = req.body?.format !== undefined ? String(req.body.format).trim() : String(existing.format);
  const notes = req.body?.notes !== undefined ? String(req.body.notes).trim() : String(existing.notes);

  db.prepare(
    'UPDATE ad_placements SET is_enabled = ?, ad_slot_id = ?, format = ?, notes = ? WHERE id = ?'
  ).run(isEnabled, adSlotId, format, notes, id);

  logAudit(
    req.user!.email,
    'AD_SLOT_UPDATED',
    String(existing.slot_key),
    `Slot ${isEnabled ? 'enabled' : 'disabled'} (${adSlotId}).`
  );
  res.json({ ads: listAdPlacements() });
});

app.get('/api/admin/users', requireAdmin, (_req, res) => {
  const users = db
    .prepare('SELECT id, email, name, role, is_active, created_at, last_login_at FROM users ORDER BY id ASC')
    .all();
  res.json({ users });
});

app.post('/api/admin/users', requireAdmin, (req: AuthedRequest, res) => {
  if (!['super_admin', 'admin'].includes(req.user!.role)) {
    return res.status(403).json({ error: 'Only administrators can create user accounts.' });
  }
  const email = String(req.body?.email || '').trim().toLowerCase();
  const name = String(req.body?.name || '').trim();
  const password = String(req.body?.password || '');
  const role = ['super_admin', 'admin', 'editor', 'member'].includes(req.body?.role)
    ? req.body.role
    : 'editor';

  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !name || password.length < 8) {
    return res.status(400).json({ error: 'Valid email, name, and 8+ character password are required.' });
  }

  const { hash, salt } = hashPassword(password);
  try {
    db.prepare(
      'INSERT INTO users (email, name, password_hash, password_salt, role, is_active) VALUES (?, ?, ?, ?, ?, 1)'
    ).run(email, name, hash, salt, role);
    logAudit(req.user!.email, 'USER_CREATED', email, `Created ${role} account.`);
    const users = db
      .prepare('SELECT id, email, name, role, is_active, created_at, last_login_at FROM users ORDER BY id ASC')
      .all();
    res.status(201).json({ users });
  } catch {
    res.status(409).json({ error: 'An account with this email already exists.' });
  }
});

app.patch('/api/admin/users/:id', requireAdmin, (req: AuthedRequest, res) => {
  if (!['super_admin', 'admin'].includes(req.user!.role)) {
    return res.status(403).json({ error: 'Only administrators can update accounts.' });
  }
  const id = Number(req.params.id);
  const target = db.prepare('SELECT * FROM users WHERE id = ?').get(id) as UserAccount | undefined;
  if (!target) {
    return res.status(404).json({ error: 'User not found.' });
  }
  if (target.id === req.user!.id && req.body?.is_active === false) {
    return res.status(400).json({ error: 'You cannot deactivate your own active session.' });
  }

  const role = ['super_admin', 'admin', 'editor', 'member'].includes(req.body?.role)
    ? req.body.role
    : target.role;
  const isActive = req.body?.is_active !== undefined ? (req.body.is_active ? 1 : 0) : target.is_active;

  db.prepare('UPDATE users SET role = ?, is_active = ? WHERE id = ?').run(role, isActive, id);
  logAudit(req.user!.email, 'USER_UPDATED', target.email, `Role=${role}, active=${isActive}`);

  const users = db
    .prepare('SELECT id, email, name, role, is_active, created_at, last_login_at FROM users ORDER BY id ASC')
    .all();
  res.json({ users });
});

app.get('/api/admin/audit', requireAdmin, (_req, res) => {
  res.json({ auditLogs: listAuditLogs(100) });
});

// ======================== VITE / STATIC HOSTING ========================

async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Stark server running on http://localhost:${PORT}`);
  });
}

startServer();
