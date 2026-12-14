import {
  KNOWN_ROUTES,
  getFirstEnabledRoute,
  getPageTitle,
  isRouteEnabled,
} from './config-loader.js';
import { closeAllModals } from './components/Modal.js';

/**
 * Deep section routes map onto their parent scrollable audience page + section anchor
 * so sharing #/student/login or #/educator/cpd scrolls smoothly straight to that section.
 */
const SECTION_MAP = {
  '/student/login': { page: '/student', anchor: 'how-to-login' },
  '/student/activities': { page: '/student', anchor: 'student-activities' },
  '/student/app': { page: '/student', anchor: 'download-app' },
  '/educator/login': { page: '/educator', anchor: 'teacher-login' },
  '/educator/cpd': { page: '/educator', anchor: 'teacher-cpd' },
  '/educator/app': { page: '/educator', anchor: 'download-app' },
};

/**
 * Hash-based SPA Router with smooth in-page anchor scrolling.
 */
export class Router {
  constructor({ rootEl, config, onRouteChange } = {}) {
    this.rootEl = rootEl;
    this.config = config;
    this.onRouteChange = onRouteChange;
    this.routes = new Map();
    this.currentPath = null;
    this.currentCleanUp = null;
    this.navSeq = 0;

    this.onHashChange = this.onHashChange.bind(this);
    window.addEventListener('hashchange', this.onHashChange);
  }

  addRoute(path, viewLoader) {
    this.routes.set(path, viewLoader);
    return this;
  }

  parseHash() {
    const raw = window.location.hash.slice(1);
    if (!raw || raw === '/') {
      return { rawPath: getFirstEnabledRoute(this.config), path: getFirstEnabledRoute(this.config), anchor: null };
    }

    const hashIdx = raw.indexOf('#', 1);
    let pathPart = hashIdx > -1 ? raw.slice(0, hashIdx) : raw;
    let anchor = hashIdx > -1 ? raw.slice(hashIdx + 1) : null;

    pathPart = pathPart.split('?')[0].replace(/\/+$/, '');
    if (!pathPart) {
      const def = getFirstEnabledRoute(this.config);
      return { rawPath: def, path: def, anchor: null };
    }
    if (!pathPart.startsWith('/')) pathPart = `/${pathPart}`;
    if (pathPart.toLowerCase() === '/getcredentials') {
      return { rawPath: '/getCredentials', path: '/getCredentials', anchor: null };
    }

    if (SECTION_MAP[pathPart]) {
      return {
        rawPath: pathPart,
        path: SECTION_MAP[pathPart].page,
        anchor: anchor || SECTION_MAP[pathPart].anchor,
      };
    }

    return { rawPath: pathPart, path: pathPart, anchor };
  }

  navigate(path, { replace = false } = {}) {
    const normalized = path.startsWith('/') ? path : `/${path}`;
    const targetHash = `#${normalized}`;
    if (replace) {
      window.location.replace(targetHash);
      return;
    }
    if (window.location.hash === targetHash) {
      this.handleRoute();
    } else {
      window.location.hash = targetHash;
    }
  }

  async handleRoute() {
    const seq = ++this.navSeq;
    const { rawPath, path, anchor } = this.parseHash();

    // Redirect disabled known routes cleanly to first enabled route
    if (KNOWN_ROUTES.has(rawPath) && !isRouteEnabled(this.config, rawPath)) {
      const fallbackRoute = getFirstEnabledRoute(this.config);
      if (fallbackRoute !== rawPath) {
        this.navigate(fallbackRoute, { replace: true });
        return;
      }
    }

    // Guard dedicated /getCredentials route by tenant configuration
    if (path === '/getCredentials' && this.config.credentialsPortal?.enabled !== true) {
      this.navigate('/404', { replace: true });
      return;
    }

    // Already on the target scrollable page and just scrolling to an in-page section
    if (path === this.currentPath && anchor) {
      const targetEl = document.getElementById(anchor);
      if (targetEl) {
        targetEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
        if (typeof this.onRouteChange === 'function') {
          const section = path.startsWith('/educator') ? 'educator' : 'student';
          this.onRouteChange({
            path,
            matchedPath: rawPath,
            section,
            pageTitle: getPageTitle(this.config, rawPath),
            anchor,
          });
        }
        return;
      }
    }

    closeAllModals();

    let matchedPath = path;
    let loader = this.routes.get(path);

    if (!loader) {
      matchedPath = '*';
      loader = this.routes.get('*');
    }
    if (!loader) return;

    const section = matchedPath === '/getCredentials'
      ? 'credentials'
      : matchedPath.startsWith('/educator')
        ? 'educator'
        : matchedPath.startsWith('/student')
          ? 'student'
          : getFirstEnabledRoute(this.config).startsWith('/educator')
            ? 'educator'
            : 'student';

    const pageTitle = getPageTitle(this.config, matchedPath === '*' ? '*' : rawPath);
    const appName = this.config.brand?.appName || 'Adobe Express for Education';
    document.title = `${pageTitle} | ${appName}`;

    const announcer = document.getElementById('route-announcer');
    if (announcer) {
      announcer.textContent = `${pageTitle}, ${appName}`;
    }

    if (typeof this.currentCleanUp === 'function') {
      try {
        this.currentCleanUp();
      } catch (err) {
        console.error('[router] Error during view cleanup:', err);
      }
      this.currentCleanUp = null;
    }

    this.currentPath = path;

    let renderFn;
    try {
      const mod = typeof loader === 'function' ? await loader() : loader;
      if (seq !== this.navSeq) return;
      renderFn = mod.default || mod;
    } catch (err) {
      console.error(`[router] Failed to load view for "${path}":`, err);
      return;
    }

    try {
      const result = await renderFn({
        router: this,
        config: this.config,
        path: matchedPath,
        requestedPath: rawPath,
        section,
      });
      if (seq !== this.navSeq) return;

      let viewNode = null;
      if (result instanceof Node) {
        viewNode = result;
      } else if (result && typeof result === 'object') {
        viewNode = result.el || result.node || null;
        this.currentCleanUp = result.destroy || result.cleanup || null;
      }

      if (viewNode) {
        this.rootEl.classList.remove('view-root');
        void this.rootEl.offsetWidth;
        this.rootEl.classList.add('view-root');
        this.rootEl.replaceChildren(viewNode);

        if (anchor) {
          requestAnimationFrame(() => {
            const el = document.getElementById(anchor);
            if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
            else window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
          });
        } else {
          window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
        }
      }
    } catch (err) {
      console.error(`[router] Error rendering view for "${path}":`, err);
    }

    if (typeof this.onRouteChange === 'function') {
      this.onRouteChange({
        path,
        matchedPath,
        section,
        pageTitle,
        anchor,
      });
    }
  }

  onHashChange() {
    this.handleRoute();
  }

  start() {
    if (!window.location.hash || window.location.hash === '#' || window.location.hash === '#/') {
      this.navigate(getFirstEnabledRoute(this.config), { replace: true });
    } else {
      this.handleRoute();
    }
  }

  destroy() {
    window.removeEventListener('hashchange', this.onHashChange);
    if (typeof this.currentCleanUp === 'function') {
      this.currentCleanUp();
      this.currentCleanUp = null;
    }
  }
}
