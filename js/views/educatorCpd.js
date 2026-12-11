import { h } from '../utils/dom.js';
import { icon } from '../utils/icons.js';
import { VideoPlayer } from '../components/VideoPlayer.js';
import { ContentCard, FeaturedContentCard } from '../components/ContentCard.js';

export default function renderEducatorCpd({ config, standalone = true }) {
  const copy = config.educator?.cpd || {};
  const videoUrl = config.videos?.educatorCpd || '';
  const cards = Array.isArray(config.portals?.educatorCpd) ? config.portals.educatorCpd : [];

  const header = standalone
    ? h('section', { class: 'page-header' },
        copy.badge ? h('span', { class: 'hero-badge' }, copy.badge) : null,
        h('h1', { class: 'page-title' }, copy.title || 'Teacher Training / CPD'),
        copy.description ? h('p', { class: 'page-lead' }, copy.description) : null)
    : h('div', { class: 'stream-section-header' },
        copy.badge ? h('span', { class: 'hero-badge' }, copy.badge) : null,
        h('h2', { class: 'stream-section-title' }, copy.title || 'Teacher Training / CPD'),
        copy.description ? h('p', { class: 'stream-section-lead' }, copy.description) : null);

  let portalsBody;
  if (!cards.length) {
    portalsBody = h('div', { class: 'flow-empty' },
      icon('presentation', { size: 30 }),
      h('p', null, copy.emptyMessage || 'CPD training portals will appear here soon.'));
  } else if (cards.length === 1) {
    portalsBody = FeaturedContentCard(cards[0], { section: 'educator' });
  } else {
    const gridClass = cards.length === 2 || cards.length === 4 ? 'cards-grid-2' : 'cards-grid-3';
    portalsBody = h('div', { class: gridClass },
      ...cards.map((card) => ContentCard(card, { section: 'educator' })));
  }

  const portalsSection = h('section', { class: 'section-block', 'aria-labelledby': 'cpd-portals-heading' },
    standalone
      ? h('div', { class: 'section-heading-row' },
          h('h2', { id: 'cpd-portals-heading', class: 'section-title' }, copy.portalsHeading || 'CPD Courses & Portals'),
          copy.portalsSub ? h('p', { class: 'section-desc' }, copy.portalsSub) : null)
      : null,
    portalsBody);

  const showVideo = Boolean(videoUrl) || copy.showVideoPlaceholder !== false;
  const videoSection = showVideo
    ? h('section', { class: 'section-card', 'aria-labelledby': 'cpd-video-heading' },
        h('div', { style: { maxWidth: '820px', margin: '0 auto' } },
          h('div', { class: 'section-heading-row', style: { textAlign: 'left', marginBottom: '1rem' } },
            h('h3', { id: 'cpd-video-heading', class: 'section-title' }, copy.videoHeading || 'Teacher tutorial'),
            copy.videoSub ? h('p', { class: 'section-desc', style: { marginBottom: 0 } }, copy.videoSub) : null),
          VideoPlayer({
            url: videoUrl,
            title: copy.videoTitle || 'Teacher CPD tutorial video',
            label: copy.videoLabel || 'Teacher CPD Overview',
            badge: copy.videoBadge || 'Recommended',
            poster: copy.videoPoster || '',
            placeholderText: copy.videoPlaceholderTitle || 'Tutorial video coming soon',
            placeholderSub: copy.videoPlaceholderSub || 'The educator training overview video will appear here shortly.',
            framed: true,
          })))
    : null;

  return h('section', {
    class: `educator-cpd-view ${standalone ? '' : 'stream-section'}`.trim(),
    id: 'teacher-cpd',
  }, header, portalsSection, videoSection);
}
