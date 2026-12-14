/**
 * ============================================================================
 *  Tenant Config Loader
 * ============================================================================
 *  Loads the active tenant from /config/active.js or ?tenant=<slug>,
 *  falls back to "sample" with a console warning if unknown, applies theme
 *  CSS custom properties, syncs PWA manifest / favicon / OG tags, and
 *  exposes section/route helpers derived strictly from the tenant config.
 * ============================================================================
 */

import { ACTIVE_TENANT } from '../config/active.js';
import sampleTenant from '../config/tenants/sample.js';
import { deepMerge } from './utils/dom.js';
import { initAnalytics } from './utils/analytics.js';
import { initI18n } from './utils/i18n.js';

const SLUG_RE = /^[a-z0-9][a-z0-9_-]*$/i;

const THEME_KEY_MAP = {
  primary: '--color-primary',
  primaryHover: '--color-primary-hover',
  primaryDeep: '--color-primary-deep',
  primaryDarker: '--color-primary-darker',
  accent: '--color-accent',
  accentHover: '--color-accent-hover',
  accentActive: '--color-accent-active',
  accentDeep: '--color-accent-deep',
  accentSoft: '--color-accent-soft',
  accentInk: '--color-accent-ink',
  teal: '--color-teal',
  amber: '--color-amber',
  bgMain: '--color-bg-main',
  bgAmbient: '--color-bg-ambient',
  surface: '--color-surface',
  surfaceElevated: '--color-surface-elevated',
  surfaceMuted: '--color-surface-muted',
  surfaceSunken: '--color-surface-sunken',
  textPrimary: '--color-text-primary',
  textStrong: '--color-text-strong',
  textSecondary: '--color-text-secondary',
  textMuted: '--color-text-muted',
  border: '--color-border',
  radiusSm: '--radius-sm',
  radiusMd: '--radius-md',
  radiusLg: '--radius-lg',
  radiusTile: '--radius-tile',
  radiusXl: '--radius-xl',
  fontHeading: '--font-heading',
  fontBody: '--font-body',
  font: '--font-body',
  heroGradient: '--gradient-hero-text',
  pageTitleGradient: '--gradient-page-title',
  headerBg: '--header-bg',
};

const SECTION_ITEM_ROUTES = {
  student: [
    { key: 'login', route: '/student/login', defaultIcon: 'log-in' },
    { key: 'activities', route: '/student/activities', defaultIcon: 'sparkles' },
    { key: 'app', route: '/student/app', defaultIcon: 'smartphone' },
  ],
  educator: [
    { key: 'login', route: '/educator/login', defaultIcon: 'log-in' },
    { key: 'cpd', route: '/educator/cpd', defaultIcon: 'presentation' },
    { key: 'app', route: '/educator/app', defaultIcon: 'smartphone' },
  ],
};

export const KNOWN_ROUTES = new Set([
  '/student',
  '/student/login',
  '/student/activities',
  '/student/app',
  '/educator',
  '/educator/login',
  '/educator/cpd',
  '/educator/app',
]);

let currentConfig = null;
let currentSlug = 'sample';
let manifestBlobUrl = null;

function resolveRequestedSlug() {
  try {
    const params = new URLSearchParams(window.location.search);
    const queryTenant = params.get('tenant')?.trim();
    if (queryTenant) return { slug: queryTenant, source: 'query' };
  } catch {
    // Ignore URL parsing issues
  }
  return { slug: String(ACTIVE_TENANT || 'sample').trim(), source: 'active.js' };
}

function toAbsoluteUrl(relativeOrAbsolute) {
  if (!relativeOrAbsolute) return '';
  try {
    return new URL(relativeOrAbsolute, window.location.href).href;
  } catch {
    return relativeOrAbsolute;
  }
}

