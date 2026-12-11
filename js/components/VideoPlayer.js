import { h } from '../utils/dom.js';
import { icon } from '../utils/icons.js';
import { trackEvent } from '../utils/analytics.js';
import { t } from '../utils/i18n.js';
import { openModal } from './Modal.js';

/**
 * Parse a video URL into an embeddable descriptor.
 * Supports YouTube (watch / youtu.be / shorts / embed / live), Google Drive
 * (file/d/<id>/view), Vimeo, direct video files (.mp4/.webm/.ogg), and https iframes.
 * @returns {{ type: 'youtube'|'drive'|'vimeo'|'file'|'iframe', src: string } | null}
 */
export function parseVideoUrl(raw) {
  const url = String(raw || '').trim();
  if (!url) return null;

  const yt = url.match(/(?:youtube(?:-nocookie)?\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/|live\/|v\/)|youtu\.be\/)([\w-]{11})/i);
  if (yt) {
    const start = url.match(/[?&#](?:t|start)=(\d+)/);
    return {
      type: 'youtube',
      src: `https://www.youtube-nocookie.com/embed/${yt[1]}?rel=0&modestbranding=1${start ? `&start=${start[1]}` : ''}`,
    };
  }

  const drive = url.match(/drive\.google\.com\/(?:file\/d\/|open\?id=|uc\?(?:.*&)?id=)([\w-]{10,})/i);
  if (drive) {
    return { type: 'drive', src: `https://drive.google.com/file/d/${drive[1]}/preview` };
  }

  const vimeo = url.match(/vimeo\.com\/(?:video\/)?(\d+)/i);
  if (vimeo) {
    return { type: 'vimeo', src: `https://player.vimeo.com/video/${vimeo[1]}` };
  }

  if (/\.(mp4|webm|ogg|ogv|mov|m4v)(\?|#|$)/i.test(url)) {
    return { type: 'file', src: url };
  }

  if (/^https:\/\//i.test(url)) {
    return { type: 'iframe', src: url };
  }

  return null;
}

function comingSoonPlaceholder(text, sub) {
  return h('div', { class: 'video-slot', role: 'img', 'aria-label': text },
    h('span', { class: 'video-slot-play', 'aria-hidden': 'true' }, icon('play', { size: 26 })),
    h('p', { class: 'video-slot-title' }, text),
    sub ? h('p', { class: 'video-slot-sub' }, sub) : null);
}

/**
 * Responsive 16:9 video player with lazy-loading and automatic "coming soon"
 * placeholder when the configured URL is empty.
 */
export function VideoPlayer({
  url = '',
  title = 'Tutorial video',
  framed = true,
  label = 'Step-by-Step Tutorial',
  badge = 'Must Watch',
  placeholderText = 'Tutorial video coming soon',
  placeholderSub = 'The step-by-step video guide will appear here shortly.',
  autoplay = false,
  poster = '',
} = {}) {
  const info = parseVideoUrl(url);
  let media;

  const buildIframe = (auto) => {
    let src = info.src;
    if (auto && info.type !== 'drive') {
      src += `${src.includes('?') ? '&' : '?'}autoplay=1`;
    }
    return h('iframe', {
      src,
      title,
      loading: 'lazy',
      allow: 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share',
      allowfullscreen: true,
      referrerpolicy: 'strict-origin-when-cross-origin',
    });
  };

  if (!info) {
    media = comingSoonPlaceholder(placeholderText, placeholderSub);
  } else if (info.type === 'file') {
    media = h('div', { class: 'video-frame' },
      h('video', {
        src: info.src,
        controls: true,
        preload: 'none',
        playsinline: true,
        autoplay: autoplay || null,
        poster: poster || null,
        title,
      }));
  } else if (poster && !autoplay) {
    const frame = h('div', { class: 'video-frame' });
    const btn = h('button', {
      type: 'button',
      class: 'video-poster',
      'aria-label': `Play video: ${title}`,
    },
    h('img', { src: poster, alt: '', class: 'video-poster-img', loading: 'lazy', decoding: 'async' }),
    h('span', { class: 'video-poster-play', 'aria-hidden': 'true' }, icon('play', { size: 30 })));

    btn.addEventListener('click', () => {
      trackEvent('video_play', { video_title: title, player_mode: 'inline' });
      frame.replaceChildren(buildIframe(true));
    }, { once: true });

    frame.append(btn);
    media = frame;
  } else {
    media = h('div', { class: 'video-frame' }, buildIframe(autoplay));
  }

  if (!framed) return h('div', { class: 'video-player' }, media);

  return h('div', { class: `video-card ${info ? '' : 'is-empty'}`.trim() },
    h('div', { class: 'video-card-header' },
      h('span', { class: 'video-card-label' },
        h('span', { class: 'live-dot', 'aria-hidden': 'true' }),
        h('strong', null, label)),
      badge ? h('span', { class: 'must-watch-badge' }, info ? badge : 'Coming soon') : null),
    media);
}

/** Open any configured video (or the coming-soon slot) inside a responsive modal. */
export function openVideoModal({
  url = '',
  title = 'Tutorial video',
  modalTitle = 'Login Tutorial',
  placeholderText = 'Tutorial video coming soon',
  placeholderSub = 'The step-by-step video guide will appear here shortly.',
} = {}) {
  trackEvent('video_play', { video_title: title || modalTitle, player_mode: 'modal' });
  return openModal({
    title: modalTitle,
    badge: t('modal.videoBadge', '🎬 Video guide'),
    size: 'lg',
    className: 'modal-video',
    content: VideoPlayer({
      url,
      title,
      framed: false,
      autoplay: true,
      placeholderText,
      placeholderSub,
    }),
  });
}
