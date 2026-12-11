/**
 * ============================================================================
 *  Credentials Service
 * ============================================================================
 *  Isolates all school / class / student / credential data access behind a
 *  consistent async API and enforces client-side sliding-window rate limits.
 *
 *  Public interface:
 *    - getSchools(query?)
 *    - getClasses(schoolId)
 *    - getStudents(schoolId, classId, query?)   -> NEVER contains credentials
 *    - getCredentials(studentId)                -> fetched on demand only
 * ============================================================================
 */

import { getConfig } from '../config-loader.js';
import { template, formatDuration } from '../utils/dom.js';
import { mockAdapter } from './adapters/mockAdapter.js';
import { sheetsAdapter } from './adapters/sheetsAdapter.js';

const STORAGE_KEY_CREDS = 'edu_portal_rl_creds';
const STORAGE_KEY_SEARCH = 'edu_portal_rl_search';

function getAdapter() {
  const cfg = getConfig().credentials || {};
  return cfg.dataSource === 'sheets' ? sheetsAdapter : mockAdapter;
}

function enforceRateLimit(kind) {
  const credsCfg = getConfig().credentials || {};
  const rl = credsCfg.rateLimit || {};
  const windowMinutes = Number(rl.windowMinutes || 10);
  const max = kind === 'credentials' ? Number(rl.max || 10) : Number(rl.searchMax || 60);
  if (max <= 0 || windowMinutes <= 0) return;

  const storageKey = kind === 'credentials' ? STORAGE_KEY_CREDS : STORAGE_KEY_SEARCH;
  const now = Date.now();
  const windowMs = windowMinutes * 60 * 1000;

  let history = [];
  try {
    const raw = localStorage.getItem(storageKey);
    if (raw) history = JSON.parse(raw);
  } catch {
    history = [];
  }

  history = history.filter((ts) => typeof ts === 'number' && now - ts < windowMs);

  if (history.length >= max) {
    const retryAfterMs = Math.max(1000, windowMs - (now - history[0]));
    const retry = formatDuration(retryAfterMs);
    const tpl = kind === 'credentials'
      ? (rl.message || 'Too many credential lookups ({max} in {window} minutes). Please try again in {retry}.')
      : (rl.searchMessage || 'Too many searches. Please wait {retry} and try again.');

    const err = new Error('Rate limit exceeded');
    err.isRateLimited = true;
    err.retryAfterMs = retryAfterMs;
    err.userMessage = template(tpl, { max, window: windowMinutes, retry });
    throw err;
  }

  history.push(now);
  try {
    localStorage.setItem(storageKey, JSON.stringify(history));
  } catch {
    // Storage may be blocked in private browsing
  }
}

export const credentialsService = {
  /**
   * Search or list schools.
   * @param {string} [query]
   */
  async getSchools(query = '') {
    return getAdapter().getSchools(query);
  },

  /**
   * Fetch classes (and sections) for a specific school.
   * @param {string} schoolId
   */
  async getClasses(schoolId) {
    if (!schoolId) return [];
    return getAdapter().getClasses(schoolId);
  },

  /**
   * Search students within a school & class.
   * SECURITY GUARANTEE: Credentials (login email / password) are stripped and never returned here.
   * @param {string} schoolId
   * @param {string} classId
   * @param {string} [query]
   */
  async getStudents(schoolId, classId, query = '') {
    if (!schoolId || !classId) return [];
    if (String(query || '').trim().length > 0) {
      enforceRateLimit('search');
    }
    const list = await getAdapter().getStudents(schoolId, classId, query);
    // Defensive projection: guarantee no credential fields leak through search results
    return (list || []).map((st) => ({
      id: st.id,
      name: st.name,
      rollNo: st.rollNo,
      admissionNo: st.admissionNo || '',
      classId: st.classId,
      className: st.className,
    }));
  },

  /**
   * Fetch login credentials for a single student on demand.
   * Guarded by client-side sliding-window rate limiting.
   * @param {string} studentId
   */
  async getCredentials(studentId) {
    if (!studentId) {
      const err = new Error('Missing student identifier');
      err.userMessage = 'Please choose a student from the list first.';
      throw err;
    }
    enforceRateLimit('credentials');
    return getAdapter().getCredentials(studentId);
  },

  resetRateLimits() {
    try {
      localStorage.removeItem(STORAGE_KEY_CREDS);
      localStorage.removeItem(STORAGE_KEY_SEARCH);
    } catch {
      // Ignore storage errors
    }
  },
};
