/**
 * P6 Subscribers: receives "Join the P6 Community" popup signups and event
 * RSVPs from the homepage and appends each one as a row in the
 * "P6 Subscribers" sheet. Popup signups go to the "Subscribers" tab; RSVPs
 * (sent with form=rsvp by /assets/rsvp.js) go to the "RSVPs" tab, which is
 * created automatically the first time someone RSVPs. Each new RSVP is also
 * sent a welcome and invitation email from Joe (see sendRsvpEmail below).
 *
 * The email needs Gmail permission. After pasting a new version, pick
 * "testRsvpEmail" in the function menu and click Run once: Google asks you to
 * approve sending email, and a sample lands in your own inbox. Then deploy.
 *
 * This file is NOT run by the website. It is pasted into Google Apps Script
 * (Google's free server side JavaScript, attached to a Google Sheet).
 *
 * One time setup:
 *   1. In Google Drive, create a new Google Sheet named "P6 Subscribers".
 *   2. In that sheet, open Extensions > Apps Script.
 *   3. Delete the sample code, paste in this whole file, and click Save.
 *   4. In the function menu at the top, pick "setup" and click Run.
 *      Google will ask you to authorize it; approve with the account that
 *      owns the sheet. This adds the header row.
 *   5. Click Deploy > New deployment. Type: "Web app".
 *        Execute as:      Me
 *        Who has access:  Anyone
 *      Click Deploy and copy the "Web app URL" (ends in /exec).
 *   6. Paste that URL into SHEET_URL at the top of /assets/subscribe.js.
 *
 * If you edit this script later, use Deploy > Manage deployments > Edit
 * (pencil) > Version: New version, so the same /exec URL keeps working.
 */

const SHEET_NAME = 'Subscribers';
const HEADERS = ['Signed up', 'First name', 'Last name', 'Email', 'Car', 'Page'];
const EMAIL_COLUMN = 4; // column D, used to spot repeat signups

const RSVP_SHEET_NAME = 'RSVPs';
const RSVP_HEADERS = ['RSVP\'d', 'First name', 'Last name', 'Email', 'Event', 'Page'];

// Confirmation email sent to each new RSVP.
const RSVP_EMAIL = {
  subject: 'Welcome to the P6 Community | You\u2019re Invited to Our Grand Opening',
  fromName: 'Joe Russo, Precision Six Motorwerks',
  replyTo: 'info@precisionsixmotorwerks.com',
};

// Run once by hand (step 4) to name the tab and add the header row.
function setup() {
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheets()[0];
  sheet.setName(SHEET_NAME);
  sheet.getRange(1, 1, 1, HEADERS.length).setValues([HEADERS]).setFontWeight('bold');
  sheet.setFrozenRows(1);
}

// Google calls doPost every time the website sends a signup to the /exec URL.
function doPost(e) {
  const p = (e && e.parameter) || {};

  // Honeypot: real people never see or fill this field, bots usually do.
  if (p._gotcha) return json({ ok: true });

  const email = String(p.email || '').trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return json({ ok: false, error: 'Invalid email' });
  }

  // A lock stops two signups arriving at the same moment from writing the same row.
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    if (p.form === 'rsvp') return saveRsvp(p, email);

    const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SHEET_NAME);

    // Skip emails that are already on the list so nobody is added twice.
    const last = sheet.getLastRow();
    if (last > 1) {
      const existing = sheet.getRange(2, EMAIL_COLUMN, last - 1, 1).getValues().flat();
      if (existing.indexOf(email) !== -1) return json({ ok: true, duplicate: true });
    }

    sheet.appendRow([
      new Date(),
      clean(p['first-name']),
      clean(p['last-name']),
      email,
      clean(p.car),
      clean(p.page),
    ]);
  } finally {
    lock.releaseLock();
  }
  return json({ ok: true });
}

