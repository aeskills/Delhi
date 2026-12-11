import { h } from '../utils/dom.js';

const LINE_WIDTHS = ['100%', '86%', '72%', '92%', '64%'];

/**
 * Pulsing skeleton placeholder for async loading states.
 * @param {{ variant?: 'line'|'row'|'chip'|'card'|'block', count?: number, label?: string, className?: string }} o
 */
export function Skeleton({ variant = 'line', count = 1, label = 'Loading…', className = '' } = {}) {
  const group = h('div', {
    class: `skeleton-group skeleton-group-${variant} ${className}`.trim(),
    role: 'status',
  }, h('span', { class: 'visually-hidden' }, label));

  for (let i = 0; i < count; i++) {
    group.append(h('div', {
      class: `skeleton skeleton-${variant}`,
      'aria-hidden': 'true',
      style: variant === 'line' ? { width: LINE_WIDTHS[i % LINE_WIDTHS.length] } : null,
    }));
  }
  return group;
}
