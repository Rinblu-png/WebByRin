/**
 * WebByRin — Unified Google Sheets Database Backend (Google Apps Script)
 * รองรับครบทั้ง 3 แอป: ลงเวลาทำงาน & เงินเดือน + ตารางงานปฏิทินไทย + บันทึกรายรับ-รายจ่าย
 * พร้อมจัดระเบียบตาราง สีหัวตาราง ตรึงแถวหัว ฟอร์แมตตัวเลข และหน้า Dashboard สรุปรวมอัตโนมัติ
 *
 * วิธีติดตั้ง / อัปเดต:
 * 1. เปิด Google Sheet -> ส่วนขยาย (Extensions) -> Apps Script
 * 2. วางโค้ดนี้แทนที่โค้ดเดิมใน รหัส.gs (Code.gs) แล้วกดบันทึก
 * 3. (ไม่บังคับ) ตั้งค่า SECRET_TOKEN ด้านล่างให้ตรงกับหน้า /settings ของ WebByRin
 * 4. กด "การทำให้ใช้งานได้" (Deploy) -> "จัดการการทำให้ใช้งานได้" (Manage deployments)
 *    -> กดไอคอนดินสอแก้ไข -> เปลี่ยนเวอร์ชันเป็น "เวอร์ชันใหม่ (New version)" -> กด Deploy
 *    (หรือสร้าง New deployment แบบ Web app / Execute as: Me / Access: Anyone)
 */

var SECRET_TOKEN = ''; // เช่น 'rin2026' (ปล่อยว่างได้ถ้าไม่ต้องการใช้รหัสผ่าน)

var SHEET_DASHBOARD = 'Dashboard';
var SHEET_WORKLOGS = 'WorkLogs';
var SHEET_PAYROLL = 'PayrollSummary';
var SHEET_CALENDAR = 'CalendarEntries';
var SHEET_FINANCE = 'FinanceTransactions';
var SHEET_FINANCE_MONTHLY = 'FinanceMonthlySummary';
var SHEET_SETTINGS = 'Settings';
var SHEET_ACTIVE = 'ActiveShift';

var COLOR_HEADER_BG = '#001f4d';
var COLOR_HEADER_FG = '#ffffff';
var COLOR_ZEBRA_BG = '#f4f9ff';
var COLOR_BORDER = '#b3d7ff';

function jsonResponse(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(
    ContentService.MimeType.JSON,
  );
}

function isAuthorized(token) {
  if (!SECRET_TOKEN) return true;
  return String(token || '') === String(SECRET_TOKEN);
}

function getOrCreateSheet(ss, name, tabColor) {
  var sheet = ss.getSheetByName(name);
  if (!sheet) {
    sheet = ss.insertSheet(name);
  }
  if (tabColor) {
    try {
      sheet.setTabColor(tabColor);
    } catch (e) {
      // ignore
    }
  }
  return sheet;
}

