import { h } from '../utils/dom.js';
import { icon } from '../utils/icons.js';
import { t } from '../utils/i18n.js';
import { trackEvent } from '../utils/analytics.js';
import { openModal } from './Modal.js';
import { openVideoModal } from './VideoPlayer.js';

function storeButton({ prefix, label, url }, variant, iconName, section) {
  const disabled = !url;
  const storeName = variant === 'play' ? 'google_play' : 'app_store';
  return h('a', {
    class: `store-btn store-btn-${variant}`,
    href: disabled ? null : url,
    target: disabled ? null : '_blank',
    rel: disabled ? null : 'noopener noreferrer',
    'aria-disabled': disabled ? 'true' : null,
    'aria-label': `${prefix} ${label}${disabled ? ' (link coming soon)' : ` (${t('card.opensNewTab', 'opens in a new tab')})`}`,
    onClick: disabled ? null : () => trackEvent('app_download_click', { store: storeName, section, location: 'section_button' }),
  },
  icon(iconName, { size: 26, cls: 'store-btn-icon' }),
  h('span', { class: 'store-btn-text', 'aria-hidden': 'true' },
    h('small', null, prefix),
    h('strong', null, label)));
}

function crispWhenUpscaled(img) {
  const check = () => {
    if (img.naturalWidth && img.clientWidth > img.naturalWidth) {
      img.classList.add('is-upscaled');
    }
  };
  if (img.complete) requestAnimationFrame(check);
  else img.addEventListener('load', check, { once: true });
}

function qrImage({ src, alt, label }, cls = '') {
  const img = h('img', {
    src: src || 'assets/shared/placeholder-qr.svg',
    alt: alt || label,
    class: cls,
    width: 512,
    height: 512,
    decoding: 'async',
    loading: 'eager',
  });
  img.addEventListener('error', () => {
    img.replaceWith(
      h('div', { class: 'qr-missing', role: 'img', 'aria-label': `${label} (image coming soon)` },
        icon('qr', { size: 40 }),
        h('span', null, 'QR coming soon')),
    );
  }, { once: true });
  crispWhenUpscaled(img);
  return img;
}

function openQrModal(qr, store, storeKey, section) {
  const storeName = storeKey === 'play' ? 'google_play' : 'app_store';
  trackEvent('qr_enlarge', { store: storeName, section });
  const img = qrImage(qr, 'qr-large-img');
  img.loading = 'eager';

  openModal({
    title: qr.label,
    badge: t('modal.scanBadge', '📲 Scan to download'),
    size: 'sm',
    className: 'modal-qr',
    content: h('div', { class: 'qr-large' },
      h('div', { class: 'qr-large-frame' }, img),
      h('p', { class: 'qr-large-caption' }, t('modal.qrCaption', 'Open your phone camera and point it at the code.')),
      store?.url
        ? h('a', {
            class: 'btn btn-secondary btn-pill btn-block',
            href: store.url,
            target: '_blank',
            rel: 'noopener noreferrer',
            onClick: () => trackEvent('app_download_click', { store: storeName, section, location: 'qr_modal' }),
          },
          `${t('modal.openStorePrefix', 'Or open')} ${store.label}`,
          icon('external', { size: 16 }))
        : null),
  });
}

/**
 * Shared "Download the App" component used identically for Student and Educator.
 * All copy, store URLs, QR images and help video URL come strictly from tenant config.
 */
export function AppDownload(cfg, { section = 'student', fallbackVideoUrl = '', headingTag = 'h1' } = {}) {
  const playStore = {
    prefix: cfg.playStorePrefix || 'Get it on',
    label: cfg.playStoreLabel || 'Google Play',
    url: cfg.playStoreUrl || '',
  };
  const appStore = {
    prefix: cfg.appStorePrefix || 'Download on the',
    label: cfg.appStoreLabel || 'App Store',
    url: cfg.appStoreUrl || '',
  };

  const androidQr = {
    src: cfg.qrAndroid || 'assets/shared/placeholder-qr.svg',
    label: cfg.qrAndroidLabel || 'Android QR',
    alt: cfg.qrAndroidAlt || 'QR code: download on Google Play',
  };
  const iosQr = {
    src: cfg.qrIos || 'assets/shared/placeholder-qr.svg',
    label: cfg.qrIosLabel || 'iOS QR',
    alt: cfg.qrIosAlt || 'QR code: download on the App Store',
  };

  const helpVideoUrl = cfg.loginHelpVideo || fallbackVideoUrl || '';

  const buildQrTile = (qr, store, storeKey, iconName) => {
    const tile = h('button', {
      type: 'button',
      class: 'qr-tile',
      'aria-label': `${qr.label}: enlarge`,
    },
    h('span', { class: 'qr-img-wrap' }, qrImage(qr)),
    h('span', { class: 'qr-label' }, icon(iconName, { size: 16 }), qr.label),
    h('span', { class: 'qr-zoom', 'aria-hidden': 'true' }, icon('zoom-in', { size: 16 })));

    tile.addEventListener('click', () => openQrModal(qr, store, storeKey, section));
    return tile;
  };

  const helpCard = cfg.loginHelpText || cfg.loginHelpButton
    ? h('div', { class: 'help-card' },
        h('span', { class: 'help-card-icon', 'aria-hidden': 'true' }, icon('video', { size: 22 })),
        h('div', { class: 'help-card-text' },
          h('h2', { class: 'help-card-title' }, cfg.loginHelpTitle || 'Need login help?'),
          h('p', null, cfg.loginHelpText || 'Watch our step-by-step video guide to sign in easily.')),
        h('button', {
          type: 'button',
          class: 'btn btn-secondary btn-pill',
          onClick: () => openVideoModal({
            url: helpVideoUrl,
            title: cfg.loginHelpModalTitle || 'Login Tutorial',
            modalTitle: cfg.loginHelpModalTitle || 'Login Tutorial',
          }),
        }, icon('play', { size: 15 }), cfg.loginHelpButton || 'Watch Login Tutorial Video'))
    : null;

  return h('div', { class: 'app-download' },
    h('div', { class: 'app-download-main' },
      cfg.badge ? h('span', { class: 'hero-badge' }, '✨ ', cfg.badge) : null,
      h(headingTag, { class: 'page-title app-download-title' }, cfg.heading || 'Download Adobe Express'),
      cfg.paragraph ? h('p', { class: 'page-lead app-download-lead' }, cfg.paragraph) : null,
      h('div', { class: 'store-buttons' },
        storeButton(playStore, 'play', 'google-play', section),
        storeButton(appStore, 'apple', 'apple', section)),
      helpCard),
    h('aside', { class: 'panel qr-card', 'aria-labelledby': 'qr-card-title' },
      h('h2', { id: 'qr-card-title', class: 'qr-card-title' },
        icon('qr', { size: 22 }),
        cfg.qrTitle || 'Scan to Download App'),
      h('p', { class: 'qr-card-text' }, cfg.qrText || 'Point your phone camera at a code to open the store.'),
      h('div', { class: 'qr-grid' },
        buildQrTile(androidQr, playStore, 'play', 'google-play'),
        buildQrTile(iosQr, appStore, 'apple', 'apple')),
      h('p', { class: 'qr-hint' }, icon('zoom-in', { size: 14 }), cfg.qrHint || 'Tap a code to enlarge it')));
}