// Event RSVPs: one row per person per event, on their own tab.
function saveRsvp(p, email) {
  const book = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = book.getSheetByName(RSVP_SHEET_NAME);
  if (!sheet) {
    sheet = book.insertSheet(RSVP_SHEET_NAME);
    sheet.getRange(1, 1, 1, RSVP_HEADERS.length).setValues([RSVP_HEADERS]).setFontWeight('bold');
    sheet.setFrozenRows(1);
  }

  const eventName = clean(p.event);

  // Skip someone who already RSVP'd to this same event.
  const last = sheet.getLastRow();
  if (last > 1) {
    const rows = sheet.getRange(2, 4, last - 1, 2).getValues(); // Email, Event
    const already = rows.some(function (r) { return r[0] === email && r[1] === eventName; });
    if (already) return json({ ok: true, duplicate: true });
  }

  sheet.appendRow([
    new Date(),
    clean(p['first-name']),
    clean(p['last-name']),
    email,
    eventName,
    clean(p.page),
  ]);

  // Only new RSVPs get the email (repeats returned above). If sending fails,
  // the RSVP is still saved and the visitor still sees the thank you message.
  try {
    sendRsvpEmail(email, String(p['first-name'] || '').trim().slice(0, 100));
  } catch (err) {
    console.error('RSVP email failed for ' + email + ': ' + err);
  }
  return json({ ok: true });
}

// Builds and sends the welcome and Grand Opening invitation email.
// Sent from the Google account that owns this script.
function sendRsvpEmail(to, firstName) {
  const name = firstName || 'Porsche Enthusiast';
  const paragraphs = [
    'Thank you for joining the Precision Six Motorwerks community. As a lifelong Porsche enthusiast, I started Precision Six to give Southwest Florida Porsche owners a local shop that shares their enthusiasm for these cars and understands what it takes to care for them. I\u2019m glad you\u2019re here, and I look forward to sharing shop news, Porsche maintenance tips, and invitations to future events with you.',
    'Precision Six Motorwerks is an independent Porsche specialty shop in Fort Myers. We focus exclusively on Porsche maintenance, diagnostics, repairs, and performance upgrades. Our shop foreman, Brendan Farrell, is a Porsche Gold-certified technician with a decade of Porsche dealership experience. Whether you drive a Macan every day, take your 911 out on weekends, or spend your time at the track, we\u2019d be happy to help you care for your Porsche.',
    'I\u2019d like to personally invite you to our grand opening. Come tour the shop, meet our team, and spend an afternoon with fellow Porsche enthusiasts from across Southwest Florida.',
  ];
  const closing = 'Thank you for being part of the P6 community from the beginning. If you\u2019re bringing your Porsche, I\u2019d love to see it and hear the story behind it. We look forward to welcoming you to the shop on December 13.';
  const signature = ['Best regards,', 'Joe Russo', 'Owner, Precision Six Motorwerks', 'Independent Porsche Specialists'];

  // Plain text version, for email apps that don't show HTML.
  const text = ['Dear ' + name + ','].concat(paragraphs, [
    closing,
    signature.join('\n'),
  ]).join('\n\n');

  // HTML version. Email apps ignore most CSS, so styles are inline on each tag.
  const p = function (t) { return '<p style="margin:0 0 16px">' + escapeHtml(t) + '</p>'; };
  const html =
    '<div style="max-width:600px;margin:0 auto;font-family:Arial,Helvetica,sans-serif;font-size:16px;line-height:1.55;color:#1a1a1a">' +
    p('Dear ' + name + ',') +
    paragraphs.map(p).join('') +
    p(closing) +
    '<p style="margin:0">' + signature.map(escapeHtml).join('<br>') + '</p>' +
    '</div>';

  MailApp.sendEmail({
    to: to,
    subject: RSVP_EMAIL.subject,
    body: text,
    htmlBody: html,
    name: RSVP_EMAIL.fromName,
    replyTo: RSVP_EMAIL.replyTo,
  });
}

// Run once by hand after pasting: approves Gmail access and sends a sample
// of the RSVP email to your own address.
function testRsvpEmail() {
  sendRsvpEmail(Session.getEffectiveUser().getEmail(), 'Test');
}

// Stops a name like <b>Joe</b> from being read as HTML in the email.
function escapeHtml(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

// Trim, cap the length, and stop a value starting with = + - @ from being
// treated as a spreadsheet formula.
function clean(value) {
  const s = String(value || '').trim().slice(0, 200);
  return /^[=+\-@]/.test(s) ? "'" + s : s;
}

function json(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}
