import { getConfig } from '../../config-loader.js';

/**
 * ============================================================================
 *  Google Sheets / Apps Script Web App Adapter (Stubbed with clear TODOs)
 * ============================================================================
 *  Connects to a deployed Google Apps Script Web App (`credentials.sheetsEndpoint`)
 *  backed by a Google Sheet with tabs: `Schools`, `Classes`, and `Students`.
 *
 *  Expected Apps Script GET endpoints (see README -> "Connecting real student data"):
 *    1. ?action=getSchools&q=<query>
 *       -> { ok: true, data: [{ id, name, district, town, code }] }
 *    2. ?action=getClasses&schoolId=<id>
 *       -> { ok: true, data: [{ id, label, grade, section, studentCount }] }
 *    3. ?action=getStudents&schoolId=<id>&classId=<id>&q=<query>
 *       -> { ok: true, data: [{ id, name, rollNo, admissionNo, classId, className }] }
 *       (SECURITY: Never return StudentID/Password columns from getStudents!)
 *    4. ?action=getCredentials&studentId=<id>
 *       -> { ok: true, data: { id, name, schoolName, className, rollNo, studentId, password } }
 * ============================================================================
 */

const DEFAULT_TIMEOUT_MS = 15000;

async function callSheetsEndpoint(params = {}) {
  const endpoint = String(getConfig().credentials?.sheetsEndpoint || '').trim();
  if (!endpoint) {
    // TODO: Deploy your Apps Script Web App and paste the /exec URL into
    // `credentials.sheetsEndpoint` inside /config/tenants/<slug>.js.
    const err = new Error('Google Sheets endpoint is not configured.');
    err.userMessage = 'Live school lookup is not connected yet. Please contact your programme administrator.';
    throw err;
  }

  const url = new URL(endpoint);
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== null && v !== '') {
      url.searchParams.set(k, String(v));
    }
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), DEFAULT_TIMEOUT_MS);

  try {
    // TODO: If your Apps Script enforces an API token or header, attach it here
    // or verify Referer/Origin server-side in doGet(e).
    const res = await fetch(url.toString(), {
      method: 'GET',
      cache: 'no-store',
      signal: controller.signal,
    });

    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }

    const payload = await res.json();
    if (!payload || payload.ok === false) {
      const err = new Error(payload?.error || 'Backend returned an error');
      err.userMessage = payload?.userMessage || 'We could not find matching records right now.';
      throw err;
    }

    return payload.data;
  } catch (err) {
    if (err.name === 'AbortError') {
      const timeoutErr = new Error('Request timed out');
      timeoutErr.userMessage = 'The server took too long to respond. Please check your connection and try again.';
      throw timeoutErr;
    }
    if (!err.userMessage) {
      err.userMessage = 'We could not reach the credentials server right now. Please try again shortly.';
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

export const sheetsAdapter = {
  async getSchools(query = '') {
    // TODO: Confirm your Apps Script doGet handles action=getSchools&q=<query>
    const data = await callSheetsEndpoint({ action: 'getSchools', q: query });
    return Array.isArray(data) ? data : [];
  },

  async getClasses(schoolId) {
    // TODO: Confirm your Apps Script doGet handles action=getClasses&schoolId=<schoolId>
    const data = await callSheetsEndpoint({ action: 'getClasses', schoolId });
    return Array.isArray(data) ? data : [];
  },

  async getStudents(schoolId, classId, query = '') {
    // TODO: Ensure your Apps Script omits StudentID & Password columns in action=getStudents
    const data = await callSheetsEndpoint({
      action: 'getStudents',
      schoolId,
      classId,
      q: query,
    });
    return Array.isArray(data) ? data : [];
  },

  async getCredentials(studentId) {
    // TODO: Enforce server-side rate limiting inside Apps Script for action=getCredentials
    return callSheetsEndpoint({ action: 'getCredentials', studentId });
  },
};
