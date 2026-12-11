import { h } from '../utils/dom.js';
import { icon } from '../utils/icons.js';
import { brandLogo, withX } from '../utils/brand.js';

/**
 * Clean minimal footer bar driven entirely by tenant brand configuration.
 */
export function Footer(config) {
  const brand = config.brand || {};
  const appName = brand.appName || 'Adobe Express for Education';

  if (brand.simpleFooter) {
    return h('footer', { class: 'app-footer minimal-footer is-simple-footer' },
      h('div', { class: 'footer-container' },
        h('div', { class: 'minimal-footer-content' },
          h('span', { class: 'footer-brand-name' }, ...withX(appName)))));
  }

  const year = new Date().getFullYear();

  const supportLinks = [];
  if (brand.supportEmail) {
    supportLinks.push(
      h('a', { href: `mailto:${brand.supportEmail}` },
        icon('mail', { size: 15 }),
        h('span', null, brand.supportEmail)),
    );
  }
  if (brand.supportPhone) {
    supportLinks.push(
      h('a', { href: `tel:${brand.supportPhone.replace(/[^+\d]/g, '')}` },
        icon('phone', { size: 15 }),
        h('span', null, brand.supportPhone)),
    );
  }

  return h('footer', { class: 'app-footer minimal-footer' },
    h('div', { class: 'footer-container' },
      h('div', { class: 'minimal-footer-content' },
        h('div', { class: 'minimal-footer-brand' },
          brandLogo(brand, 'brand-logo footer-logo', 28),
          h('span', { class: 'footer-brand-name' }, ...withX(appName))),
        brand.footerText ? h('p', { class: 'footer-note' }, brand.footerText) : null,
        supportLinks.length ? h('div', { class: 'footer-support' }, ...supportLinks) : null,
        h('p', { class: 'footer-bottom-text' },
          `© ${year} `,
          ...withX(appName),
          brand.legalText ? `. ${brand.legalText}` : '.'))));
}
