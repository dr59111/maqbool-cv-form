/**
 * Maqbool Tufail CV form -> private Google Sheet + email notification.
 *
 * Setup:
 * 1. Create a private Google Sheet and copy its ID from the URL.
 * 2. In Apps Script > Project Settings > Script properties, add:
 *      SPREADSHEET_ID = your Sheet ID
 *      NOTIFICATION_EMAIL = your private notification email
 *      SHEET_TAB_NAME = CV Submissions (optional)
 * 3. Deploy as a Web app, execute as you, access: Anyone.
 *
 * The deployed /exec URL is public and is not a secret. Do not store passwords
 * or API keys in this project. Public endpoints can be abused; validation,
 * a honeypot and per-email rate limiting reduce but cannot eliminate abuse.
 */

const MAX_PAYLOAD_CHARS = 45000;
const MAX_SUBMISSIONS_PER_EMAIL_PER_HOUR = 4;
const SHEET_HEADERS = [
  'Received at (UTC)',
  'Request ID',
  'Candidate name',
  'Email',
  'Phone',
  'CV text',
  'Full form data (JSON)',
  'Consent',
  'Consent timestamp',
  'Email notification status'
];

function doGet() {
  return HtmlService.createHtmlOutput(
    '<!doctype html><html><body><p>CV submission endpoint is available. Use the CV form to submit an application.</p></body></html>'
  ).setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

function doPost(e) {
  var requestId = '';
  try {
    var params = (e && e.parameter) ? e.parameter : {};
    var raw = String(params.payload || '');
    if (!raw || raw.length > MAX_PAYLOAD_CHARS) {
      throw new Error('The submitted form is empty or too large. Please shorten the information and retry.');
    }

    var payload = JSON.parse(raw);
    requestId = String(payload.requestId || '');
    if (!/^[A-Za-z0-9_-]{12,100}$/.test(requestId)) {
      throw new Error('The submission reference is invalid. Please refresh the form and retry.');
    }

    // Hidden honeypot. Normal clients leave this blank.
    if (String(params.website || '').trim()) {
      throw new Error('Submission could not be accepted.');
    }

    var props = PropertiesService.getScriptProperties();
    var spreadsheetId = props.getProperty('SPREADSHEET_ID');
    var recipient = props.getProperty('NOTIFICATION_EMAIL');
    var tabName = props.getProperty('SHEET_TAB_NAME') || 'CV Submissions';

    if (!spreadsheetId || !recipient || !isValidEmail_(recipient)) {
      throw new Error('The form owner has not completed the Apps Script configuration.');
    }

    var candidateName = cleanText_(payload.candidateName, 120);
    var email = cleanText_(payload.email, 254).toLowerCase();
    var phone = cleanText_(payload.phone, 60);
    var cvText = cleanText_(payload.cvText, 18000);
    if (!candidateName || (email && !isValidEmail_(email)) || (!email && !phone) || !cvText) {
      throw new Error('Please provide your name, a valid email address if supplied, and at least one contact method (email or phone).');
    }
    if (payload.consent !== true) {
      throw new Error('Consent was not confirmed. Please review the consent box and submit again.');
    }
    if (!payload.formData || typeof payload.formData !== 'object' || Array.isArray(payload.formData)) {
      throw new Error('The form details could not be read. Please refresh and try again.');
    }

    var lock = LockService.getScriptLock();
    lock.waitLock(15000);
    try {
      var ss = SpreadsheetApp.openById(spreadsheetId);
      var sheet = ss.getSheetByName(tabName) || ss.insertSheet(tabName);
      ensureHeaders_(sheet);

      // Idempotency: a retry with the same request ID updates/retries the
      // notification for the existing row instead of adding another row.
      var existing = findRequestRow_(sheet, requestId);
      var rowNumber;
      var alreadyNotified = false;
      if (existing) {
        rowNumber = existing;
        var previousStatus = String(sheet.getRange(rowNumber, 10).getValues()[0][0] || '');
        alreadyNotified = previousStatus.indexOf('Notification sent to MailApp') === 0;
      } else {
        enforceRateLimit_(email || phone);
        var now = new Date();
        var formJson = JSON.stringify(payload.formData);
        var consentAt = cleanText_(payload.consentAt, 80) || now.toISOString();
        var row = [
          now,
          requestId,
          safeCell_(candidateName),
          safeCell_(email),
          safeCell_(phone),
          safeCell_(cvText),
          safeCell_(formJson),
          'Yes',
          consentAt,
          'Pending'
        ];
        sheet.appendRow(row);
        rowNumber = sheet.getLastRow();
      }

      if (!alreadyNotified) try {
        var subject = 'New CV submission: ' + candidateName;
        var body = [
          'A CV form submission has been recorded in your private Google Sheet.',
          '',
          'Candidate: ' + candidateName,
          'Email: ' + email,
          'Phone: ' + (phone || 'Not provided'),
          'Received: ' + new Date().toISOString(),
          'Sheet: ' + ss.getUrl(),
          '',
          'CV:',
          cvText,
          '',
          'Full form data is stored in the private Sheet.'
        ].join('\n');
        MailApp.sendEmail({to: recipient, subject: subject, body: body, name: 'CV Form Notifications'});
        sheet.getRange(rowNumber, 10).setValue('Notification sent to MailApp (delivery to inbox not guaranteed)');
      } catch (mailError) {
        sheet.getRange(rowNumber, 10).setValue('Sheet saved; email send failed: ' + cleanText_(mailError.message, 300));
        throw new Error('Your details were saved to the owner’s Google Sheet, but the email notification could not be sent. The owner can see the submission in the Sheet. Please do not submit repeatedly; contact the form owner.');
      }
    } finally {
      lock.releaseLock();
    }

    return resultPage_(requestId, true, 'Your CV information has been recorded in the form owner’s Google Sheet. The owner’s email notification has been queued by Google Apps Script.');
  } catch (err) {
    return resultPage_(requestId, false, cleanText_(err && err.message ? err.message : 'The submission could not be processed.', 500));
  }
}

function ensureHeaders_(sheet) {
  if (sheet.getLastRow() === 0) {
    sheet.appendRow(SHEET_HEADERS);
    sheet.setFrozenRows(1);
  } else {
    var existing = sheet.getRange(1, 1, 1, SHEET_HEADERS.length).getValues()[0];
    if (existing.join('|') !== SHEET_HEADERS.join('|')) {
      throw new Error('The selected Sheet tab has unexpected column headings. Use a new empty tab named CV Submissions.');
    }
  }
}

function findRequestRow_(sheet, requestId) {
  if (sheet.getLastRow() < 2) return 0;
  var found = sheet.getRange(2, 2, sheet.getLastRow() - 1, 1)
    .createTextFinder(requestId).matchEntireCell(true).findNext();
  return found ? found.getRow() : 0;
}

function enforceRateLimit_(contactIdentifier) {
  var digest = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, String(contactIdentifier).toLowerCase());
  var key = 'rate_' + digest.map(function(b) {
    var n = (b + 256) % 256;
    return ('0' + n.toString(16)).slice(-2);
  }).join('');
  var cache = CacheService.getScriptCache();
  var count = Number(cache.get(key) || 0);
  if (count >= MAX_SUBMISSIONS_PER_EMAIL_PER_HOUR) {
    throw new Error('Too many submissions were received for this email recently. Please wait and try again later.');
  }
  cache.put(key, String(count + 1), 3600);
}

function cleanText_(value, maxLength) {
  if (value === null || value === undefined) return '';
  return String(value).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').trim().slice(0, maxLength);
}

function safeCell_(value) {
  var s = String(value || '');
  return /^[=+\-@\t\r]/.test(s) ? "'" + s : s;
}

function isValidEmail_(value) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(value || '')) && String(value).length <= 254;
}

function resultPage_(requestId, ok, message) {
  var result = {
    type: 'maqbool-cv-submit-result',
    requestId: requestId,
    ok: Boolean(ok),
    message: message
  };
  // Escape '<' so untrusted text cannot close the script element.
  var json = JSON.stringify(result).replace(/</g, '\\u003c');
  var html = '<!doctype html><html><head><meta charset="utf-8"></head><body>' +
    '<p>' + escapeHtml_(message) + '</p>' +
    '<script>(function(){var result=' + json + ';try{window.top.postMessage(result, "*");}catch(e){window.parent.postMessage(result, "*");}})();</script>' +
    '</body></html>';
  return HtmlService.createHtmlOutput(html)
    .setTitle('CV submission response')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

function escapeHtml_(value) {
  return String(value).replace(/[&<>"']/g, function(ch) {
    return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch];
  });
}
