import { template } from './dom.js';

let currentLocale = 'en';
let dictionaries = {};

export function initI18n(i18nConfig = {}) {
  dictionaries = i18nConfig?.locales || {};
  const params = new URLSearchParams(window.location.search);
  const requested = params.get('lang');
  if (requested && dictionaries[requested]) {
    currentLocale = requested;
  } else {
    currentLocale = i18nConfig?.defaultLocale || 'en';
  }
  document.documentElement.lang = currentLocale;
}

/**
 * Look up a localized string with fallback and optional `{token}` interpolation.
 */
export function t(key, fallback = '', vars = null) {
  const dict = dictionaries[currentLocale] || dictionaries.en || {};
  const raw = key in dict ? dict[key] : fallback;
  return vars ? template(raw, vars) : raw;
}
