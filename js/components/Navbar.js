import { h } from '../utils/dom.js';
import { icon } from '../utils/icons.js';
import { brandLogo, brandName, withX } from '../utils/brand.js';
import { trackEvent } from '../utils/analytics.js';
import { t } from '../utils/i18n.js';
import { getEnabledNavItems, getEnabledSections, getFirstEnabledRoute } from '../config-loader.js';
import { lockScroll, unlockScroll, pushLayer, popLayer, trapTab, isTopLayer } from './Modal.js';

const ITEM_SECTION_ID = {
  student: {
    login: 'how-to-login',
    activities: 'student-activities',
    app: 'download-app',
  },
  educator: {
    login: 'teacher-login',
    cpd: 'teacher-cpd',
    app: 'download-app',
  },
};

/**
 * Student <-> Educator segmented pill toggle switch.
 * Renders null automatically if fewer than 2 audience sections are enabled.
 */
export function SectionSwitch({ config, className = '', current = 'student', onSelect } = {}) {
  const enabled = getEnabledSections(config);
  if (enabled.length < 2) return null;

  return h('nav', {
    class: `section-switch ${className}`.trim(),
    'aria-label': t('nav.switchLabel', 'Choose Student or Educator'),
  },
  ...enabled.map((sec) => {
    const secCfg = config.sections[sec];
    return h('a', {
      href: `#/${sec}`,
      'data-section-link': sec,
      'aria-current': sec === current ? 'true' : null,
      onClick: () => {
        trackEvent('section_switch', { target_section: sec });
        onSelect?.(sec);
      },
    },
    icon(sec === 'student' ? 'users' : 'presentation', { size: 16 }),
    secCfg.label);
  }));
}

/**
 * Sticky frosted-glass header (brand left; YouTube promo button + Student/Educator
 * toggle on the extreme right), slide-out mobile drawer, and scroll-spy bottom tab bar.
 */
