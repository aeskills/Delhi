/**
 * ============================================================================
 *  Student Activity Submission Service (Google Sheets / Apps Script Web App)
 * ============================================================================
 *  Posts completed student activity entries and certificate download updates
 *  to a deployed Google Apps Script Web App (`student.activities.program.submissionEndpoint`).
 *
 *  Uses `Content-Type: text/plain;charset=utf-8` so browsers treat the POST as
 *  a CORS-safelisted simple request (avoiding Apps Script OPTIONS preflight failures)
 *  with automatic `no-cors` fallback for strict school network proxies.
 * ============================================================================
 */

const REQUEST_TIMEOUT_MS = 15000;

async function postToAppsScript(endpoint, payload, { keepalive = false } = {}) {
  const url = String(endpoint || '').trim();
  if (!url) {
    return { ok: false, skipped: true, reason: 'no_endpoint' };
  }

  const body = JSON.stringify(payload);
  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = controller ? setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS) : null;

  try {
    const res = await fetch(url, {
      method: 'POST',
      mode: 'cors',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body,
      keepalive,
      redirect: 'follow',
      signal: controller ? controller.signal : undefined,
    });

    if (res.ok) {
      try {
        const json = await res.json();
        return {
          ok: json?.ok !== false,
          rowNumber: Number(json?.rowNumber || 0) || null,
          data: json,
        };
      } catch {
        return { ok: true, rowNumber: null };
      }
    }

    return { ok: false, status: res.status };
  } catch (err) {
    // Fallback for environments where Apps Script's 302 redirect triggers an opaque CORS error
    if (err?.name !== 'AbortError') {
      try {
        await fetch(url, {
          method: 'POST',
          mode: 'no-cors',
          headers: { 'Content-Type': 'text/plain;charset=utf-8' },
          body,
          keepalive,
          redirect: 'follow',
        });
        return { ok: true, opaque: true, rowNumber: null };
      } catch {
        // Fall through
      }
    }
    return { ok: false, error: err?.message || 'Network error' };
  } finally {
    if (timer) clearTimeout(timer);
  }
}

/**
 * Submit a completed student activity form to Google Sheets.
 * Maps cleanly to the 10-column Delhi Sheet schema:
 *   Timestamp | Name of the Student | Name of the School | Grade / Class | Section |
 *   Activity 1: Comic Strip Link | Activity 2: Generated Image Link |
 *   Activity 3: Animated Character Link | Agreed for Certificate | Certificate Downloaded
 */
export async function submitActivityResponse(endpoint, {
  studentName,
  schoolName,
  grade,
  section = '',
  activity1Link,
  activity2Link,
  activity3Link,
  agreedForCertificate = true,
  certificateDownloaded = false,
} = {}) {
  return postToAppsScript(endpoint, {
    action: 'submit',
    studentName: String(studentName || '').trim(),
    schoolName: String(schoolName || '').trim(),
    grade: String(grade || '').trim(),
    section: String(section || '').trim(),
    activity1Link: String(activity1Link || '').trim(),
    activity2Link: String(activity2Link || '').trim(),
    activity3Link: String(activity3Link || '').trim(),
    agreedForCertificate: agreedForCertificate ? 'Yes' : 'No',
    certificateDownloaded: certificateDownloaded ? 'Yes' : 'No',
  });
}

/**
 * Update Column 10 (`Certificate Downloaded`) to "Yes" when the student downloads their PNG.
 */
export async function markCertificateDownloaded(endpoint, {
  rowNumber = null,
  studentName,
  schoolName,
  activity1Link,
} = {}) {
  return postToAppsScript(endpoint, {
    action: 'mark_downloaded',
    rowNumber: rowNumber || undefined,
    studentName: String(studentName || '').trim(),
    schoolName: String(schoolName || '').trim(),
    activity1Link: String(activity1Link || '').trim(),
  }, { keepalive: true });
}
