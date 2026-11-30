/**
 * The Crumb Factory: "Save a copy to Google Sheets" for the private Quote Builder page.
 *
 * What it does: each time you press the button on the Quote Builder, this script
 * creates a NEW Google Sheet in your Drive (in a folder called "Crumb Factory Quotes")
 * with the quote in it. Line totals and the grand total are live formulas, so you can
 * still tweak the sheet afterwards. It never opens, reads or changes any other file.
 *
 * ONE-TIME SET-UP (about 3 minutes)
 *  1. Go to script.google.com, click New project, delete what is there and paste in this whole file.
 *  2. Change SECRET below to a long phrase of your own, then click Save.
 *  3. Click Deploy > New deployment > the cog next to "Select type" > Web app.
 *       Execute as:      Me
 *       Who has access:  Anyone
 *     Click Deploy and approve the permissions Google asks for.
 *     (Google may say the app is unverified: click Advanced, then Go to your project. It is your own script.)
 *  4. Copy the Web app URL. In the Quote Builder open "Google Sheets set-up", paste the URL
 *     and your SECRET phrase, then press Test connection.
 *
 * If you ever edit this script later: Deploy > Manage deployments > the pencil > Version: New version > Deploy.
 * The web address stays the same.
 *
 * "Anyone" only means anyone who has the long web address AND your secret phrase can save a quote
 * into YOUR Drive. Keep the phrase private. Change it here and in the page if you think it has leaked.
 */

// 1. CHANGE THIS to your own long phrase.
var SECRET = 'CHANGE-THIS-TO-YOUR-OWN-LONG-PHRASE';

// Quotes are filed in this Drive folder (created the first time if it does not exist).
var FOLDER_NAME = 'Crumb Factory Quotes';

var PLACEHOLDER_ = 'CHANGE-THIS-TO-YOUR-OWN-LONG-PHRASE';

function doGet(e) {
  var p = (e && e.parameter) || {};
  if (!keyOk_(p.key)) return reply_({ ok: false, error: keyError_() });
  return reply_({ ok: true, message: 'Connected' });
}

function doPost(e) {
  try {
    var data = JSON.parse(e.postData.contents);
    if (!keyOk_(data.key)) return reply_({ ok: false, error: keyError_() });
    return reply_({ ok: true, url: writeQuote_(data) });
  } catch (err) {
    return reply_({ ok: false, error: 'The script hit a problem: ' + err });
  }
}

function keyOk_(key) {
  return SECRET !== PLACEHOLDER_ && typeof key === 'string' && key === SECRET;
}

function keyError_() {
  if (SECRET === PLACEHOLDER_) return 'Change SECRET at the top of the script to your own phrase, Save, then deploy a New version.';
  return 'That key does not match the SECRET in the script.';
}

function reply_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

function writeQuote_(p) {
  var grid = p.grid;
  if (!Array.isArray(grid) || !grid.length || grid.length > 400) throw new Error('The quote has no rows, or too many.');

  var width = 0;
  grid.forEach(function (r) {
    if (!Array.isArray(r)) throw new Error('Bad row in quote.');
    if (r.length > width) width = r.length;
  });
  if (width < 1 || width > 12) throw new Error('Bad quote width.');
  grid = grid.map(function (r) {
    var c = r.slice();
    while (c.length < width) c.push('');
    return c;
  });

  var ss = SpreadsheetApp.create(String(p.title || 'Quote').slice(0, 120));
  var sh = ss.getSheets()[0];
  sh.setName('Quote');
  sh.getRange(1, 1, grid.length, width).setValues(grid);

  each_(p.money, function (a1) { sh.getRange(a1).setNumberFormat('£#,##0.00'); });
  each_(p.bold, function (a1) { sh.getRange(a1).setFontWeight('bold'); });

  var widths = p.widths || {};
  Object.keys(widths).forEach(function (col) {
    if (/^[A-L]$/.test(col) && typeof widths[col] === 'number') sh.setColumnWidth(col.charCodeAt(0) - 64, widths[col]);
  });

  SpreadsheetApp.flush();
  fileIntoFolder_(ss.getId());
  return ss.getUrl();
}

function each_(list, fn) {
  if (!Array.isArray(list)) return;
  list.forEach(function (a1) {
    if (typeof a1 === 'string' && /^[A-Z]{1,2}[0-9]+(:[A-Z]{1,2}[0-9]+)?$/.test(a1)) fn(a1);
  });
}

function fileIntoFolder_(id) {
  try {
    var it = DriveApp.getFoldersByName(FOLDER_NAME);
    var folder = it.hasNext() ? it.next() : DriveApp.createFolder(FOLDER_NAME);
    DriveApp.getFileById(id).moveTo(folder);
  } catch (err) {
    // If filing fails the sheet still exists in the top level of My Drive.
  }
}
