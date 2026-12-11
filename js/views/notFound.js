import { h } from '../utils/dom.js';
import { icon } from '../utils/icons.js';
import { getFirstEnabledRoute } from '../config-loader.js';

export default function renderNotFound({ config }) {
  const copy = config.notFound || {};
  const homeRoute = getFirstEnabledRoute(config);

  return h('section', { class: 'not-found-view', 'aria-labelledby': 'not-found-title' },
    h('span', { class: 'not-found-emoji', 'aria-hidden': 'true' }, copy.emoji || '🧭'),
    h('h1', { id: 'not-found-title', class: 'not-found-title' }, copy.title || 'Page not found'),
    h('p', { class: 'not-found-desc' },
      copy.text || 'We could not find that page. It may have moved, or the link may be incomplete.'),
    h('a', {
      class: 'btn btn-primary btn-pill btn-lg',
      href: `#${homeRoute}`,
    }, icon('home', { size: 18 }), copy.buttonLabel || 'Go home'));
}
