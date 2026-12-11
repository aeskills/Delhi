import { h } from '../utils/dom.js';
import { icon } from '../utils/icons.js';

const ICONS = {
  success: 'check',
  error: 'alert-circle',
  warning: 'alert-circle',
  info: 'info',
};

/**
 * Show a brief non-blocking status toast in the bottom live region.
 *   toast('Copied!')
 *   toast('Something went wrong', { type: 'error' })
 */
export function toast(message, { type = 'success', duration = 2200 } = {}) {
  const region = document.getElementById('toast-region');
  if (!region) return () => {};
  while (region.children.length >= 3) {
    region.firstElementChild.remove();
  }

  const el = h('div', { class: `toast toast-${type}` },
    icon(ICONS[type] || 'info', { size: 18, cls: 'toast-icon' }),
    h('span', null, message));
  region.append(el);

  let gone = false;
  const dismiss = () => {
    if (gone) return;
    gone = true;
    el.classList.add('is-leaving');
    setTimeout(() => el.remove(), 220);
  };
  setTimeout(dismiss, duration);
  return dismiss;
}
