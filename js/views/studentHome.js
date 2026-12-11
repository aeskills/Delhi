import { h } from '../utils/dom.js';
import { getEnabledNavItems } from '../config-loader.js';
import { HeroBanner } from '../components/HeroBanner.js';
import renderStudentLogin from './studentLogin.js';
import renderStudentActivities from './studentActivities.js';
import renderAppDownload from './appDownload.js';

/**
 * Continuous scrollable Student portal stream:
 * Hero Banner -> How to Login -> Student Activities -> Download the App.
 * Only sections enabled in tenant config are rendered.
 */
export default function renderStudentHome({ config }) {
  const copy = config.student?.home || {};
  const enabledItems = getEnabledNavItems(config, 'student');
  const itemByKey = new Map(enabledItems.map((it) => [it.key, it]));
  const cleanups = [];

  const actions = [];
  const showLoginCta = config.credentials?.enabled !== false && copy.hideLoginCta !== true;
  if (showLoginCta && itemByKey.has('login')) {
    actions.push({
      label: copy.primaryCtaLabel || itemByKey.get('login').label,
      route: itemByKey.get('login').route,
      targetId: 'how-to-login',
      icon: 'key',
      primary: true,
    });
  }
  if (itemByKey.has('activities')) {
    actions.push({
      label: copy.secondaryCtaLabel || itemByKey.get('activities').label,
      route: itemByKey.get('activities').route,
      targetId: 'student-activities',
      icon: 'award',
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

  const bottomLink = config.brand?.adobeExpressUrl
    ? {
        label: copy.bottomLoginLabel || 'Login to Adobe Express →',
        href: config.brand.adobeExpressUrl,
      }
    : null;

  const sections = [
    HeroBanner({
      config,
      section: 'student',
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
    mountView(renderStudentLogin({ config, standalone: false }));
  }
  if (itemByKey.has('activities')) {
    sections.push(h('div', { class: 'stream-divider', 'aria-hidden': 'true' }));
    mountView(renderStudentActivities({ config, standalone: false }));
  }
  if (itemByKey.has('app')) {
    sections.push(h('div', { class: 'stream-divider', 'aria-hidden': 'true' }));
    mountView(renderAppDownload({ config, section: 'student', standalone: false }));
  }

  const root = h('div', { class: 'page-stream student-page-stream' }, ...sections);
  return {
    el: root,
    destroy() {
      cleanups.forEach((fn) => fn());
    },
  };
}