function styleTableSheet(sheet, headers, rows, options) {
  options = options || {};
  sheet.clear();

  var colCount = headers.length;
  var headerRange = sheet.getRange(1, 1, 1, colCount);
  headerRange
    .setValues([headers])
    .setBackground(COLOR_HEADER_BG)
    .setFontColor(COLOR_HEADER_FG)
    .setFontWeight('bold')
    .setVerticalAlignment('middle')
    .setHorizontalAlignment('center');
  sheet.setRowHeight(1, 30);
  sheet.setFrozenRows(1);

  if (rows.length > 0) {
    var dataRange = sheet.getRange(2, 1, rows.length, colCount);
    dataRange.setValues(rows).setVerticalAlignment('middle');

    // Alternating subtle ocean tint rows for readability
    var backgrounds = [];
    for (var r = 0; r < rows.length; r++) {
      var bg = r % 2 === 1 ? COLOR_ZEBRA_BG : '#ffffff';
      var rowBg = [];
      for (var c = 0; c < colCount; c++) {
        rowBg.push(bg);
      }
      backgrounds.push(rowBg);
    }
    dataRange.setBackgrounds(backgrounds);
    dataRange.setBorder(true, true, true, true, true, true, COLOR_BORDER, SpreadsheetApp.BorderStyle.SOLID);

    // Optional currency columns (1-based indices)
    if (options.currencyCols && options.currencyCols.length > 0) {
      for (var i = 0; i < options.currencyCols.length; i++) {
        var col = options.currencyCols[i];
        sheet.getRange(2, col, rows.length, 1).setNumberFormat('#,##0.00').setHorizontalAlignment('right');
      }
    }

    // Optional centered columns (1-based indices)
    if (options.centerCols && options.centerCols.length > 0) {
      for (var j = 0; j < options.centerCols.length; j++) {
        var cCol = options.centerCols[j];
        sheet.getRange(2, cCol, rows.length, 1).setHorizontalAlignment('center');
      }
    }
  }

  // Auto-resize columns with comfortable padding
  for (var colIdx = 1; colIdx <= colCount; colIdx++) {
    sheet.autoResizeColumn(colIdx);
    var width = sheet.getColumnWidth(colIdx);
    sheet.setColumnWidth(colIdx, Math.min(340, Math.max(95, width + 18)));
  }
}

function updateDashboardSheet(ss) {
  var sheet = getOrCreateSheet(ss, SHEET_DASHBOARD, '#001f4d');
  var workLogsSheet = ss.getSheetByName(SHEET_WORKLOGS);
  var calendarSheet = ss.getSheetByName(SHEET_CALENDAR);
  var financeSheet = ss.getSheetByName(SHEET_FINANCE);

  var workLogCount = workLogsSheet ? Math.max(0, workLogsSheet.getLastRow() - 1) : 0;
  var calendarCount = calendarSheet ? Math.max(0, calendarSheet.getLastRow() - 1) : 0;
  var financeCount = financeSheet ? Math.max(0, financeSheet.getLastRow() - 1) : 0;

  var totalIncome = 0;
  var totalExpense = 0;
  if (financeSheet && financeSheet.getLastRow() > 1) {
    var finRows = financeSheet.getRange(2, 3, financeSheet.getLastRow() - 1, 3).getValues();
    for (var i = 0; i < finRows.length; i++) {
      var typeCode = String(finRows[i][0] || '');
      var amount = Number(finRows[i][2] || 0);
      if (typeCode === 'income') totalIncome += amount;
      else if (typeCode === 'expense') totalExpense += amount;
    }
  }

  var nowText = Utilities.formatDate(new Date(), 'Asia/Bangkok', 'yyyy-MM-dd HH:mm:ss');
  var headers = ['หมวดข้อมูล (WebByRin)', 'จำนวนรายการ', 'สรุปยอดรวม (บาท)', 'อัปเดตล่าสุด'];
  var rows = [
    ['ลงเวลาทำงาน & เงินเดือน (WorkLogs)', workLogCount, '-', nowText],
    ['ตารางงานรายเดือน (CalendarEntries)', calendarCount, '-', nowText],
    ['รายรับสะสมทั้งหมด (Finance - Income)', financeCount, totalIncome, nowText],
    ['รายจ่ายสะสมทั้งหมด (Finance - Expense)', financeCount, totalExpense, nowText],
    ['ยอดคงเหลือสุทธิสะสม (Net Balance)', financeCount, totalIncome - totalExpense, nowText],
  ];

  styleTableSheet(sheet, headers, rows, { centerCols: [2, 4] });
  sheet.getRange(4, 3, 3, 1).setNumberFormat('#,##0.00').setHorizontalAlignment('right').setFontWeight('bold');
  sheet.getRange(4, 3).setFontColor('#0f766e');
  sheet.getRange(5, 3).setFontColor('#991b1b');
  sheet.getRange(6, 3).setFontColor(totalIncome - totalExpense < 0 ? '#991b1b' : '#001f4d');
}

