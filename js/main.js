import { loadTenantConfig } from './config-loader.js';
import { Navbar } from './components/Navbar.js';
import { Footer } from './components/Footer.js';
import { showYoutubeArrivalPromo } from './components/YoutubePromoModal.js';
import { Router } from './router.js';
import { trackPageView } from './utils/analytics.js';
import { t } from './utils/i18n.js';

function initServiceWorker(config) {
  if (!('serviceWorker' in navigator) || config.pwa?.enabled === false) return;
  const isLocal = window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1';
  if (isLocal && !config.pwa?.registerOnLocalhost) return;

  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch((err) => {
      console.warn('[sw] Registration skipped or failed:', err);
    });
  });
}

async function initApp() {
  if ('scrollRestoration' in history) {
    history.scrollRestoration = 'manual';
  }

  const config = await loadTenantConfig();
  initServiceWorker(config);

  const skipLink = document.getElementById('skip-link');
  if (skipLink) {
    skipLink.textContent = t('nav.skipToContent', 'Skip to main content');
  }

  const headerRoot = document.getElementById('header-root');
  const footerRoot = document.getElementById('footer-root');
  const bottomNavRoot = document.getElementById('bottom-nav-root');
  const overlayRoot = document.getElementById('overlay-root');
  const viewRoot = document.getElementById('view-root');

  const navbar = Navbar(config);
  headerRoot.replaceChildren(navbar.header);
  overlayRoot.replaceChildren(navbar.drawerLayer);
  bottomNavRoot.replaceChildren(navbar.bottomNav);
  footerRoot.replaceChildren(Footer(config));

  const router = new Router({
    rootEl: viewRoot,
    config,
    onRouteChange: ({ path, matchedPath, section, pageTitle, anchor }) => {
      navbar.update({ path, section, anchor });
      trackPageView({ path: matchedPath || path, title: document.title || pageTitle, section });
    },
  });

  router
    .addRoute('/student', () => import('./views/studentHome.js'))
    .addRoute('/student/login', () => import('./views/studentLogin.js'))
    .addRoute('/student/activities', () => import('./views/studentActivities.js'))
    .addRoute('/student/app', () => import('./views/appDownload.js'))
    .addRoute('/educator', () => import('./views/educatorHome.js'))
    .addRoute('/educator/login', () => import('./views/educatorLogin.js'))
    .addRoute('/educator/cpd', () => import('./views/educatorCpd.js'))
    .addRoute('/educator/app', () => import('./views/appDownload.js'))
    .addRoute('/getCredentials', () => import('./views/getCredentials.js'))
    .addRoute('*', () => import('./views/notFound.js'));

  router.start();

  // Promote configured YouTube channel on arrival / page reload (disabled on dedicated /getCredentials page)
  if (router.parseHash().path !== '/getCredentials') {
    showYoutubeArrivalPromo(config, { delayMs: 450 });
  }
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initApp);
} else {
  initApp();
}