export function applyThemeOverrides(theme = {}) {
  const root = document.documentElement;
  if (!theme || typeof theme !== 'object') return;
  const entries = Object.entries(theme).filter(([, v]) => v !== undefined && v !== null && v !== '');
  if (!entries.length) return;

  for (const [key, value] of entries) {
    const strVal = String(value).trim();
    if (!strVal) continue;
    if (key.startsWith('--')) {
      root.style.setProperty(key, strVal);
    } else if (key === 'font') {
      root.style.setProperty('--font-body', strVal);
      root.style.setProperty('--font-heading', strVal);
    } else if (THEME_KEY_MAP[key]) {
      root.style.setProperty(THEME_KEY_MAP[key], strVal);
    }
  }

  // Derive harmonious companion tokens when a tenant overrides only primary or accent
  if (theme.primary) {
    const p = String(theme.primary).trim();
    if (!theme.primaryHover && !theme['--color-primary-hover']) {
      root.style.setProperty('--color-primary-hover', `color-mix(in srgb, ${p} 86%, white)`);
    }
    if (!theme.primaryDeep && !theme['--color-primary-deep']) {
      root.style.setProperty('--color-primary-deep', `color-mix(in srgb, ${p} 82%, black)`);
    }
    if (!theme.primaryDarker && !theme['--color-primary-darker']) {
      root.style.setProperty('--color-primary-darker', `color-mix(in srgb, ${p} 72%, black)`);
    }
    if (!theme['--color-primary-light']) {
      root.style.setProperty('--color-primary-light', `color-mix(in srgb, ${p} 8%, transparent)`);
    }
    if (!theme['--color-primary-soft']) {
      root.style.setProperty('--color-primary-soft', `color-mix(in srgb, ${p} 14%, transparent)`);
    }
    if (!theme['--shadow-toggle-active']) {
      root.style.setProperty('--shadow-toggle-active', `0 2px 10px color-mix(in srgb, ${p} 38%, transparent)`);
    }
  }

  if (theme.accent) {
    const a = String(theme.accent).trim();
    if (!theme.accentHover && !theme['--color-accent-hover']) {
      root.style.setProperty('--color-accent-hover', `color-mix(in srgb, ${a} 85%, black)`);
    }
    if (!theme.accentSoft && !theme['--color-accent-soft']) {
      root.style.setProperty('--color-accent-soft', `color-mix(in srgb, ${a} 14%, white)`);
    }
    if (!theme.accentInk && !theme['--color-accent-ink']) {
      root.style.setProperty('--color-accent-ink', `color-mix(in srgb, ${a} 78%, black)`);
    }
    if (!theme['--color-accent-border']) {
      root.style.setProperty('--color-accent-border', `color-mix(in srgb, ${a} 28%, transparent)`);
    }
    if (!theme['--color-accent-hover-border']) {
      root.style.setProperty('--color-accent-hover-border', `color-mix(in srgb, ${a} 48%, transparent)`);
    }
  }
}

export function syncHeadMeta(config) {
  const { brand, theme } = config;
  const appName = brand.appName || 'Adobe Express for Education';
  const shortName = brand.shortName || appName;
  const description = brand.tagline || '';
  const themeColor = theme?.themeColor || theme?.['--color-surface'] || '#ffffff';
  const bgColor = theme?.bgMain || theme?.['--color-bg-main'] || '#f8fafc';

  document.title = appName;

  const setMeta = (selector, attr, value) => {
    if (!value) return;
    const el = document.querySelector(selector);
    if (el) el.setAttribute(attr, value);
  };

  setMeta('meta[name="description"]', 'content', description);
  setMeta('meta[name="application-name"]', 'content', appName);
  setMeta('meta[name="apple-mobile-web-app-title"]', 'content', shortName);
  setMeta('meta[name="theme-color"]', 'content', themeColor);

  setMeta('meta[property="og:title"]', 'content', appName);
  setMeta('meta[property="og:site_name"]', 'content', appName);
  setMeta('meta[property="og:description"]', 'content', description);
  setMeta('meta[property="og:image"]', 'content', toAbsoluteUrl(brand.ogImage));

  setMeta('meta[name="twitter:title"]', 'content', appName);
  setMeta('meta[name="twitter:description"]', 'content', description);
  setMeta('meta[name="twitter:image"]', 'content', toAbsoluteUrl(brand.ogImage));

  if (brand.favicon) {
    const faviconUrl = toAbsoluteUrl(brand.favicon);
    const favLink = document.getElementById('tenant-favicon');
    if (favLink) {
      favLink.href = faviconUrl;
      if (brand.favicon.endsWith('.png')) favLink.type = 'image/png';
      else if (brand.favicon.endsWith('.ico')) favLink.type = 'image/x-icon';
      else favLink.type = 'image/svg+xml';
    }
    const appleLink = document.getElementById('tenant-apple-icon');
    if (appleLink) appleLink.href = faviconUrl;
  }

  // Dynamically generate tenant-driven PWA manifest blob URL
  try {
    const firstRoute = getFirstEnabledRoute(config);
    const iconUrl = toAbsoluteUrl(brand.favicon || brand.logo);
    const iconType = iconUrl.endsWith('.png') ? 'image/png' : 'image/svg+xml';
    const manifestData = {
      name: appName,
      short_name: shortName,
      description,
      start_url: toAbsoluteUrl(`./#${firstRoute}`),
      scope: toAbsoluteUrl('./'),
      display: 'standalone',
      orientation: 'portrait-primary',
      theme_color: themeColor,
      background_color: bgColor,
      icons: iconUrl
        ? [{ src: iconUrl, sizes: iconType === 'image/png' ? '192x192' : 'any', type: iconType, purpose: 'any maskable' }]
        : [],
    };
    const blob = new Blob([JSON.stringify(manifestData, null, 2)], { type: 'application/manifest+json' });
    if (manifestBlobUrl) URL.revokeObjectURL(manifestBlobUrl);
    manifestBlobUrl = URL.createObjectURL(blob);
    const manifestLink = document.getElementById('tenant-manifest');
    if (manifestLink) manifestLink.href = manifestBlobUrl;
  } catch {
    // Static manifest.webmanifest stays active if Blob URLs are unavailable
  }
}

