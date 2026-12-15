/**
 * WebByRin — Google Sheets Database Backend (Google Apps Script)
 * วิธีใช้:
 * 1. วางโค้ดนี้ลงใน รหัส.gs ของ Google Sheet ที่ต้องการใช้เป็นฐานข้อมูล
 * 2. (ไม่บังคับ) ตั้งค่า SECRET_TOKEN ด้านล่างเพื่อป้องกันคนอื่นเข้าถึง
 * 3. กด "การทำให้ใช้งานได้" (Deploy) -> "การทำให้ใช้งานได้ใหม่" (New deployment)
 *    - ประเภท: เว็บแอป (Web app)
 *    - ดำเนินการในชื่อ: ฉัน (Me)
 *    - ผู้ที่มีสิทธิ์เข้าถึง: ทุกคน (Anyone)
 * 4. คัดลอก URL ของเว็บแอปไปวางในหน้า "ตั้งค่า & ฐานข้อมูล" ของ WebByRin
 */

var SECRET_TOKEN = ''; // เช่น 'rin2026' (ปล่อยว่างได้ถ้าไม่ต้องการใช้รหัสผ่าน)

var SHEET_SETTINGS = 'Settings';
var SHEET_ACTIVE = 'ActiveShift';
var SHEET_WORKLOGS = 'WorkLogs';
var SHEET_PAYROLL = 'PayrollSummary';

function jsonResponse(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(
    ContentService.MimeType.JSON,
  );
}

function isAuthorized(token) {
  if (!SECRET_TOKEN) return true;
  return String(token || '') === String(SECRET_TOKEN);
}

function getOrCreateSheet(ss, name, headers) {
  var sheet = ss.getSheetByName(name);
  if (!sheet) {
    sheet = ss.insertSheet(name);
  }
  if (sheet.getLastRow() === 0 && headers && headers.length > 0) {
    sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
    sheet.getRange(1, 1, 1, headers.length).setFontWeight('bold');
    sheet.setFrozenRows(1);
  }
  return sheet;
}

function doGet(e) {
  try {
    var token = e && e.parameter ? e.parameter.token : '';
    if (!isAuthorized(token)) {
      return jsonResponse({ ok: false, error: 'รหัสลับ (Secret Token) ไม่ถูกต้อง' });
    }

    var ss = SpreadsheetApp.getActiveSpreadsheet();

    // Read Settings
    var settingsSheet = ss.getSheetByName(SHEET_SETTINGS);
    var settingsKv = {};
    if (settingsSheet && settingsSheet.getLastRow() > 1) {
      var sRows = settingsSheet.getRange(2, 1, settingsSheet.getLastRow() - 1, 2).getValues();
      for (var i = 0; i < sRows.length; i++) {
        var key = String(sRows[i][0] || '').trim();
        if (key) settingsKv[key] = sRows[i][1];
      }
    }

    // Read ActiveShift
    var activeSheet = ss.getSheetByName(SHEET_ACTIVE);
    var activeShift = null;
    if (activeSheet && activeSheet.getLastRow() > 1) {
      var rawActive = String(activeSheet.getRange(2, 1).getValue() || '').trim();
      if (rawActive) {
        try {
          activeShift = JSON.parse(rawActive);
        } catch (err) {
          activeShift = null;
        }
      }
    }

    // Read WorkLogs
    var logsSheet = ss.getSheetByName(SHEET_WORKLOGS);
    var logs = [];
    if (logsSheet && logsSheet.getLastRow() > 1) {
      var lRows = logsSheet.getRange(2, 1, logsSheet.getLastRow() - 1, 10).getValues();
      for (var j = 0; j < lRows.length; j++) {
        var row = lRows[j];
        var clockIn = String(row[2] || '').trim();
        var clockOut = String(row[3] || '').trim();
        if (!clockIn || !clockOut) continue;

        var breaks = [];
        try {
          var parsedBreaks = JSON.parse(String(row[9] || '[]'));
          if (Array.isArray(parsedBreaks)) breaks = parsedBreaks;
        } catch (err2) {
          breaks = [];
        }

        logs.push({
          id: String(row[0] || ''),
          date: String(row[1] || ''),
          clockIn: clockIn,
          clockOut: clockOut,
          totalBreakMinutes: Number(row[4] || 0),
          netWorkMinutes: Number(row[5] || 0),
          hourlyRate: Number(row[6] || 0),
          dailyPay: Number(row[7] || 0),
          note: String(row[8] || ''),
          breaks: breaks,
        });
      }
    }

    return jsonResponse({
      ok: true,
      hasData: Object.keys(settingsKv).length > 0 || logs.length > 0 || activeShift !== null,
      settingsKv: settingsKv,
      activeShift: activeShift,
      logs: logs,
      syncedAt: new Date().toISOString(),
    });
  } catch (err) {
    return jsonResponse({ ok: false, error: String(err) });
  }
}

