import { h } from '../utils/dom.js';
import { icon } from '../utils/icons.js';
import { t } from '../utils/i18n.js';
import { trackEvent } from '../utils/analytics.js';

function createThumbnailImg(src, alt, fallbackTitle) {
  const imgSrc = src || 'assets/shared/placeholder-thumb.svg';
  const img = h('img', {
    src: imgSrc,
    alt: alt || `${fallbackTitle} preview`,
    loading: 'lazy',
    decoding: 'async',
    width: 640,
    height: 360,
  });

  img.addEventListener('error', () => {
    img.replaceWith(
      h('div', {
        class: 'thumb-fallback',
        role: 'img',
        'aria-label': alt || `${fallbackTitle} preview`,
      }, h('span', null, fallbackTitle)),
    );
  }, { once: true });

  return img;
}

/**
 * Portal ContentCard: entire card is a single clickable link opening in a new tab
 * (`rel="noopener noreferrer"`). Supports arbitrary tenant-configured portals and links.
 */
export function ContentCard(card = {}, { section = '' } = {}) {
  const title = card.title || 'Portal';
  const description = card.description || '';
  const href = card.link || card.href || '#';
  const buttonLabel = card.buttonLabel || card.cta || 'Open Portal';
  const badge = card.badge || '';
  const badgeVariant = card.badgeVariant || 'red';
  const tags = Array.isArray(card.tags) ? card.tags : [];

  const img = createThumbnailImg(card.thumbnail, card.thumbnailAlt, title);
  const thumb = h('div', { class: 'content-card-thumb' },
    img,
    badge ? h('span', { class: `tile-badge tile-badge-${badgeVariant}` }, badge) : null);

  return h('a', {
    class: 'content-card',
    href,
    target: '_blank',
    rel: 'noopener noreferrer',
    onClick: () => trackEvent('portal_card_click', { section, label: title }),
  },
  thumb,
  h('div', { class: 'content-card-body' },
    h('h3', { class: 'content-card-title' }, title),
    description ? h('p', { class: 'content-card-desc' }, description) : null,
    tags.length
      ? h('div', { class: 'featured-tags', style: { marginBottom: '0.25rem' } },
          ...tags.map((tag) => h('span', { class: 'featured-tag-chip' }, tag)))
      : null,
    h('span', { class: 'btn btn-primary btn-pill content-card-cta', 'aria-hidden': 'true' },
      buttonLabel,
      icon('external', { size: 16 })),
    h('span', { class: 'visually-hidden' }, ` (${buttonLabel}, ${t('card.opensNewTab', 'opens in a new tab')})`)));
}

/**
 * Wide horizontal highlight ContentCard — used automatically when a portal list
 * has a single featured portal, matching the reference's two-column showcase layout.
 */
export function FeaturedContentCard(card = {}, { section = '' } = {}) {
  const title = card.title || 'Portal';
  const description = card.description || '';
  const href = card.link || card.href || '#';
  const buttonLabel = card.buttonLabel || card.cta || 'Open Portal';
  const badge = card.badge || '';
  const tags = Array.isArray(card.tags) ? card.tags : [];

  const img = createThumbnailImg(card.thumbnail, card.thumbnailAlt, title);
  const thumb = h('div', { class: 'featured-thumb' }, img);

  return h('a', {
    class: 'content-card-featured',
    href,
    target: '_blank',
    rel: 'noopener noreferrer',
    onClick: () => trackEvent('portal_card_click', { section, label: title }),
  },
  thumb,
  h('div', { class: 'featured-body' },
    badge ? h('span', { class: 'hero-badge featured-badge' }, badge) : null,
    h('h3', { class: 'featured-title' }, title),
    description ? h('p', { class: 'featured-desc' }, description) : null,
    tags.length
      ? h('div', { class: 'featured-tags' },
          ...tags.map((tag) => h('span', { class: 'featured-tag-chip' }, tag)))
      : null,
    h('div', { class: 'featured-cta' },
      h('span', { class: 'btn btn-primary btn-pill', 'aria-hidden': 'true' },
        buttonLabel,
        icon('external', { size: 16 })),
      h('span', { class: 'visually-hidden' }, ` (${buttonLabel}, ${t('card.opensNewTab', 'opens in a new tab')})`))));
}
