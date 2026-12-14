/**
 * ============================================================================
 *  Service Worker — App Shell Cache Only
 * ============================================================================
 *  Caches static app-shell assets for fast repeat loads and offline fallback.
 *  SECURITY RULE: NEVER cache student records or credential responses!
 * ============================================================================
 */

const CACHE_NAME = 'edu-portal-shell-v1.3.2';

const PRECACHE_ASSETS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './css/theme.css',
  './css/components.css',
  './css/app.css',
  './config/active.js',
  './js/main.js',
  './js/router.js',
  './js/config-loader.js',
  './js/utils/dom.js',
  './js/utils/icons.js',
  './js/utils/brand.js',
  './js/utils/clipboard.js',
  './js/utils/analytics.js',
  './js/utils/i18n.js',
  './js/components/Modal.js',
  './js/components/Toast.js',
  './js/components/Skeleton.js',
  './js/components/Navbar.js',
  './js/components/Footer.js',
  './js/components/HeroBanner.js',
  './js/components/YoutubePromoModal.js',
  './js/components/CertificateModal.js',
  './js/components/VideoPlayer.js',
  './js/components/ContentCard.js',
  './js/components/AppDownload.js',
  './js/components/SearchableSelect.js',
  './js/services/credentialsService.js',
  './js/services/activitySubmissionService.js',
  './js/services/adapters/mockAdapter.js',
  './js/services/adapters/sheetsAdapter.js',
  './assets/shared/placeholder-thumb.svg',
  './assets/shared/placeholder-qr.svg',
];

function isExcludedFromCache(url) {
  const u = url.toLowerCase();
  return (
    u.includes('/data/') ||
    u.includes('students.json') ||
    u.includes('credentials') ||
    u.includes('action=getcredentials') ||
    u.includes('action=getstudents') ||
    u.includes('script.google.com') ||
    u.includes('script.googleusercontent.com') ||
    u.includes('googletagmanager.com') ||
    u.includes('google-analytics.com') ||
    u.includes('analytics.google.com')
  );
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(PRECACHE_ASSETS))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.map((key) => (key !== CACHE_NAME ? caches.delete(key) : null))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = req.url;

  // STRICT RULE: Never cache credential endpoints, student data, or analytics
  if (isExcludedFromCache(url)) {
    event.respondWith(fetch(req));
    return;
  }

  // Only cache same-origin static shell files
  const reqOrigin = new URL(url).origin;
  if (reqOrigin !== self.location.origin) {
    return;
  }

  event.respondWith(
    caches.match(req).then((cached) => {
      const networkFetch = fetch(req)
        .then((networkRes) => {
          if (
            networkRes &&
            networkRes.status === 200 &&
            (url.includes('/css/') || url.includes('/js/') || url.includes('/config/') || url.includes('/assets/'))
          ) {
            const clone = networkRes.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(req, clone));
          }
          return networkRes;
        })
        .catch(() => cached);

      return cached || networkFetch;
    }),
  );
});
