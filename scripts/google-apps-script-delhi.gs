/**
 * ============================================================================
 *  Delhi X Adobe Express for Education — Student Activities Google Apps Script
 * ============================================================================
 *  Saves student activity submissions and certificate download status directly
 *  into your Google Sheet with the exact 10 columns below:
 *
 *   A: Timestamp
 *   B: Name of the Student
 *   C: Name of the School
 *   D: Grade / Class
 *   E: Section
 *   F: Activity 1: Comic Strip Link
 *   G: Activity 2: Generated Image Link
 *   H: Activity 3: Animated Character Link
 *   I: Agreed for Certificate
 *   J: Certificate Downloaded
 *
 *  SETUP STEPS (takes ~2 minutes):
 *   1. Create a new Google Sheet (e.g. "Delhi X Adobe Express — Student Responses").
 *   2. Click Extensions -> Apps Script.
 *   3. Delete any default code in Code.gs and paste this ENTIRE file.
 *   4. (Optional) Select `setupSheet` in the toolbar and click Run once to
 *      create and style the 10-column header row immediately.
 *   5. Click Deploy -> New deployment -> Select type: Web app.
 *        - Description: Delhi Student Activities v1
 *        - Execute as:  Me
 *        - Who has access: Anyone
 *   6. Click Deploy, authorize when prompted, and copy the Web App URL
 *      (ends with /exec).
 *   7. Share that /exec URL so it can be added to `config/tenants/delhi.js`
 *      (`student.activities.program.submissionEndpoint`).
 * ============================================================================
 */

const SHEET_NAME = 'Delhi Submissions';
const TIMEZONE = 'Asia/Kolkata';

const HEADERS = [
  'Timestamp',
  'Name of the Student',
  'Name of the School',
  'Grade / Class',
  'Section',
  'Activity 1: Comic Strip Link',
  'Activity 2: Generated Image Link',
  'Activity 3: Animated Character Link',
  'Agreed for Certificate',
  'Certificate Downloaded',
];

const ALLOWED_LINK_PREFIXES = [
  'https://go.adobe.com/',
  'https://express.adobe.com/',
  'https://new.express.adobe.com/',
];

/**
 * Optional one-click setup: creates the tab and styles the 10 header columns.
 */
function setupSheet() {
  const sheet = getOrCreateSheet_();
  return 'Ready: ' + sheet.getName() + ' (' + HEADERS.length + ' columns)';
}

/**
 * Health check endpoint (open the /exec URL in a browser to verify deployment).
 */
function doGet() {
  try {
    const sheet = getOrCreateSheet_();
    const totalSubmissions = Math.max(0, sheet.getLastRow() - 1);
    return jsonResponse_({
      ok: true,
      service: 'Delhi X Adobe Express for Education — Student Submissions',
      sheet: sheet.getName(),
      columns: HEADERS,
      totalSubmissions: totalSubmissions,
    });
  } catch (err) {
    return jsonResponse_({ ok: false, error: String(err && err.message ? err.message : err) });
  }
}

/**
 * Handles student form submissions (`action: "submit"`) and certificate download
 * updates (`action: "mark_downloaded"`).
 */
function doPost(e) {
  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(15000);

    const data = parseRequestBody_(e);
    const action = String(data.action || 'submit').trim().toLowerCase();
    const sheet = getOrCreateSheet_();

    if (action === 'mark_downloaded') {
      const updatedRow = markRowDownloaded_(sheet, data);
      return jsonResponse_({
        ok: true,
        action: 'mark_downloaded',
        updated: updatedRow > 0,
        rowNumber: updatedRow,
      });
    }

    // Default action: "submit"
    const studentName = cleanText_(data.studentName || data.name);
    const schoolName = cleanText_(data.schoolName || data.school);
    const grade = cleanText_(data.grade || data.className);
    const section = cleanText_(data.section);
    const link1 = cleanUrl_(data.activity1Link || data.link1);
    const link2 = cleanUrl_(data.activity2Link || data.link2);
    const link3 = cleanUrl_(data.activity3Link || data.link3);
    const agreed = isTruthy_(data.agreedForCertificate !== undefined ? data.agreedForCertificate : data.consent);
    const downloaded = isTruthy_(data.certificateDownloaded);

    if (!studentName || !schoolName || !grade || !agreed) {
      return jsonResponse_({
        ok: false,
        error: 'Missing required student details or certificate consent.',
      });
    }

    if (!isAllowedAdobeLink_(link1) || !isAllowedAdobeLink_(link2) || !isAllowedAdobeLink_(link3)) {
      return jsonResponse_({
        ok: false,
        error: 'All three activity links must start with https://go.adobe.com/, https://express.adobe.com/, or https://new.express.adobe.com/.',
      });
    }

    const timestamp = Utilities.formatDate(new Date(), TIMEZONE, 'dd/MM/yyyy HH:mm:ss');

    const rowValues = [
      timestamp,
      safeCell_(studentName),
      safeCell_(schoolName),
      safeCell_(grade),
      safeCell_(section),
      link1,
      link2,
      link3,
      agreed ? 'Yes' : 'No',
      downloaded ? 'Yes' : 'No',
    ];

    sheet.appendRow(rowValues);
    const rowNumber = sheet.getLastRow();

    return jsonResponse_({
      ok: true,
      action: 'submit',
      rowNumber: rowNumber,
      timestamp: timestamp,
    });
  } catch (err) {
    return jsonResponse_({
      ok: false,
      error: String(err && err.message ? err.message : err),
    });
  } finally {
    lock.releaseLock();
  }
}

