import { h } from '../utils/dom.js';
import { getEnabledNavItems } from '../config-loader.js';
import { HeroBanner } from '../components/HeroBanner.js';
import renderEducatorLogin from './educatorLogin.js';
import renderEducatorCpd from './educatorCpd.js';
import renderAppDownload from './appDownload.js';

/**
 * Continuous scrollable Educator portal stream:
 * Hero Banner -> Teacher Login -> Teacher Training / CPD -> Download the App.
 * Only sections enabled in tenant config are rendered.
 */
export default function renderEducatorHome({ config }) {
  const copy = config.educator?.home || {};
  const enabledItems = getEnabledNavItems(config, 'educator');
  const itemByKey = new Map(enabledItems.map((it) => [it.key, it]));
  const cleanups = [];

  let actions = [];
  if (Array.isArray(copy.bannerActions) && copy.bannerActions.length) {
    actions = copy.bannerActions.map((act, idx) => ({
      label: act.label,
      href: act.href || undefined,
      route: act.route || undefined,
      targetId: act.targetId || undefined,
      icon: act.icon || (idx === 0 ? 'external' : 'log-in'),
      primary: act.primary !== undefined ? act.primary : idx === 0,
    }));
  } else {
    if (itemByKey.has('login')) {
      actions.push({
        label: copy.primaryCtaLabel || itemByKey.get('login').label,
        route: itemByKey.get('login').route,
        targetId: 'teacher-login',
        icon: 'users',
        primary: true,
      });
    }
    if (itemByKey.has('cpd')) {
      actions.push({
        label: copy.secondaryCtaLabel || itemByKey.get('cpd').label,
        route: itemByKey.get('cpd').route,
        targetId: 'teacher-cpd',
        icon: 'presentation',
        primary: actions.length === 0,
      });
    } else if (itemByKey.has('app')) {
      actions.push({
        label: copy.secondaryCtaLabel || itemByKey.get('app').label,
        route: itemByKey.get('app').route,
        targetId: 'download-app',
        icon: 'smartphone',
        primary: actions.length === 0,
      });
    }
  }

  const bottomLink = copy.showBottomLink === false
    ? null
    : config.brand?.adobeExpressUrl
      ? {
          label: copy.bottomLoginLabel || 'Sign in to Adobe Express →',
          href: config.brand.adobeExpressUrl,
        }
      : null;

  const sections = [
    HeroBanner({
      config,
      section: 'educator',
      badge: copy.badge,
      title: copy.title || config.brand.appName,
      subtitle: copy.subtitle,
      actions,
      bottomLink,
    }),
  ];

  const mountView = (result) => {
    if (!result) return;
    if (result instanceof Node) {
      sections.push(result);
    } else if (result.el) {
      sections.push(result.el);
      if (typeof result.destroy === 'function') cleanups.push(result.destroy);
    }
  };

  if (itemByKey.has('login')) {
    mountView(renderEducatorLogin({ config, standalone: false }));
  }
  if (itemByKey.has('cpd')) {
    sections.push(h('div', { class: 'stream-divider', 'aria-hidden': 'true' }));
    mountView(renderEducatorCpd({ config, standalone: false }));
  }
  if (itemByKey.has('app')) {
    sections.push(h('div', { class: 'stream-divider', 'aria-hidden': 'true' }));
    mountView(renderAppDownload({ config, section: 'educator', standalone: false }));
  }

  const root = h('div', { class: 'page-stream educator-page-stream' }, ...sections);
  return {
    el: root,
    destroy() {
      cleanups.forEach((fn) => fn());
    },
  };
}