function formatCellDate(val) {
  if (!val) return '';
  if (Object.prototype.toString.call(val) === '[object Date]' && !isNaN(val.getTime())) {
    return Utilities.formatDate(val, 'Asia/Bangkok', 'yyyy-MM-dd');
  }
  return String(val).trim();
}

function formatCellTime(val) {
  if (!val) return '';
  if (Object.prototype.toString.call(val) === '[object Date]' && !isNaN(val.getTime())) {
    return Utilities.formatDate(val, 'Asia/Bangkok', 'HH:mm');
  }
  return String(val).trim();
}

function doGet(e) {
  try {
    var token = e && e.parameter ? e.parameter.token : '';
    if (!isAuthorized(token)) {
      return jsonResponse({ ok: false, error: 'รหัสลับ (Secret Token) ไม่ถูกต้อง' });
    }

    var ss = SpreadsheetApp.getActiveSpreadsheet();

    // 1. Read Settings
    var settingsSheet = ss.getSheetByName(SHEET_SETTINGS);
    var settingsKv = {};
    if (settingsSheet && settingsSheet.getLastRow() > 1) {
      var sRows = settingsSheet.getRange(2, 1, settingsSheet.getLastRow() - 1, 2).getValues();
      for (var i = 0; i < sRows.length; i++) {
        var key = String(sRows[i][0] || '').trim();
        if (key) settingsKv[key] = sRows[i][1];
      }
    }

    // 2. Read ActiveShift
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

    // 3. Read WorkLogs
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

    // 4. Read CalendarEntries
    var calSheet = ss.getSheetByName(SHEET_CALENDAR);
    var calendarEntries = [];
    if (calSheet && calSheet.getLastRow() > 1) {
      var cRows = calSheet.getRange(2, 1, calSheet.getLastRow() - 1, 7).getValues();
      for (var k = 0; k < cRows.length; k++) {
        var cRow = cRows[k];
        var cDate = formatCellDate(cRow[1]);
        var cText = String(cRow[4] || '').trim();
        if (!cDate || !cText) continue;
        calendarEntries.push({
          id: String(cRow[0] || ''),
          date: cDate,
          time: formatCellTime(cRow[2]) || undefined,
          category: String(cRow[3] || 'work').trim(),
          text: cText,
          done: cRow[5] === true || String(cRow[5]).toLowerCase() === 'true' || String(cRow[5]) === 'เสร็จแล้ว',
          createdAt: String(cRow[6] || new Date().toISOString()),
        });
      }
    }

    // 5. Read FinanceTransactions
    var finSheet = ss.getSheetByName(SHEET_FINANCE);
    var financeTransactions = [];
    if (finSheet && finSheet.getLastRow() > 1) {
      var fRows = finSheet.getRange(2, 1, finSheet.getLastRow() - 1, 7).getValues();
      for (var m = 0; m < fRows.length; m++) {
        var fRow = fRows[m];
        var fDate = formatCellDate(fRow[1]);
        var fType = String(fRow[2] || '').trim();
        var fAmount = Number(fRow[4] || 0);
        if (!fDate || (fType !== 'income' && fType !== 'expense') || !(fAmount > 0)) continue;
        financeTransactions.push({
          id: String(fRow[0] || ''),
          date: fDate,
          type: fType,
          category: String(fRow[3] || (fType === 'income' ? 'other_income' : 'other_expense')).trim(),
          amount: fAmount,
          note: String(fRow[5] || ''),
          createdAt: String(fRow[6] || new Date().toISOString()),
        });
      }
    }

    var hasPayrollData = Object.keys(settingsKv).length > 0 || logs.length > 0 || activeShift !== null;
    var hasCalendarData = calendarEntries.length > 0;
    var hasFinanceData = financeTransactions.length > 0;

    return jsonResponse({
      ok: true,
      hasData: hasPayrollData,
      hasCalendarData: hasCalendarData,
      hasFinanceData: hasFinanceData,
      settingsKv: settingsKv,
      activeShift: activeShift,
      logs: logs,
      calendarEntries: calendarEntries,
      financeTransactions: financeTransactions,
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

    // --- PART A: Time & Payroll (only written if included in payload) ---
    if (body.settings !== undefined) {
      var settingsHeaders = ['Key', 'Value', 'คำอธิบาย'];
      var settingsSheet = getOrCreateSheet(ss, SHEET_SETTINGS, '#003d80');
      var s = body.settings || {};
      var sso = s.socialSecurity || {};
      var tax = s.tax || {};
      var settingsRows = [
        ['hourlyRate', Number(s.hourlyRate || 100), 'ค่าจ้างต่อชั่วโมง (บาท)'],
        ['cycleStartDay', Number(s.cycleStartDay || 26), 'วันเริ่มรอบตัดเงินเดือน (1-31)'],
        ['socialSecurity.enabled', Boolean(sso.enabled), 'เปิดใช้หักประกันสังคม'],
        ['socialSecurity.mode', String(sso.mode || 'percent'), 'รูปแบบประกันสังคม (percent/fixed)'],
        ['socialSecurity.value', Number(sso.value || 0), 'อัตราหรือยอดประกันสังคม'],
        ['socialSecurity.cap', Number(sso.cap || 0), 'เพดานประกันสังคมสูงสุด (บาท)'],
        ['tax.enabled', Boolean(tax.enabled), 'เปิดใช้หักภาษี'],
        ['tax.mode', String(tax.mode || 'percent'), 'รูปแบบภาษี (percent/fixed)'],
        ['tax.value', Number(tax.value || 0), 'อัตราหรือยอดภาษี'],
      ];
      if (body.calendarShowFestivals !== undefined) {
        settingsRows.push([
          'calendar.showFestivals',
          Boolean(body.calendarShowFestivals),
          'แสดงเทศกาลไทยบนปฏิทิน',
        ]);
      }
      styleTableSheet(settingsSheet, settingsHeaders, settingsRows, { centerCols: [2] });
    }

    if (body.activeShift !== undefined) {
      var activeHeaders = ['activeShiftJson', 'updatedAt'];
      var activeSheet = getOrCreateSheet(ss, SHEET_ACTIVE, '#4da6ff');
      styleTableSheet(activeSheet, activeHeaders, [
        [body.activeShift ? JSON.stringify(body.activeShift) : '', new Date().toISOString()],
      ]);
    }

    if (Array.isArray(body.logs)) {
      var logHeaders = [
        'id',
        'วันที่',
        'เวลาเข้างาน',
        'เวลาออกงาน',
        'พักเบรค (นาที)',
        'ทำงานสุทธิ (นาที)',
        'ค่าจ้าง/ชม. (บาท)',
        'รายได้วันนั้น (บาท)',
        'หมายเหตุ',
        'breaksJson',
      ];
      var logsSheet = getOrCreateSheet(ss, SHEET_WORKLOGS, '#0066cc');
      var logRows = body.logs.map(function (l) {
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
      styleTableSheet(logsSheet, logHeaders, logRows, {
        centerCols: [2, 5, 6],
        currencyCols: [7, 8],
      });
    }

    if (Array.isArray(body.summaries)) {
      var sumHeaders = [
        'รอบ (Key)',
        'ชื่อรอบเงินเดือน',
        'วันเริ่มต้น',
        'วันสิ้นสุด',
        'วันทำงาน',
        'จำนวนกะ',
        'ชั่วโมงรวม',
        'รายได้รวม (บาท)',
        'ประกันสังคม (บาท)',
        'ภาษี (บาท)',
        'หักรวม (บาท)',
        'รับสุทธิ (บาท)',
      ];
      var sumSheet = getOrCreateSheet(ss, SHEET_PAYROLL, '#00509e');
      var sumRows = body.summaries.map(function (item) {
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
      styleTableSheet(sumSheet, sumHeaders, sumRows, {
        centerCols: [1, 3, 4, 5, 6, 7],
        currencyCols: [8, 9, 10, 11, 12],
      });
    }

    // --- PART B: Monthly Calendar Entries ---
    if (Array.isArray(body.calendarEntries)) {
      var calHeaders = [
        'id',
        'วันที่',
        'เวลา',
        'หมวดหมู่',
        'รายละเอียดงาน',
        'สถานะ',
        'สร้างเมื่อ',
      ];
      var calSheet = getOrCreateSheet(ss, SHEET_CALENDAR, '#1d4ed8');
      var sortedCal = body.calendarEntries.slice().sort(function (a, b) {
        return String(a.date || '').localeCompare(String(b.date || ''));
      });
      var calRows = sortedCal.map(function (entry) {
        return [
          String(entry.id || ''),
          String(entry.date || ''),
          String(entry.time || ''),
          String(entry.category || 'work'),
          String(entry.text || ''),
          entry.done ? 'เสร็จแล้ว' : 'ยังไม่เสร็จ',
          String(entry.createdAt || ''),
        ];
      });
      styleTableSheet(calSheet, calHeaders, calRows, { centerCols: [2, 3, 4, 6] });
    }

    // --- PART C: Personal Finance Transactions & Monthly Closing Summary ---
    if (Array.isArray(body.financeTransactions)) {
      var finHeaders = [
        'id',
        'วันที่',
        'ประเภท',
        'หมวดหมู่',
        'จำนวนเงิน (บาท)',
        'รายละเอียด',
        'สร้างเมื่อ',
      ];
      var finSheet = getOrCreateSheet(ss, SHEET_FINANCE, '#0f766e');
      var sortedFin = body.financeTransactions.slice().sort(function (a, b) {
        return String(b.date || '').localeCompare(String(a.date || ''));
      });
      var finRows = sortedFin.map(function (tx) {
        return [
          String(tx.id || ''),
          String(tx.date || ''),
          String(tx.type || 'expense'),
          String(tx.category || 'other_expense'),
          Number(tx.amount || 0),
          String(tx.note || ''),
          String(tx.createdAt || ''),
        ];
      });
      styleTableSheet(finSheet, finHeaders, finRows, {
        centerCols: [2, 3, 4],
        currencyCols: [5],
      });

      // Highlight income in teal and expense in crimson for quick visual scanning
      if (finRows.length > 0) {
        var colors = finRows.map(function (r) {
          return [r[2] === 'income' ? '#0f766e' : '#991b1b'];
        });
        finSheet.getRange(2, 5, finRows.length, 1).setFontColors(colors).setFontWeight('bold');
      }
    }

    if (Array.isArray(body.financeMonthlySummaries)) {
      var fmHeaders = [
        'เดือน (YYYY-MM)',
        'รายรับรวม (บาท)',
        'รายจ่ายรวม (บาท)',
        'คงเหลือสุทธิ (บาท)',
        'อัตราการออม (%)',
        'จำนวนรายการ',
      ];
      var fmSheet = getOrCreateSheet(ss, SHEET_FINANCE_MONTHLY, '#115e59');
      var fmRows = body.financeMonthlySummaries.map(function (m) {
        return [
          String(m.monthKey || ''),
          Number(m.totalIncome || 0),
          Number(m.totalExpense || 0),
          Number(m.netBalance || 0),
          m.savingsRate !== null && m.savingsRate !== undefined ? Number(m.savingsRate) : '-',
          Number(m.transactionCount || 0),
        ];
      });
      styleTableSheet(fmSheet, fmHeaders, fmRows, {
        centerCols: [1, 5, 6],
        currencyCols: [2, 3, 4],
      });
    }

    // Refresh Dashboard Overview
    updateDashboardSheet(ss);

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
