import { h, prefersReducedMotion } from '../utils/dom.js';
import { t } from '../utils/i18n.js';

/**
 * Accessible modal dialog with dimmed blurred backdrop, scale/fade animation,
 * close on × / Esc / backdrop click, Tab focus trap, body scroll lock,
 * background shell inerting, and focus restoration on close.
 * Also exports overlay layer primitives shared with the mobile drawer.
 */

const FOCUSABLE = [
  'a[href]',
  'area[href]',
  'button:not([disabled])',
  'input:not([disabled]):not([type="hidden"])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  'iframe',
  'video[controls]',
  '[tabindex]:not([tabindex="-1"])',
  '[contenteditable="true"]',
].join(',');

let scrollLocks = 0;
const layers = [];
const openModals = new Set();
let seq = 0;

export function lockScroll() {
  if (scrollLocks++ === 0) {
    const sbw = window.innerWidth - document.documentElement.clientWidth;
    document.documentElement.style.setProperty('--scrollbar-comp', `${Math.max(0, sbw)}px`);
    document.documentElement.classList.add('is-scroll-locked');
  }
}

export function unlockScroll() {
  scrollLocks = Math.max(0, scrollLocks - 1);
  if (scrollLocks === 0) {
    document.documentElement.classList.remove('is-scroll-locked');
    document.documentElement.style.removeProperty('--scrollbar-comp');
  }
}

export function getFocusable(root) {
  return [...root.querySelectorAll(FOCUSABLE)].filter(
    (el) => !el.closest('[inert]') && el.getClientRects().length > 0 && getComputedStyle(el).visibility !== 'hidden',
  );
}

export function trapTab(event, root) {
  if (event.key !== 'Tab') return;
  const items = getFocusable(root);
  if (!items.length) {
    event.preventDefault();
    root.focus();
    return;
  }
  const first = items[0];
  const last = items[items.length - 1];
  const active = document.activeElement;
  if (event.shiftKey && (active === first || active === root || !root.contains(active))) {
    event.preventDefault();
    last.focus();
  } else if (!event.shiftKey && (active === last || !root.contains(active))) {
    event.preventDefault();
    first.focus();
  }
}

function syncInert() {
  const shell = document.getElementById('app-shell');
  if (shell) shell.inert = layers.length > 0;
  layers.forEach((layer, i) => {
    layer.inert = i !== layers.length - 1;
  });
}

export function pushLayer(el) {
  layers.push(el);
  syncInert();
}

export function popLayer(el) {
  const idx = layers.indexOf(el);
  if (idx > -1) layers.splice(idx, 1);
  syncInert();
}

export const isTopLayer = (el) => layers[layers.length - 1] === el;

export function openModal({
  title,
  badge,
  content,
  size = 'md',
  className = '',
  initialFocus,
  onClose,
  ariaLabel,
} = {}) {
  const previouslyFocused = document.activeElement;
  const id = `modal-${++seq}`;
  const titleId = `${id}-title`;

  const closeBtn = h('button', {
    type: 'button',
    class: 'modal-close-btn',
    'aria-label': t('modal.close', 'Close'),
  }, h('span', { 'aria-hidden': 'true' }, '×'));

  const header = title
    ? h('div', { class: 'modal-header' },
        badge ? h('span', { class: 'modal-badge' }, badge) : null,
        h('h2', { id: titleId, class: 'modal-title' }, title))
    : null;

  const body = h('div', { class: 'modal-body' });

  const dialog = h('div', {
    class: `modal-content modal-${size} ${className}`.trim(),
    role: 'dialog',
    'aria-modal': 'true',
    'aria-labelledby': title ? titleId : null,
    'aria-label': title ? null : (ariaLabel || 'Dialog'),
    tabindex: '-1',
  }, closeBtn, header, body);

  const overlay = h('div', { class: 'modal-overlay' }, dialog);

  let closed = false;
  const api = { close, dialog, body, overlay };
  const node = typeof content === 'function' ? content(api) : content;
  if (node) body.append(node);

  const overlayRoot = document.getElementById('overlay-root') || document.body;
  overlayRoot.append(overlay);
  lockScroll();
  pushLayer(overlay);
  openModals.add(api);

  // Backdrop click only when mousedown also originated on the backdrop
  let downOnBackdrop = false;
  overlay.addEventListener('mousedown', (e) => {
    downOnBackdrop = e.target === overlay;
  });
  overlay.addEventListener('click', (e) => {
    if (downOnBackdrop && e.target === overlay) close('backdrop');
    downOnBackdrop = false;
  });
  closeBtn.addEventListener('click', () => close('button'));

  function onKeydown(e) {
    if (!isTopLayer(overlay)) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      close('escape');
      return;
    }
    trapTab(e, dialog);
  }
  document.addEventListener('keydown', onKeydown);

  requestAnimationFrame(() => {
    const target = typeof initialFocus === 'string' ? dialog.querySelector(initialFocus) : initialFocus;
    (target || dialog).focus({ preventScroll: true });
  });

  function close(reason = 'programmatic') {
    if (closed) return;
    closed = true;
    document.removeEventListener('keydown', onKeydown);
    openModals.delete(api);
    popLayer(overlay);
    unlockScroll();

    const remove = () => overlay.remove();
    if (prefersReducedMotion()) {
      remove();
    } else {
      overlay.classList.add('is-closing');
      overlay.addEventListener('animationend', (e) => {
        if (e.target === overlay) remove();
      });
      setTimeout(remove, 280);
    }

    if (previouslyFocused && previouslyFocused.isConnected && typeof previouslyFocused.focus === 'function') {
      previouslyFocused.focus({ preventScroll: true });
    }
    onClose?.(reason);
  }

  return api;
}

export function closeAllModals() {
  [...openModals].forEach((m) => m.close('route'));
}
