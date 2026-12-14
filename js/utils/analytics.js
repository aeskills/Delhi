/**
 * Privacy-first runtime Google Analytics 4 (GA4) helper.
 * If tenant config sets `analytics.ga4MeasurementId`, injects gtag.js dynamically.
 * K-12 privacy rule: NEVER send student names, school names, roll numbers or credentials.
 */

let activeMeasurementId = '';
let activeTenantSlug = '';
let lastTrackedPath = null;

function cleanParams(params = {}) {
  const out = {};
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== null && v !== '') out[k] = v;
  }
  return out;
}

export function initAnalytics(measurementId, { tenant = '' } = {}) {
  const id = String(measurementId || '').trim();
  activeTenantSlug = String(tenant || '').trim();
  if (!id || !/^G-[A-Z0-9]+$/i.test(id)) {
    activeMeasurementId = '';
    return;
  }
  activeMeasurementId = id;

  const existingScript = document.querySelector(`script[data-ga4-id="${id}"]`)
    || document.querySelector(`script[src*="googletagmanager.com/gtag/js?id=${encodeURIComponent(id)}"]`);

  if (!existingScript) {
    const script = document.createElement('script');
    script.async = true;
    script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(id)}`;
    script.dataset.ga4Id = id;
    document.head.append(script);
  }

  window.dataLayer = window.dataLayer || [];
  if (typeof window.gtag !== 'function') {
    window.gtag = function gtag() {
      window.dataLayer.push(arguments);
    };
  }

  if (existingScript?.dataset?.ga4Configured !== 'true') {
    window.gtag('js', new Date());
    window.gtag('config', id, {
      send_page_view: false,
      allow_google_signals: false,
      allow_ad_personalization_signals: false,
      transport_type: 'beacon',
    });
  }
}

export function trackPageView({ path, title, section } = {}) {
  if (!activeMeasurementId || typeof window.gtag !== 'function') return;
  const normalizedPath = String(path || '/').trim() || '/';
  if (normalizedPath === lastTrackedPath) return;
  lastTrackedPath = normalizedPath;
  try {
    window.gtag('event', 'page_view', cleanParams({
      send_to: activeMeasurementId,
      page_path: normalizedPath,
      page_title: title || document.title,
      page_location: window.location.href,
      portal_section: section,
      tenant_slug: activeTenantSlug,
    }));
  } catch {
    // Never interrupt user experience
  }
}

export function trackEvent(eventName, params = {}) {
  if (!activeMeasurementId || typeof window.gtag !== 'function' || !eventName) return;
  try {
    window.gtag('event', eventName, cleanParams({
      send_to: activeMeasurementId,
      tenant_slug: activeTenantSlug,
      ...params,
    }));
  } catch {
    // Non-blocking
  }
}