/* ----------------------------------------------------------------------------
 * Internal Helpers
 * ------------------------------------------------------------------------- */

function getOrCreateSheet_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = ss.getSheetByName(SHEET_NAME);
  if (!sheet) {
    // Reuse empty default Sheet1 if untouched, otherwise create a dedicated tab
    const first = ss.getSheets()[0];
    if (first && first.getLastRow() === 0) {
      first.setName(SHEET_NAME);
      sheet = first;
    } else {
      sheet = ss.insertSheet(SHEET_NAME);
    }
  }

  if (sheet.getLastRow() === 0) {
    sheet.appendRow(HEADERS);
    const headerRange = sheet.getRange(1, 1, 1, HEADERS.length);
    headerRange
      .setBackground('#1E3A8A')
      .setFontColor('#FFFFFF')
      .setFontWeight('bold')
      .setHorizontalAlignment('left')
      .setVerticalAlignment('middle');
    sheet.setRowHeight(1, 34);
    sheet.setFrozenRows(1);

    // Comfortable default widths for all 10 columns
    const widths = [165, 210, 260, 120, 95, 290, 290, 290, 165, 175];
    widths.forEach(function (w, idx) {
      sheet.setColumnWidth(idx + 1, w);
    });
  }

  return sheet;
}

function markRowDownloaded_(sheet, data) {
  const lastRow = sheet.getLastRow();
  if (lastRow < 2) return 0;

  // 1. Direct match by rowNumber when provided & verified against student name
  const targetRow = Number(data.rowNumber || 0);
  const expectedName = cleanText_(data.studentName || data.name).toLowerCase();
  const expectedSchool = cleanText_(data.schoolName || data.school).toLowerCase();
  const expectedLink1 = cleanUrl_(data.activity1Link || data.link1).toLowerCase();

  if (targetRow >= 2 && targetRow <= lastRow) {
    const row = sheet.getRange(targetRow, 1, 1, HEADERS.length).getValues()[0];
    const rowName = String(row[1] || '').trim().toLowerCase();
    if (!expectedName || rowName === expectedName) {
      sheet.getRange(targetRow, 10).setValue('Yes');
      return targetRow;
    }
  }

  // 2. Fallback: scan bottom-up (most recent rows first) to match Name + School + Activity 1 Link
  const scanCount = Math.min(lastRow - 1, 200);
  const startRow = lastRow - scanCount + 1;
  const rows = sheet.getRange(startRow, 1, scanCount, HEADERS.length).getValues();

  for (let i = rows.length - 1; i >= 0; i--) {
    const r = rows[i];
    const rName = String(r[1] || '').trim().toLowerCase();
    const rSchool = String(r[2] || '').trim().toLowerCase();
    const rLink1 = String(r[5] || '').trim().toLowerCase();
    if (
      rName === expectedName &&
      (!expectedSchool || rSchool === expectedSchool) &&
      (!expectedLink1 || rLink1 === expectedLink1)
    ) {
      const matchedRowNum = startRow + i;
      sheet.getRange(matchedRowNum, 10).setValue('Yes');
      return matchedRowNum;
    }
  }

  return 0;
}

function parseRequestBody_(e) {
  if (e && e.postData && e.postData.contents) {
    try {
      const parsed = JSON.parse(e.postData.contents);
      if (parsed && typeof parsed === 'object') return parsed;
    } catch (ignore) {
      // Fall through to form parameter object
    }
  }
  return (e && e.parameter) ? e.parameter : {};
}

function cleanText_(value) {
  return String(value === undefined || value === null ? '' : value)
    .replace(/\s+/g, ' ')
    .trim();
}

function cleanUrl_(value) {
  return String(value === undefined || value === null ? '' : value).trim();
}

function safeCell_(text) {
  if (!text) return '';
  // Guard against spreadsheet formula injection
  return /^[=+\-@]/.test(text) ? "'" + text : text;
}

function isAllowedAdobeLink_(url) {
  if (!url) return false;
  const lower = url.toLowerCase();
  return ALLOWED_LINK_PREFIXES.some(function (prefix) {
    return lower.indexOf(prefix) === 0 && url.length > prefix.length;
  });
}

function isTruthy_(val) {
  if (val === true || val === 1) return true;
  const s = String(val || '').trim().toLowerCase();
  return s === 'true' || s === 'yes' || s === '1';
}

function jsonResponse_(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}