export function Navbar(config) {
  const enabledSections = getEnabledSections(config);
  let activeSection = enabledSections[0] || 'student';
  let activePath = getFirstEnabledRoute(config);
  let drawerOpen = false;
  let observer = null;

  const appName = config.brand?.appName || 'Adobe Express for Education';
  const showLogo = config.brand?.hideNavbarLogo !== true;

  /* ---------- Sticky Header ---------- */
  const brandLink = h('a', {
    class: 'brand',
    href: `#/${activeSection}`,
    'aria-label': `${appName}, home`,
    onClick: (e) => {
      if (document.body.classList.contains('is-credentials-page')) {
        e.preventDefault();
        return;
      }
      const hero = document.getElementById(`${activeSection}-hero`);
      if (hero) {
        e.preventDefault();
        window.scrollTo({ top: 0, behavior: 'smooth' });
        history.replaceState(null, '', `#/${activeSection}`);
      }
    },
  },
  showLogo ? brandLogo(config.brand, 'brand-logo', 38) : null,
  brandName(appName));

  /* Optional YouTube Channel Promotion Button + Callout Popover (right beside toggle) */
  const ytCfg = config.youtubePromo;
  let ytWrap = null;

  if (ytCfg && ytCfg.enabled !== false && ytCfg.channelUrl) {
    const btnLabel = ytCfg.navButtonLabel || 'YouTube Tutorials';
    const calloutText = ytCfg.navCalloutText || 'Subscribe on YouTube to explore Adobe Express independently.';

    const youtubeBtn = h('a', {
      class: 'header-yt-btn',
      href: ytCfg.channelUrl,
      target: '_blank',
      rel: 'noopener noreferrer',
      'aria-label': `${btnLabel} — ${calloutText} (opens in a new tab)`,
      'aria-describedby': 'yt-tutorials-callout',
    },
    h('span', { class: 'header-yt-icon', 'aria-hidden': 'true' }, icon('play', { size: 11 })),
    h('span', null, btnLabel));

    const ytCloseBtn = h('button', {
      type: 'button',
      class: 'yt-callout-close',
      'aria-label': 'Dismiss YouTube tip',
    }, '×');

    const ytCallout = h('div', {
      id: 'yt-tutorials-callout',
      class: 'yt-callout',
      role: 'tooltip',
    },
    h('span', { class: 'yt-callout-arrow', 'aria-hidden': 'true' }),
    h('span', { class: 'yt-callout-dot', 'aria-hidden': 'true' }),
    h('span', { class: 'yt-callout-text' }, calloutText),
    ytCloseBtn);

    ytWrap = h('div', { class: 'header-yt-wrap' }, youtubeBtn, ytCallout);

    let ytAutoHideTimer = null;
    let ytDismissedManually = false;

    const hideArrivalCallout = () => {
      ytWrap.classList.remove('is-callout-open');
      if (ytAutoHideTimer) {
        clearTimeout(ytAutoHideTimer);
        ytAutoHideTimer = null;
      }
    };

    ytCloseBtn.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      ytDismissedManually = true;
      hideArrivalCallout();
    });

    youtubeBtn.addEventListener('click', () => {
      trackEvent('youtube_click', { location: 'navbar', section: activeSection });
      ytDismissedManually = true;
      hideArrivalCallout();
    });

    ytWrap.addEventListener('mouseenter', () => {
      if (ytAutoHideTimer) {
        clearTimeout(ytAutoHideTimer);
        ytAutoHideTimer = null;
      }
    });

    ytWrap.addEventListener('mouseleave', () => {
      if (ytWrap.classList.contains('is-callout-open')) {
        ytAutoHideTimer = setTimeout(hideArrivalCallout, 2400);
      }
    });

    window.addEventListener('edu:yt-promo-closed', (ev) => {
      if (ytDismissedManually || ev?.detail?.subscribed) return;
      setTimeout(() => {
        if (ytDismissedManually) return;
        ytWrap.classList.add('is-callout-open');
        ytAutoHideTimer = setTimeout(hideArrivalCallout, 6500);
      }, 350);
    }, { once: true });
  }

  const headerSwitch = SectionSwitch({ config, className: 'header-switch', current: activeSection });
  const menuBtn = h('button', {
    type: 'button',
    class: 'icon-btn menu-btn',
    'aria-label': t('nav.openMenu', 'Open menu'),
    'aria-expanded': 'false',
    'aria-controls': 'app-drawer',
  }, icon('menu', { size: 22 }));

  const header = h('header', { class: 'app-header' },
    h('div', { class: 'header-container' },
      brandLink,
      h('div', { class: 'header-right' }, ytWrap, headerSwitch, menuBtn)));

  /* ---------- Smooth In-Page Scroll Helper ---------- */
  function highlightSectionId(sectionId) {
    for (const root of [drawerLayer, bottomNav]) {
      for (const el of root.querySelectorAll('[data-section-id]')) {
        if (el.dataset.sectionId === sectionId) el.setAttribute('aria-current', 'page');
        else el.removeAttribute('aria-current');
      }
    }
  }

  function handleSectionLinkClick(e, targetSection, sectionId) {
    if (targetSection === activeSection && sectionId) {
      const targetEl = document.getElementById(sectionId);
      if (targetEl) {
        e.preventDefault();
        closeDrawer({ restoreFocus: false });
        if (sectionId === `${activeSection}-hero`) {
          window.scrollTo({ top: 0, behavior: 'smooth' });
        } else {
          targetEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
        highlightSectionId(sectionId);
        return;
      }
    }
    closeDrawer({ restoreFocus: false });
  }

  /* ---------- Slide-in Mobile Drawer ---------- */
  const drawerClose = h('button', {
    type: 'button',
    class: 'icon-btn',
    'aria-label': t('nav.closeMenu', 'Close menu'),
  }, icon('x', { size: 22 }));

  const drawerSwitch = SectionSwitch({
    config,
    className: 'drawer-switch',
    current: activeSection,
    onSelect: () => closeDrawer({ restoreFocus: false }),
  });

  const drawerNav = h('nav', { class: 'drawer-nav', 'aria-label': 'All sections' });

  function buildDrawerLinks() {
    drawerNav.replaceChildren(
      ...enabledSections.map((sec) => {
        const secCfg = config.sections[sec];
        const items = getEnabledNavItems(config, sec);
        const heroId = `${sec}-hero`;
        return h('div', { class: 'drawer-group' },
          h('h2', { class: 'drawer-group-title' }, secCfg.groupLabel || `For ${secCfg.label}s`),
          h('ul', null,
            h('li', null,
              h('a', {
                class: 'drawer-link',
                href: `#/${sec}`,
                'data-route': `/${sec}`,
                'data-section-id': heroId,
                onClick: (e) => handleSectionLinkClick(e, sec, heroId),
              },
              h('span', { class: 'drawer-link-icon' }, icon('home', { size: 18 })),
              h('span', null, `${secCfg.label} ${t('nav.homeShort', 'Home')}`))),
            ...items.map((item) => {
              const secId = ITEM_SECTION_ID[sec]?.[item.key] || '';
              return h('li', null,
                h('a', {
                  class: 'drawer-link',
                  href: `#${item.route}`,
                  'data-route': item.route,
                  'data-section-id': secId,
                  onClick: (e) => handleSectionLinkClick(e, sec, secId),
                },
                h('span', { class: 'drawer-link-icon' }, icon(item.icon || 'home', { size: 18 })),
                h('span', null, item.label)));
            })));
      }),
    );
  }

  const drawer = h('div', {
    id: 'app-drawer',
    class: 'drawer',
    role: 'dialog',
    'aria-modal': 'true',
    'aria-labelledby': 'drawer-title',
    tabindex: '-1',
  },
  h('div', { class: 'drawer-header' },
    h('div', { class: 'drawer-brand' },
      showLogo ? brandLogo(config.brand, 'brand-logo footer-logo', 30) : null,
      h('p', { id: 'drawer-title', class: 'drawer-brand-name' }, ...withX(appName))),
    drawerClose),
  h('div', { class: 'drawer-body' }, drawerSwitch, drawerNav),
  config.brand?.footerText ? h('p', { class: 'drawer-footer' }, config.brand.footerText) : null);

  const drawerOverlay = h('div', { class: 'drawer-overlay' });
  const drawerLayer = h('div', { class: 'drawer-layer', hidden: true }, drawerOverlay, drawer);

  function onDrawerKey(e) {
    if (!isTopLayer(drawerLayer)) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      closeDrawer();
      return;
    }
    trapTab(e, drawer);
  }

  function openDrawer() {
    if (drawerOpen) return;
    drawerOpen = true;
    drawerLayer.hidden = false;
    void drawerLayer.offsetWidth;
    drawerLayer.classList.add('is-open');
    menuBtn.setAttribute('aria-expanded', 'true');
    lockScroll();
    pushLayer(drawerLayer);
    document.addEventListener('keydown', onDrawerKey);
    requestAnimationFrame(() => drawerClose.focus({ preventScroll: true }));
  }

  function closeDrawer({ restoreFocus = true } = {}) {
    if (!drawerOpen) return;
    drawerOpen = false;
    drawerLayer.classList.remove('is-open');
    menuBtn.setAttribute('aria-expanded', 'false');
    document.removeEventListener('keydown', onDrawerKey);
    popLayer(drawerLayer);
    unlockScroll();
    setTimeout(() => {
      if (!drawerOpen) drawerLayer.hidden = true;
    }, 320);
    if (restoreFocus) menuBtn.focus({ preventScroll: true });
  }

  menuBtn.addEventListener('click', openDrawer);
  drawerClose.addEventListener('click', () => closeDrawer());
  drawerOverlay.addEventListener('click', () => closeDrawer());

  /* ---------- Mobile Bottom Tab Bar with Scroll-Spy ---------- */
  const bottomList = h('ul', { class: 'bottom-nav-list' });
  const bottomNav = h('nav', { class: 'bottom-nav', 'aria-label': 'Quick section navigation' }, bottomList);

  function setupScrollSpy() {
    if (observer) {
      observer.disconnect();
      observer = null;
    }
    if (typeof IntersectionObserver === 'undefined') return;

    const heroId = `${activeSection}-hero`;
    const items = getEnabledNavItems(config, activeSection);
    const ids = [heroId, ...items.map((it) => ITEM_SECTION_ID[activeSection]?.[it.key]).filter(Boolean)];
    const elements = ids.map((id) => document.getElementById(id)).filter(Boolean);
    if (!elements.length) return;

    observer = new IntersectionObserver((entries) => {
      const visible = entries
        .filter((e) => e.isIntersecting)
        .sort((a, b) => b.intersectionRatio - a.intersectionRatio);
      if (visible.length > 0) {
        highlightSectionId(visible[0].target.id);
      }
    }, {
      rootMargin: '-80px 0px -45% 0px',
      threshold: [0.1, 0.3, 0.6],
    });

    elements.forEach((el) => observer.observe(el));
  }

  function buildSectionNavigation() {
    const secCfg = config.sections?.[activeSection] || {};
    const items = getEnabledNavItems(config, activeSection);
    const heroId = `${activeSection}-hero`;

    const tabs = [
      {
        label: `${secCfg.label || activeSection} Top`,
        short: 'Top',
        route: `/${activeSection}`,
        sectionId: heroId,
        icon: 'home',
      },
      ...items.map((item) => ({
        ...item,
        sectionId: ITEM_SECTION_ID[activeSection]?.[item.key] || '',
      })),
    ];

    bottomList.replaceChildren(
      ...tabs.map((tab) => h('li', null,
        h('a', {
          href: `#${tab.route}`,
          'data-route': tab.route,
          'data-section-id': tab.sectionId,
          'aria-label': tab.label,
          onClick: (e) => handleSectionLinkClick(e, activeSection, tab.sectionId),
        },
        h('span', { class: 'tab-icon' }, icon(tab.icon || 'home', { size: 22 })),
        h('span', { class: 'tab-label', 'aria-hidden': 'true' }, tab.short)))),
    );

    brandLink.href = `#/${activeSection}`;
    buildDrawerLinks();
    syncActiveAttributes();
  }

  function syncActiveAttributes() {
    const heroId = `${activeSection}-hero`;
    highlightSectionId(heroId);
    for (const sw of [header, drawerLayer]) {
      for (const link of sw.querySelectorAll('[data-section-link]')) {
        if (link.dataset.sectionLink === activeSection) link.setAttribute('aria-current', 'true');
        else link.removeAttribute('aria-current');
      }
    }
  }

  buildSectionNavigation();

  function update({ path, section, anchor }) {
    activePath = path || activePath;
    const isDedicatedCreds = activePath === '/getCredentials';
    document.body.classList.toggle('is-credentials-page', isDedicatedCreds);

    if (isDedicatedCreds) {
      closeDrawer({ restoreFocus: false });
      if (observer) {
        observer.disconnect();
        observer = null;
      }
      brandLink.removeAttribute('href');
      brandLink.setAttribute('aria-disabled', 'true');
      brandLink.setAttribute('aria-label', appName);
      brandLink.tabIndex = -1;
      document.body.dataset.section = 'credentials';
      return;
    }

    const nextSection = section && enabledSections.includes(section) ? section : activeSection;
    if (nextSection !== activeSection) {
      activeSection = nextSection;
      buildSectionNavigation();
    } else {
      syncActiveAttributes();
    }
    brandLink.setAttribute('href', `#/${activeSection}`);
    brandLink.removeAttribute('aria-disabled');
    brandLink.setAttribute('aria-label', `${appName}, home`);
    brandLink.removeAttribute('tabindex');
    if (anchor) highlightSectionId(anchor);
    document.body.dataset.section = activeSection;
    setTimeout(setupScrollSpy, 280);
  }

  return { header, drawerLayer, bottomNav, update, closeDrawer };
}
