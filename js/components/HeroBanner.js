import { h } from '../utils/dom.js';
import { icon } from '../utils/icons.js';
import { withX } from '../utils/brand.js';
import { trackEvent } from '../utils/analytics.js';

/**
 * Reusable Hero Banner component.
 * - When `brand.heroVisual` is configured (e.g. regional map image, pins, coordinates),
 *   renders the two-column high-impact banner matching the reference layout
 *   (ambient aurora mesh, sparkles, animated top gradient bar, floating map + beacons).
 * - Otherwise renders the clean centered hero banner.
 */
export function HeroBanner({
  config,
  section = 'student',
  badge = '',
  title = '',
  subtitle = '',
  actions = [],
  bottomLink = null,
} = {}) {
  const heroVisual = config.brand?.heroVisual || null;
  const appName = config.brand?.appName || 'Adobe Express for Education';

  const renderAction = (act) => {
    const cls = `btn btn-pill hero-action-btn ${act.primary ? 'btn-primary' : 'btn-secondary'}`;
    if (act.href) {
      return h('a', {
        class: cls,
        href: act.href,
        target: '_blank',
        rel: 'noopener noreferrer',
        onClick: () => trackEvent('hero_cta_click', { section, label: act.label, link_type: 'external' }),
      },
      icon(act.icon || 'external', { size: 17 }),
      h('span', null, act.label));
    }
    return h('a', {
      class: cls,
      href: `#${act.route}`,
      onClick: (e) => {
        trackEvent('hero_cta_click', { section, label: act.label, link_type: 'internal' });
        if (act.targetId) {
          const el = document.getElementById(act.targetId);
          if (el) {
            e.preventDefault();
            el.scrollIntoView({ behavior: 'smooth', block: 'start' });
          }
        }
      },
    },
    icon(act.icon || 'arrow-right', { size: 17 }),
    h('span', null, act.label));
  };

  if (!heroVisual || !heroVisual.mapImage) {
    return h('section', { class: 'home-hero-banner', 'aria-label': title || appName },
      badge ? h('span', { class: 'hero-badge' }, badge) : null,
      h('h1', { class: 'hero-title' }, ...withX(title || appName)),
      subtitle ? h('p', { class: 'hero-subtitle' }, subtitle) : null,
      actions.length ? h('div', { class: 'hero-ctas' }, ...actions.map(renderAction)) : null);
  }

  const ambientAurora = h('div', { class: 'hero-aurora-bg', 'aria-hidden': 'true' },
    h('div', { class: 'aurora-orb aurora-orb-1' }),
    h('div', { class: 'aurora-orb aurora-orb-2' }),
    h('div', { class: 'aurora-orb aurora-orb-3' }));

  const sparkles = h('div', { class: 'hero-sparkles-container', 'aria-hidden': 'true' },
    h('span', { class: 'hero-sparkle sparkle-1' }, '✦'),
    h('span', { class: 'hero-sparkle sparkle-2' }, '✧'),
    h('span', { class: 'hero-sparkle sparkle-3' }, '✦'),
    h('span', { class: 'hero-sparkle sparkle-4' }, '★'));

  const textCol = h('div', { class: 'hero-text-col' },
    badge ? h('div', { class: 'hero-badge-row' }, h('span', { class: 'hero-badge' }, badge)) : null,
    h('h1', { class: 'hero-split-title' }, ...withX(title || appName)),
    subtitle ? h('p', { class: 'hero-tagline' }, subtitle) : null,
    actions.length
      ? h('div', {
          class: 'hero-actions',
          role: 'group',
          'aria-label': section === 'educator' ? 'Educator quick links' : 'Student quick links',
        }, ...actions.map(renderAction))
      : null,
    bottomLink?.href
      ? h('div', { class: 'hero-bottom-link-row' },
          h('a', {
            class: 'hero-bottom-login-link',
            href: bottomLink.href,
            target: '_blank',
            rel: 'noopener noreferrer',
            onClick: () => trackEvent('adobe_login_click', { section, location: 'hero_bottom_link' }),
          }, bottomLink.label || 'Login to Adobe Express →'))
      : null);

  const pins = Array.isArray(heroVisual.pins) ? heroVisual.pins : [];
  const mapCol = h('div', { class: 'hero-map-col', 'aria-hidden': 'true' },
    h('div', { class: 'hero-map-glow' }),
    h('div', { class: 'hero-map-frame' },
      h('div', { class: 'beacon-pulse beacon-1' }),
      h('div', { class: 'beacon-pulse beacon-2' }),
      h('div', { class: 'beacon-pulse beacon-3' }),
      h('img', {
        src: heroVisual.mapImage,
        alt: heroVisual.mapAlt || '',
        class: 'hero-map-img',
        width: 760,
        height: 820,
        loading: 'eager',
        decoding: 'async',
      }),
      ...pins.slice(0, 2).map((pin, idx) =>
        h('span', { class: `hero-map-label ${idx === 0 ? 'hero-map-label-north' : 'hero-map-label-south'}` },
          icon('map-pin', { size: 13 }),
          h('span', { class: 'map-label-stack' },
            h('strong', null, pin.title),
            pin.coords ? h('small', null, pin.coords) : null)))),
    heroVisual.coordsLabel
      ? h('div', { class: 'hero-map-coords' },
          h('span', { class: 'hero-coords-dot', 'aria-hidden': 'true' }),
          h('span', { class: 'hero-coords-state' }, heroVisual.coordsLabel),
          heroVisual.coordsValue ? h('span', { class: 'hero-coords-sep', 'aria-hidden': 'true' }, '•') : null,
          heroVisual.coordsValue ? h('span', { class: 'hero-coords-val' }, heroVisual.coordsValue) : null)
      : null);

  return h('section', {
    class: 'hero-split-banner',
    id: `${section}-hero`,
    'aria-label': `Welcome to ${title || appName}`,
  },
  ambientAurora,
  sparkles,
  h('div', { class: 'hero-split-container' }, textCol, mapCol));
}
