import { h, debounce, highlight } from '../utils/dom.js';
import { icon } from '../utils/icons.js';
import { Skeleton } from './Skeleton.js';

let uid = 0;

/**
 * Accessible type-ahead combobox (WAI-ARIA 1.2 combobox + listbox pattern).
 * - Debounced async search with stale-response cancellation
 * - Full keyboard navigation: ArrowDown, ArrowUp, Enter, Escape, Tab
 * - Skeleton loading, empty state, error state, polite result-count announcements
 */
export function SearchableSelect({
  label,
  placeholder = 'Type to search…',
  hint = '',
  fetchOptions,
  onSelect,
  onClear,
  minChars = 0,
  debounceMs = 250,
  maxResults = 50,
  emptyText = 'No results found.',
  minCharsText = '',
  loadingText = 'Searching…',
}) {
  const id = `ss-${++uid}`;
  const listId = `${id}-list`;
  const hintId = hint ? `${id}-hint` : null;

  const input = h('input', {
    id: `${id}-input`,
    class: 'ss-input',
    type: 'text',
    role: 'combobox',
    'aria-autocomplete': 'list',
    'aria-expanded': 'false',
    'aria-controls': listId,
    'aria-describedby': hintId,
    autocomplete: 'off',
    autocapitalize: 'off',
    autocorrect: 'off',
    spellcheck: 'false',
    enterkeyhint: 'search',
    placeholder,
  });

  const clearBtn = h('button', {
    type: 'button',
    class: 'ss-clear',
    'aria-label': `Clear ${label}`,
    hidden: true,
  }, icon('x', { size: 18 }));

  const message = h('div', { class: 'ss-message', hidden: true });
  const list = h('ul', { id: listId, class: 'ss-list', role: 'listbox', 'aria-label': label });
  const footer = h('div', { class: 'ss-footer', hidden: true });
  const popup = h('div', { class: 'ss-popup', hidden: true }, message, list, footer);
  const live = h('div', { class: 'visually-hidden', role: 'status', 'aria-live': 'polite' });

  const root = h('div', { class: 'ss' },
    h('label', { class: 'field-label', for: input.id }, label),
    h('div', { class: 'ss-anchor' },
      h('div', { class: 'ss-control' }, icon('search', { size: 20, cls: 'ss-icon' }), input, clearBtn),
      popup),
    hint ? h('p', { class: 'field-hint', id: hintId }, hint) : null,
    live);

  let options = [];
  let active = -1;
  let reqId = 0;
  let selected = null;
  let isOpen = false;

  function setOpen(open) {
    isOpen = open;
    popup.hidden = !open;
    input.setAttribute('aria-expanded', String(open));
    root.classList.toggle('is-open', open);
    if (!open) setActive(-1);
  }

  function setActive(index) {
    const items = list.children;
    if (active > -1 && items[active]) {
      items[active].classList.remove('is-active');
      items[active].setAttribute('aria-selected', 'false');
    }
    active = index;
    if (index > -1 && items[index]) {
      items[index].classList.add('is-active');
      items[index].setAttribute('aria-selected', 'true');
      input.setAttribute('aria-activedescendant', items[index].id);
      items[index].scrollIntoView({ block: 'nearest' });
    } else {
      input.removeAttribute('aria-activedescendant');
    }
  }

  function showMessage(content, type = 'info') {
    list.replaceChildren();
    options = [];
    active = -1;
    input.removeAttribute('aria-activedescendant');
    footer.hidden = true;
    message.className = `ss-message is-${type}`;
    message.replaceChildren(...[content].flat());
    message.hidden = false;
  }

  function showLoading() {
    showMessage(Skeleton({ variant: 'row', count: 3, label: loadingText }), 'loading');
  }

  function renderOptions(query, total) {
    message.hidden = true;
    active = -1;
    input.removeAttribute('aria-activedescendant');
    list.replaceChildren(
      ...options.map((opt, idx) => {
        const li = h('li', {
          id: `${id}-opt-${idx}`,
          class: 'ss-option',
          role: 'option',
          'aria-selected': 'false',
        },
        h('span', { class: 'ss-option-label' }, highlight(opt.label, query)),
        opt.meta ? h('span', { class: 'ss-option-meta' }, opt.meta) : null);
        li.addEventListener('click', () => choose(idx));
        return li;
      }),
    );

    if (total > options.length) {
      footer.textContent = `Showing ${options.length} of ${total}. Keep typing to narrow the list.`;
      footer.hidden = false;
    } else {
      footer.hidden = true;
    }
    live.textContent = `${total} result${total === 1 ? '' : 's'} available.`;
  }

  async function search(query) {
    const myReq = ++reqId;
    if (query.length < minChars) {
      showMessage(
        [icon('info', { size: 18 }), h('span', null, minCharsText || `Type at least ${minChars} characters.`)],
        'hint',
      );
      live.textContent = '';
      return;
    }
    showLoading();
    try {
      const results = await fetchOptions(query);
      if (myReq !== reqId) return;
      if (!results.length) {
        showMessage([icon('search', { size: 18 }), h('span', null, emptyText)], 'empty');
        live.textContent = emptyText;
        return;
      }
      options = results.slice(0, maxResults);
      renderOptions(query, results.length);
    } catch (err) {
      if (myReq !== reqId) return;
      const msg = err?.userMessage || 'Something went wrong. Please try again.';
      showMessage([icon('alert-circle', { size: 18 }), h('span', null, msg)], 'error');
      live.textContent = msg;
    }
  }

  const debouncedSearch = debounce(search, debounceMs);

  function choose(index) {
    const option = options[index];
    if (!option) return;
    selected = option;
    input.value = option.label;
    clearBtn.hidden = false;
    debouncedSearch.cancel();
    reqId++;
    setOpen(false);
    onSelect?.(option);
  }

  function clear({ focus = true } = {}) {
    input.value = '';
    clearBtn.hidden = true;
    const had = selected;
    selected = null;
    if (had) onClear?.();
    if (focus) input.focus();
    else setOpen(false);
  }

  input.addEventListener('focus', () => {
    setOpen(true);
    search(input.value.trim());
    if (window.matchMedia('(max-width: 767.98px)').matches) {
      setTimeout(() => root.scrollIntoView({ block: 'start', behavior: 'smooth' }), 260);
    }
  });

  input.addEventListener('input', () => {
    const q = input.value.trim();
    clearBtn.hidden = !input.value;
    if (selected && input.value !== selected.label) {
      selected = null;
      onClear?.();
    }
    if (!isOpen) setOpen(true);
    if (q.length < minChars) {
      debouncedSearch.cancel();
      search(q);
    } else {
      showLoading();
      debouncedSearch(q);
    }
  });

  input.addEventListener('keydown', (e) => {
    switch (e.key) {
      case 'ArrowDown':
        e.preventDefault();
        if (!isOpen) {
          setOpen(true);
          search(input.value.trim());
        } else if (options.length) {
          setActive((active + 1) % options.length);
        }
        break;
      case 'ArrowUp':
        e.preventDefault();
        if (isOpen && options.length) {
          setActive(active <= 0 ? options.length - 1 : active - 1);
        }
        break;
      case 'Enter':
        if (isOpen && active > -1) {
          e.preventDefault();
          choose(active);
        } else if (isOpen && options.length === 1) {
          e.preventDefault();
          choose(0);
        }
        break;
      case 'Escape':
        if (isOpen) {
          e.preventDefault();
          e.stopPropagation();
          setOpen(false);
        } else if (input.value) {
          e.preventDefault();
          e.stopPropagation();
          clear();
        }
        break;
      case 'Tab':
        setOpen(false);
        break;
      default:
    }
  });

  input.addEventListener('blur', () => {
    setTimeout(() => {
      if (document.activeElement !== input) setOpen(false);
    }, 120);
  });

  popup.addEventListener('mousedown', (e) => e.preventDefault());
  clearBtn.addEventListener('click', () => clear());

  return {
    el: root,
    input,
    focus: () => input.focus(),
    clear,
    getSelected: () => selected,
    refresh() {
      selected = null;
      input.value = '';
      clearBtn.hidden = true;
      if (document.activeElement === input) search('');
    },
    destroy() {
      debouncedSearch.cancel();
      reqId++;
    },
  };
}
