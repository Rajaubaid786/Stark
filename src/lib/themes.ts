import type { DesignSystemId } from '../shared/types.ts';

export interface DesignSystemSpec {
  id: DesignSystemId;
  name: string;
  subtitle: string;
  mood: string;
  isDark: boolean;
  swatches: [string, string, string, string];
  tokens: {
    bg: string;
    surface: string;
    surfaceAlt: string;
    border: string;
    text: string;
    muted: string;
    accent: string;
    accentHover: string;
    accentFg: string;
    headerBg: string;
    headerText: string;
    headerBorder: string;
    radius: string;
    radiusLg: string;
    fontDisplay: string;
    fontBody: string;
  };
}

export const DESIGN_SYSTEMS: Record<DesignSystemId, DesignSystemSpec> = {
  ilovepdf: {
    id: 'ilovepdf',
    name: 'iLovePDF Classic',
    subtitle: 'Default · Crisp Utility & Crimson Clarity',
    mood: 'High-contrast productivity canvas with instant tool recognition and razor-sharp red actions.',
    isDark: false,
    swatches: ['#F5F6F9', '#FFFFFF', '#1E2229', '#E5322D'],
    tokens: {
      bg: '#F5F6F9',
      surface: '#FFFFFF',
      surfaceAlt: '#EFF1F5',
      border: '#E2E5EC',
      text: '#1E2229',
      muted: '#596170',
      accent: '#E5322D',
      accentHover: '#C92420',
      accentFg: '#FFFFFF',
      headerBg: '#FFFFFF',
      headerText: '#1E2229',
      headerBorder: '#E2E5EC',
      radius: '10px',
      radiusLg: '14px',
      fontDisplay: '"Plus Jakarta Sans", system-ui, sans-serif',
      fontBody: '"DM Sans", system-ui, sans-serif',
    },
  },
  claude: {
    id: 'claude',
    name: 'Claude Editorial',
    subtitle: 'Warm Parchment & Literary Terracotta',
    mood: 'Calm studio parchment surfaces paired with editorial Fraunces headings and warm terracotta focus.',
    isDark: false,
    swatches: ['#FAF9F5', '#F2EFE7', '#1A1915', '#D97757'],
    tokens: {
      bg: '#FAF9F5',
      surface: '#FFFFFF',
      surfaceAlt: '#F2EFE7',
      border: '#E4DFD3',
      text: '#1A1915',
      muted: '#5F5B51',
      accent: '#D97757',
      accentHover: '#C26142',
      accentFg: '#FFFFFF',
      headerBg: '#FAF9F5',
      headerText: '#1A1915',
      headerBorder: '#E4DFD3',
      radius: '12px',
      radiusLg: '16px',
      fontDisplay: '"Fraunces", Georgia, serif',
      fontBody: '"Plus Jakarta Sans", system-ui, sans-serif',
    },
  },
  airbnb: {
    id: 'airbnb',
    name: 'Airbnb Hospitality',
    subtitle: 'Airy White Canvas & Rausch Coral',
    mood: 'Approachable pure white canvas, soft generous corners, and vibrant coral-rose interactive actions.',
    isDark: false,
    swatches: ['#FFFFFF', '#F7F7F7', '#222222', '#FF385C'],
    tokens: {
      bg: '#FFFFFF',
      surface: '#FFFFFF',
      surfaceAlt: '#F7F7F7',
      border: '#EBEBEB',
      text: '#222222',
      muted: '#6A6A6A',
      accent: '#FF385C',
      accentHover: '#E01E44',
      accentFg: '#FFFFFF',
      headerBg: '#FFFFFF',
      headerText: '#222222',
      headerBorder: '#EBEBEB',
      radius: '16px',
      radiusLg: '20px',
      fontDisplay: '"Bricolage Grotesque", system-ui, sans-serif',
      fontBody: '"DM Sans", system-ui, sans-serif',
    },
  },
  mongodb: {
    id: 'mongodb',
    name: 'MongoDB Developer',
    subtitle: 'Deep Evergreen Chrome & Forest Authority',
    mood: 'Developer-grade precision pairing deep evergreen top navigation with crisp alabaster surfaces and emerald accents.',
    isDark: false,
    swatches: ['#F9FBFA', '#EDF4F0', '#001E2B', '#00684A'],
    tokens: {
      bg: '#F9FBFA',
      surface: '#FFFFFF',
      surfaceAlt: '#EDF4F0',
      border: '#D4E1DA',
      text: '#001E2B',
      muted: '#3D545E',
      accent: '#00684A',
      accentHover: '#00523A',
      accentFg: '#FFFFFF',
      headerBg: '#001E2B',
      headerText: '#FFFFFF',
      headerBorder: '#113344',
      radius: '8px',
      radiusLg: '12px',
      fontDisplay: '"Manrope", system-ui, sans-serif',
      fontBody: '"Public Sans", system-ui, sans-serif',
    },
  },
  'ec-council': {
    id: 'ec-council',
    name: 'EC-Council Cyber',
    subtitle: 'Obsidian Dark Mode & Security Crimson',
    mood: 'High-contrast dark command surface built for security-first teams with crisp crimson accents.',
    isDark: true,
    swatches: ['#0B0D12', '#141821', '#F3F5F8', '#E11D48'],
    tokens: {
      bg: '#0B0D12',
      surface: '#141821',
      surfaceAlt: '#1B202C',
      border: '#283040',
      text: '#F3F5F8',
      muted: '#9BA4B5',
      accent: '#E11D48',
      accentHover: '#BE123C',
      accentFg: '#FFFFFF',
      headerBg: '#0F1219',
      headerText: '#F3F5F8',
      headerBorder: '#232A38',
      radius: '6px',
      radiusLg: '10px',
      fontDisplay: '"Outfit", system-ui, sans-serif',
      fontBody: '"Public Sans", system-ui, sans-serif',
    },
  },
  stripe: {
    id: 'stripe',
    name: 'Stripe Precision',
    subtitle: 'Curated 6th · Slate Clarity & Electric Indigo',
    mood: 'Fintech hairline structure with deep midnight ink, crisp slate surfaces, and razor-sharp indigo controls.',
    isDark: false,
    swatches: ['#F6F9FC', '#EDF2F7', '#0A2540', '#635BFF'],
    tokens: {
      bg: '#F6F9FC',
      surface: '#FFFFFF',
      surfaceAlt: '#EDF2F7',
      border: '#DFE6EE',
      text: '#0A2540',
      muted: '#425466',
      accent: '#635BFF',
      accentHover: '#4E46E5',
      accentFg: '#FFFFFF',
      headerBg: '#FFFFFF',
      headerText: '#0A2540',
      headerBorder: '#DFE6EE',
      radius: '8px',
      radiusLg: '12px',
      fontDisplay: '"Plus Jakarta Sans", system-ui, sans-serif',
      fontBody: '"DM Sans", system-ui, sans-serif',
    },
  },
};

