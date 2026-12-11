import { h } from './dom.js';

/**
 * Split text on " X " and highlight the separator with `.brand-x`.
 */
export function withX(text) {
  return String(text ?? '')
    .split(/(\sX\s)/)
    .flatMap((part) => (part === ' X ' ? [' ', h('span', { class: 'brand-x' }, 'X'), ' '] : part ? [part] : []));
}

/**
 * Render brand title split across two spans so narrow mobile screens wrap cleanly
 * (e.g. "Your Region X Adobe Express" / "for Education") without ellipsis clipping.
 */
export function brandName(name) {
  const str = String(name ?? '');
  const idx = str.search(/\sfor\s/i);
  const line1 = idx > -1 ? str.slice(0, idx) : str;
  const line2 = idx > -1 ? str.slice(idx + 1) : '';
  return h('span', { class: 'brand-name' },
    h('span', { class: 'brand-line1' }, ...withX(line1)),
    line2 ? ' ' : null,
    line2 ? h('span', { class: 'brand-line2' }, ...withX(line2)) : null,
  );
}

function initialsFrom(name) {
  const words = String(name || 'AE').trim().split(/\s+/).filter((w) => w.toLowerCase() !== 'x');
  return words.slice(0, 2).map((w) => w[0]?.toUpperCase() || '').join('') || 'AE';
}

/**
 * Brand logo slot with graceful monogram fallback if the tenant logo image is missing.
 */
export function brandLogo(brand, cls = 'brand-logo', size = 38) {
  const wrap = h('span', { class: cls });
  if (!brand?.logo) {
    wrap.classList.add('is-fallback');
    wrap.append(h('span', { 'aria-hidden': 'true' }, initialsFrom(brand?.shortName || brand?.appName)));
    return wrap;
  }

  const img = h('img', {
    src: brand.logo,
    alt: brand.logoLabel || `${brand.appName || 'Portal'} logo`,
    width: size,
    height: size,
    decoding: 'async',
  });
  wrap.append(img);

  img.addEventListener('error', () => {
    wrap.classList.add('is-fallback');
    img.remove();
    wrap.append(h('span', { 'aria-hidden': 'true' }, initialsFrom(brand.shortName || brand.appName)));
  }, { once: true });

  return wrap;
}