function doPost(e) {
  var lock = LockService.getScriptLock();
  try {
    lock.waitLock(15000);
    var body = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    if (!isAuthorized(body.token)) {
      return jsonResponse({ ok: false, error: 'รหัสลับ (Secret Token) ไม่ถูกต้อง' });
    }

    var ss = SpreadsheetApp.getActiveSpreadsheet();

    // 1. Write Settings
    var settingsHeaders = ['Key', 'Value', 'Description'];
    var settingsSheet = getOrCreateSheet(ss, SHEET_SETTINGS, settingsHeaders);
    settingsSheet.clearContents();
    settingsSheet.getRange(1, 1, 1, 3).setValues([settingsHeaders]).setFontWeight('bold');
    var s = body.settings || {};
    var sso = s.socialSecurity || {};
    var tax = s.tax || {};
    var settingsRows = [
      ['hourlyRate', Number(s.hourlyRate || 47), 'ค่าจ้างต่อชั่วโมง (บาท)'],
      ['cycleStartDay', Number(s.cycleStartDay || 21), 'วันเริ่มรอบตัดเงินเดือน (1-31)'],
      ['socialSecurity.enabled', Boolean(sso.enabled), 'เปิดใช้หักประกันสังคม'],
      ['socialSecurity.mode', String(sso.mode || 'percent'), 'รูปแบบประกันสังคม (percent/fixed)'],
      ['socialSecurity.value', Number(sso.value || 0), 'อัตราหรือยอดประกันสังคม'],
      ['socialSecurity.cap', Number(sso.cap || 0), 'เพดานประกันสังคมสูงสุด (บาท)'],
      ['tax.enabled', Boolean(tax.enabled), 'เปิดใช้หักภาษี'],
      ['tax.mode', String(tax.mode || 'percent'), 'รูปแบบภาษี (percent/fixed)'],
      ['tax.value', Number(tax.value || 0), 'อัตราหรือยอดภาษี'],
    ];
    settingsSheet.getRange(2, 1, settingsRows.length, 3).setValues(settingsRows);

    // 2. Write ActiveShift
    var activeHeaders = ['activeShiftJson', 'updatedAt'];
    var activeSheet = getOrCreateSheet(ss, SHEET_ACTIVE, activeHeaders);
    activeSheet.clearContents();
    activeSheet.getRange(1, 1, 1, 2).setValues([activeHeaders]).setFontWeight('bold');
    activeSheet
      .getRange(2, 1, 1, 2)
      .setValues([[body.activeShift ? JSON.stringify(body.activeShift) : '', new Date().toISOString()]]);

    // 3. Write WorkLogs
    var logHeaders = [
      'id',
      'date',
      'clockIn',
      'clockOut',
      'totalBreakMinutes',
      'netWorkMinutes',
      'hourlyRate',
      'dailyPay',
      'note',
      'breaksJson',
    ];
    var logsSheet = getOrCreateSheet(ss, SHEET_WORKLOGS, logHeaders);
    logsSheet.clearContents();
    logsSheet.getRange(1, 1, 1, logHeaders.length).setValues([logHeaders]).setFontWeight('bold');
    var logs = Array.isArray(body.logs) ? body.logs : [];
    if (logs.length > 0) {
      var logRows = logs.map(function (l) {
        return [
          String(l.id || ''),
          String(l.date || ''),
          String(l.clockIn || ''),
          String(l.clockOut || ''),
          Number(l.totalBreakMinutes || 0),
          Number(l.netWorkMinutes || 0),
          Number(l.hourlyRate || 0),
          Number(l.dailyPay || 0),
          String(l.note || ''),
          JSON.stringify(l.breaks || []),
        ];
      });
      logsSheet.getRange(2, 1, logRows.length, logHeaders.length).setValues(logRows);
    }

    // 4. Write PayrollSummary
    var sumHeaders = [
      'cycleKey',
      'cycleLabel',
      'startDate',
      'endDate',
      'workDays',
      'shiftCount',
      'totalHours',
      'grossPay',
      'socialSecurity',
      'tax',
      'totalDeductions',
      'netPay',
    ];
    var sumSheet = getOrCreateSheet(ss, SHEET_PAYROLL, sumHeaders);
    sumSheet.clearContents();
    sumSheet.getRange(1, 1, 1, sumHeaders.length).setValues([sumHeaders]).setFontWeight('bold');
    var summaries = Array.isArray(body.summaries) ? body.summaries : [];
    if (summaries.length > 0) {
      var sumRows = summaries.map(function (item) {
        return [
          String(item.cycleKey || ''),
          String(item.cycleLabel || ''),
          String(item.startDate || ''),
          String(item.endDate || ''),
          Number(item.workDays || 0),
          Number(item.shiftCount || 0),
          Number(item.totalHours || 0),
          Number(item.grossPay || 0),
          Number(item.socialSecurity || 0),
          Number(item.tax || 0),
          Number(item.totalDeductions || 0),
          Number(item.netPay || 0),
        ];
      });
      sumSheet.getRange(2, 1, sumRows.length, sumHeaders.length).setValues(sumRows);
    }

    return jsonResponse({ ok: true, syncedAt: new Date().toISOString() });
  } catch (err) {
    return jsonResponse({ ok: false, error: String(err) });
  } finally {
    try {
      lock.releaseLock();
    } catch (e2) {
      // ignore
    }
  }
}
