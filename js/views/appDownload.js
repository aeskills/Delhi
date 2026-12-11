import { h } from '../utils/dom.js';
import { AppDownload } from '../components/AppDownload.js';

export default function renderAppDownload({ config, section = 'student', standalone = true }) {
  const audienceCfg = config.appDownload?.[section] || config.appDownload?.student || {};
  const fallbackVideoUrl = section === 'educator'
    ? (config.videos?.educatorApp || config.videos?.educatorLogin || '')
    : (config.videos?.studentApp || config.videos?.studentLogin || '');

  return h('section', {
    class: `app-download-view ${standalone ? '' : 'stream-section'}`.trim(),
    id: 'download-app',
  },
  h('div', { class: 'app-download-card' },
    AppDownload(audienceCfg, { section, fallbackVideoUrl, headingTag: standalone ? 'h1' : 'h2' })));
}
