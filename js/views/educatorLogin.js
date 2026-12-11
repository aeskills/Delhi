import { h } from '../utils/dom.js';
import { icon } from '../utils/icons.js';
import { trackEvent } from '../utils/analytics.js';
import { VideoPlayer } from '../components/VideoPlayer.js';

export default function renderEducatorLogin({ config, standalone = true }) {
  const copy = config.educator?.login || {};
  const steps = Array.isArray(config.loginSteps?.educator) ? config.loginSteps.educator : [];
  const videoUrl = config.videos?.educatorLogin || '';
  const adobeUrl = config.brand?.adobeExpressUrl || 'https://new.express.adobe.com/';

  const header = standalone
    ? h('section', { class: 'page-header' },
        copy.badge ? h('span', { class: 'hero-badge' }, copy.badge) : null,
        h('h1', { class: 'page-title' }, copy.title || 'Teacher Login'),
        copy.description ? h('p', { class: 'page-lead' }, copy.description) : null)
    : h('div', { class: 'stream-section-header' },
        copy.badge ? h('span', { class: 'hero-badge' }, copy.badge) : null,
        h('h2', { class: 'stream-section-title' }, copy.title || 'Teacher Login'),
        copy.description ? h('p', { class: 'stream-section-lead' }, copy.description) : null);

  const showcase = h('section', { class: 'showcase-card', 'aria-label': copy.videoHeading || 'Teacher sign-up tutorial' },
    VideoPlayer({
      url: videoUrl,
      title: copy.videoTitle || 'Educator sign-up tutorial',
      label: copy.videoLabel || 'Teacher Video Guide',
      badge: copy.videoBadge || 'Must Watch',
      poster: copy.videoPoster || '',
      placeholderText: copy.videoPlaceholderTitle || 'Tutorial video coming soon',
      placeholderSub: copy.videoPlaceholderSub || 'The educator sign-up tutorial will appear here shortly.',
      framed: copy.videoFramed !== false,
    }),
    h('div', { class: 'showcase-copy' },
      copy.lead ? h('h3', { class: 'showcase-lead' }, copy.lead) : null,
      copy.body ? h('p', { class: 'showcase-body' }, copy.body) : null,
      h('div', { class: 'showcase-actions' },
        h('a', {
          href: copy.ctaUrl || adobeUrl,
          target: '_blank',
          rel: 'noopener noreferrer',
          class: 'btn btn-primary btn-pill',
          onClick: () => trackEvent('adobe_login_click', { section: 'educator', location: 'educator_login' }),
        }, copy.ctaLabel || 'Go to Adobe Express Login', icon('external', { size: 16 })),
        copy.secondaryCtaLabel && copy.secondaryCtaUrl
          ? h('a', {
              href: copy.secondaryCtaUrl,
              target: '_blank',
              rel: 'noopener noreferrer',
              class: 'btn btn-secondary btn-pill',
              onClick: () => trackEvent('adobe_login_click', { section: 'educator', location: 'educator_login_secondary' }),
            }, copy.secondaryCtaLabel, icon('external', { size: 15 }))
          : null),
      copy.helpNote ? h('p', { class: 'help-note-text' }, copy.helpNote) : null));

  const stepsCard = steps.length
    ? h('section', { class: 'section-card', 'aria-labelledby': 'educator-login-steps-title' },
        h('div', { class: 'section-heading-row', style: { textAlign: 'left', marginBottom: '0.5rem' } },
          h('h3', { id: 'educator-login-steps-title', class: 'section-title' }, copy.stepsHeading || 'Steps to log in'),
          copy.stepsSub ? h('p', { class: 'section-desc', style: { marginBottom: 0 } }, copy.stepsSub) : null),
        h('ol', { class: 'steps-list' },
          ...steps.map((step, i) =>
            h('li', { class: 'step-item' },
              h('span', { class: 'step-num', 'aria-hidden': 'true' }, String(i + 1)),
              h('div', null,
                h('strong', null, step.title),
                h('p', null, step.text))))))
    : null;

  return h('section', {
    class: `educator-login-view ${standalone ? '' : 'stream-section'}`.trim(),
    id: 'teacher-login',
  }, header, showcase, stepsCard);
}
