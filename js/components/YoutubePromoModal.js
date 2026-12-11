import { h } from '../utils/dom.js';
import { icon } from '../utils/icons.js';
import { trackEvent } from '../utils/analytics.js';
import { lockScroll, unlockScroll, pushLayer, popLayer, trapTab, isTopLayer } from './Modal.js';

/**
 * Config-driven YouTube channel arrival spotlight modal.
 * Fires once per page load / browser reload when enabled in tenant config,
 * with a direct 1-click YouTube Subscribe CTA (?sub_confirmation=1).
 */

let shownThisLoad = false;

function buildSubscribeUrl(rawUrl) {
  const base = String(rawUrl || '').trim();
  if (!base) return '';
  return base.includes('?') ? `${base}&sub_confirmation=1` : `${base}?sub_confirmation=1`;
}

export function showYoutubeArrivalPromo(config, { delayMs = 450 } = {}) {
  const yt = config?.youtubePromo;
  if (!yt || yt.enabled === false || !yt.channelUrl) return;
  if (shownThisLoad) return;
  shownThisLoad = true;

  const subscribeUrl = buildSubscribeUrl(yt.channelUrl);
  const chips = Array.isArray(yt.chips) ? yt.chips : [];

  setTimeout(() => {
    const previouslyFocused = document.activeElement;

    const closeBtn = h('button', {
      type: 'button',
      class: 'yt-promo-close',
      'aria-label': 'Close channel spotlight',
    }, '×');

    const subscribeLink = h('a', {
      class: 'yt-promo-sub-btn',
      href: subscribeUrl,
      target: '_blank',
      rel: 'noopener noreferrer',
    },
    h('span', { class: 'yt-promo-btn-play', 'aria-hidden': 'true' }, icon('play', { size: 13 })),
    h('span', null, yt.ctaLabel || 'Subscribe on YouTube'),
    icon('external', { size: 15 }));

    const skipBtn = h('button', {
      type: 'button',
      class: 'yt-promo-skip-btn',
    }, yt.skipLabel || 'Continue to Portal →');

    const card = h('div', {
      class: 'yt-promo-card',
      role: 'dialog',
      'aria-modal': 'true',
      'aria-labelledby': 'yt-promo-heading',
      tabindex: '-1',
    },
    h('div', { class: 'yt-promo-hero' },
      closeBtn,
      h('span', { class: 'yt-promo-pill' },
        h('span', { class: 'yt-promo-live-dot', 'aria-hidden': 'true' }),
        yt.pillLabel || 'YOUTUBE CHANNEL'),
      h('div', { class: 'yt-promo-brand-row' },
        h('div', { class: 'yt-promo-logo-badge', 'aria-hidden': 'true' }, icon('play', { size: 26 })),
        h('div', { class: 'yt-promo-brand-text' },
          h('strong', { class: 'yt-promo-channel-name' }, yt.channelName || 'Create Joy Happiness'),
          yt.handle ? h('span', { class: 'yt-promo-handle' }, yt.handle) : null))),
    h('div', { class: 'yt-promo-body' },
      h('h2', { id: 'yt-promo-heading', class: 'yt-promo-title' },
        yt.title || 'Explore Adobe Express Independently!'),
      yt.description ? h('p', { class: 'yt-promo-desc' }, yt.description) : null,
      chips.length
        ? h('div', { class: 'yt-promo-chips' },
            ...chips.map((chip) => h('span', { class: 'yt-promo-chip' }, chip)))
        : null,
      h('div', { class: 'yt-promo-actions' }, subscribeLink, skipBtn)));

    const backdrop = h('div', { class: 'yt-promo-overlay' }, card);

    let closed = false;
    function closePromo(subscribed = false) {
      if (closed) return;
      closed = true;
      backdrop.classList.remove('is-open');
      document.removeEventListener('keydown', onKeyDown);
      popLayer(backdrop);
      unlockScroll();
      setTimeout(() => backdrop.remove(), 230);
      if (previouslyFocused && previouslyFocused.isConnected && typeof previouslyFocused.focus === 'function') {
        previouslyFocused.focus({ preventScroll: true });
      }
      window.dispatchEvent(new CustomEvent('edu:yt-promo-closed', { detail: { subscribed } }));
    }

    function onKeyDown(e) {
      if (!isTopLayer(backdrop)) return;
      if (e.key === 'Escape') {
        e.preventDefault();
        closePromo(false);
        return;
      }
      trapTab(e, card);
    }

    closeBtn.addEventListener('click', () => closePromo(false));
    skipBtn.addEventListener('click', () => closePromo(false));
    subscribeLink.addEventListener('click', () => {
      trackEvent('youtube_subscribe_click', { location: 'arrival_modal' });
      setTimeout(() => closePromo(true), 180);
    });
    backdrop.addEventListener('click', (e) => {
      if (e.target === backdrop) closePromo(false);
    });
    document.addEventListener('keydown', onKeyDown);

    const overlayRoot = document.getElementById('overlay-root') || document.body;
    overlayRoot.append(backdrop);
    lockScroll();
    pushLayer(backdrop);

    requestAnimationFrame(() => {
      backdrop.classList.add('is-open');
      subscribeLink.focus({ preventScroll: true });
    });
  }, delayMs);
}