export async function loadTenantConfig() {
  const { slug: requested, source } = resolveRequestedSlug();
  let loadedModule = null;
  let resolvedSlug = requested;

  if (!requested || !SLUG_RE.test(requested) || requested === '_template') {
    console.warn(`[config-loader] Invalid tenant slug "${requested}" (from ${source}). Falling back to "sample".`);
    resolvedSlug = 'sample';
    loadedModule = sampleTenant;
  } else if (requested === 'sample') {
    loadedModule = sampleTenant;
  } else {
    try {
      const mod = await import(`../config/tenants/${requested}.js`);
      loadedModule = mod.default || mod.TENANT || mod.CONFIG || null;
      if (!loadedModule || typeof loadedModule !== 'object') {
        throw new Error('Tenant module did not export a default configuration object.');
      }
    } catch (err) {
      console.warn(
        `[config-loader] Unknown or unloadable tenant "${requested}" (from ${source}). Falling back to "sample".`,
        err?.message || err,
      );
      resolvedSlug = 'sample';
      loadedModule = sampleTenant;
    }
  }

  const merged = resolvedSlug === 'sample'
    ? deepMerge({}, sampleTenant)
    : deepMerge(sampleTenant, loadedModule);

  // Preserve tenant's explicit theme object (do not merge sample keys if tenant set its own)
  merged.theme = loadedModule.theme ? { ...loadedModule.theme } : {};
  merged._slug = resolvedSlug;

  currentConfig = merged;
  currentSlug = resolvedSlug;

  applyThemeOverrides(merged.theme);
  syncHeadMeta(merged);
  initI18n(merged.i18n);
  initAnalytics(merged.analytics?.ga4MeasurementId, { tenant: resolvedSlug });

  return merged;
}

export function getConfig() {
  return currentConfig || sampleTenant;
}

export function getActiveTenantSlug() {
  return currentSlug;
}

/* ----------------------------------------------------------------------------
 * Section & Route Introspection Helpers
 * ------------------------------------------------------------------------- */
export function getEnabledSections(config = getConfig()) {
  const out = [];
  if (config.sections?.student?.enabled !== false) out.push('student');
  if (config.sections?.educator?.enabled !== false) out.push('educator');
  return out;
}

export function getEnabledNavItems(config = getConfig(), section = 'student') {
  const sec = config.sections?.[section];
  if (!sec || sec.enabled === false) return [];
  const definitions = SECTION_ITEM_ROUTES[section] || [];
  return definitions
    .filter((def) => sec.items?.[def.key]?.enabled !== false)
    .map((def) => {
      const itemCfg = sec.items?.[def.key] || {};
      return {
        key: def.key,
        route: def.route,
        label: itemCfg.label || def.key,
        short: itemCfg.short || itemCfg.label || def.key,
        icon: itemCfg.icon || def.defaultIcon,
      };
    });
}

export function getFirstEnabledRoute(config = getConfig()) {
  const sections = getEnabledSections(config);
  if (sections.includes('student')) return '/student';
  if (sections.includes('educator')) return '/educator';
  return '/student';
}

export function isRouteEnabled(config = getConfig(), path = '/') {
  const enabledSections = getEnabledSections(config);
  if (path === '/student') return enabledSections.includes('student');
  if (path === '/educator') return enabledSections.includes('educator');

  for (const sec of ['student', 'educator']) {
    const items = getEnabledNavItems(config, sec);
    if (items.some((item) => item.route === path)) return true;
  }
  return false;
}

export function getPageTitle(config = getConfig(), path = '/') {
  const secStudent = config.sections?.student;
  const secEducator = config.sections?.educator;

  const map = {
    '/student': `${secStudent?.label || 'Student'} Home`,
    '/student/login': secStudent?.items?.login?.label || config.student?.login?.title || 'How to Login',
    '/student/activities': secStudent?.items?.activities?.label || config.student?.activities?.title || 'Student Activities',
    '/student/app': secStudent?.items?.app?.label || 'Download the App',
    '/educator': `${secEducator?.label || 'Educator'} Home`,
    '/educator/login': secEducator?.items?.login?.label || config.educator?.login?.title || 'Teacher Login',
    '/educator/cpd': secEducator?.items?.cpd?.label || config.educator?.cpd?.title || 'Teacher Training / CPD',
    '/educator/app': secEducator?.items?.app?.label || 'Download the App',
    '/getCredentials': config.credentialsPortal?.pageTitle || 'Get Credentials',
    '*': config.notFound?.title || 'Page Not Found',
  };

  return map[path] || map['*'];
}