export const DESIGN_SYSTEM_LIST: DesignSystemSpec[] = [
  DESIGN_SYSTEMS.ilovepdf,
  DESIGN_SYSTEMS.claude,
  DESIGN_SYSTEMS.airbnb,
  DESIGN_SYSTEMS.mongodb,
  DESIGN_SYSTEMS['ec-council'],
  DESIGN_SYSTEMS.stripe,
];

function darkenHex(hex: string, amount = 0.14): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return hex;
  const r = Math.max(0, Math.round(parseInt(clean.slice(0, 2), 16) * (1 - amount)));
  const g = Math.max(0, Math.round(parseInt(clean.slice(2, 4), 16) * (1 - amount)));
  const b = Math.max(0, Math.round(parseInt(clean.slice(4, 6), 16) * (1 - amount)));
  return `#${[r, g, b].map((v) => v.toString(16).padStart(2, '0')).join('')}`;
}

export function applyDesignSystem(themeId: DesignSystemId, customAccent?: string): void {
  const spec = DESIGN_SYSTEMS[themeId] || DESIGN_SYSTEMS.ilovepdf;
  const root = document.documentElement;
  const t = spec.tokens;

  root.classList.toggle('dark', spec.isDark);
  root.setAttribute('data-theme', spec.id);

  const accent = customAccent && /^#[0-9a-fA-F]{6}$/.test(customAccent) ? customAccent : t.accent;
  const accentHover =
    customAccent && /^#[0-9a-fA-F]{6}$/.test(customAccent)
      ? darkenHex(customAccent, 0.14)
      : t.accentHover;

  root.style.setProperty('--st-bg', t.bg);
  root.style.setProperty('--st-surface', t.surface);
  root.style.setProperty('--st-surface-alt', t.surfaceAlt);
  root.style.setProperty('--st-border', t.border);
  root.style.setProperty('--st-text', t.text);
  root.style.setProperty('--st-muted', t.muted);
  root.style.setProperty('--st-accent', accent);
  root.style.setProperty('--st-accent-hover', accentHover);
  root.style.setProperty('--st-accent-fg', t.accentFg);
  root.style.setProperty('--st-header-bg', t.headerBg);
  root.style.setProperty('--st-header-text', t.headerText);
  root.style.setProperty('--st-header-border', t.headerBorder);
  root.style.setProperty('--st-radius', t.radius);
  root.style.setProperty('--st-radius-lg', t.radiusLg);
  root.style.setProperty('--st-font-display', t.fontDisplay);
  root.style.setProperty('--st-font-body', t.fontBody);
}
