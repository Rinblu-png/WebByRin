import type * as XLSXTypes from 'xlsx';
import {
  DEFAULT_SETTINGS,
  type CompletedBreakInterval,
  type DeductionMode,
  type PayrollSettings,
  type PayrollSummary,
  type WorkLog,
} from '../types/payroll';
import { recalculateWorkLog, round2 } from './payroll';

let xlsxPromise: Promise<typeof XLSXTypes> | null = null;
function getXlsx(): Promise<typeof XLSXTypes> {
  if (!xlsxPromise) {
    xlsxPromise = import('xlsx');
  }
  return xlsxPromise;
}

const SHEET_SETTINGS = 'Settings';
const SHEET_WORKLOGS = 'WorkLogs';
const SHEET_PAYROLL = 'PayrollSummary';

interface SettingsRow {
  Key: string;
  Value: string | number | boolean;
  Description: string;
}

interface WorkLogRow {
  id: string;
  date: string;
  clockIn: string;
  clockOut: string;
  breaksJson: string;
  totalBreakMinutes: number;
  netWorkMinutes: number;
  hourlyRate: number;
  dailyPay: number;
  note: string;
}

interface PayrollSummaryRow {
  cycleKey: string;
  cycleLabel: string;
  startDate: string;
  endDate: string;
  workDays: number;
  shiftCount: number;
  totalHours: number;
  grossPay: number;
  socialSecurity: number;
  tax: number;
  totalDeductions: number;
  netPay: number;
}

export async function buildWorkbook(
  settings: PayrollSettings,
  logs: ReadonlyArray<WorkLog>,
  summaries: ReadonlyArray<PayrollSummary>,
): Promise<XLSXTypes.WorkBook> {
  const XLSX = await getXlsx();
  const wb = XLSX.utils.book_new();

  const settingsRows: SettingsRow[] = [
    { Key: 'hourlyRate', Value: settings.hourlyRate, Description: 'ค่าจ้างต่อชั่วโมง (บาท)' },
    { Key: 'cycleStartDay', Value: settings.cycleStartDay, Description: 'วันเริ่มรอบตัดเงินเดือน (1-31)' },
    { Key: 'socialSecurity.enabled', Value: settings.socialSecurity.enabled, Description: 'เปิดใช้หักประกันสังคม' },
    { Key: 'socialSecurity.mode', Value: settings.socialSecurity.mode, Description: 'รูปแบบประกันสังคม (percent/fixed)' },
    { Key: 'socialSecurity.value', Value: settings.socialSecurity.value, Description: 'อัตราหรือยอดประกันสังคม' },
    { Key: 'socialSecurity.cap', Value: settings.socialSecurity.cap ?? 0, Description: 'เพดานประกันสังคมสูงสุด (บาท, 0 = ไม่จำกัด)' },
    { Key: 'tax.enabled', Value: settings.tax.enabled, Description: 'เปิดใช้หักภาษี' },
    { Key: 'tax.mode', Value: settings.tax.mode, Description: 'รูปแบบภาษี (percent/fixed)' },
    { Key: 'tax.value', Value: settings.tax.value, Description: 'อัตราหรือยอดภาษี' },
  ];

  const workLogRows: WorkLogRow[] = logs
    .toSorted((a, b) => a.clockIn.localeCompare(b.clockIn))
    .map((log) => ({
      id: log.id,
      date: log.date,
      clockIn: log.clockIn,
      clockOut: log.clockOut,
      breaksJson: JSON.stringify(log.breaks),
      totalBreakMinutes: round2(log.totalBreakMinutes),
      netWorkMinutes: round2(log.netWorkMinutes),
      hourlyRate: round2(log.hourlyRate),
      dailyPay: round2(log.dailyPay),
      note: log.note,
    }));

  const summaryRows: PayrollSummaryRow[] = summaries.map((s) => ({
    cycleKey: s.cycle.key,
    cycleLabel: s.cycle.label,
    startDate: s.cycle.startDate,
    endDate: s.cycle.endDate,
    workDays: s.workDays,
    shiftCount: s.shiftCount,
    totalHours: s.totalHours,
    grossPay: s.grossPay,
    socialSecurity: s.socialSecurityDeduction,
    tax: s.taxDeduction,
    totalDeductions: s.totalDeductions,
    netPay: s.netPay,
  }));

  const wsSettings = XLSX.utils.json_to_sheet(settingsRows);
  wsSettings['!cols'] = [{ wch: 26 }, { wch: 16 }, { wch: 40 }];

  const wsLogs = XLSX.utils.json_to_sheet(
    workLogRows.length > 0
      ? workLogRows
      : [
          {
            id: '',
            date: '',
            clockIn: '',
            clockOut: '',
            breaksJson: '[]',
            totalBreakMinutes: 0,
            netWorkMinutes: 0,
            hourlyRate: 0,
            dailyPay: 0,
            note: '',
          },
        ],
  );
  wsLogs['!cols'] = [
    { wch: 18 },
    { wch: 12 },
    { wch: 24 },
    { wch: 24 },
    { wch: 32 },
    { wch: 16 },
    { wch: 16 },
    { wch: 12 },
    { wch: 14 },
    { wch: 28 },
  ];

  const wsPayroll = XLSX.utils.json_to_sheet(
    summaryRows.length > 0
      ? summaryRows
      : [
          {
            cycleKey: '',
            cycleLabel: '',
            startDate: '',
            endDate: '',
            workDays: 0,
            shiftCount: 0,
            totalHours: 0,
            grossPay: 0,
            socialSecurity: 0,
            tax: 0,
            totalDeductions: 0,
            netPay: 0,
          },
        ],
  );
  wsPayroll['!cols'] = [
    { wch: 12 },
    { wch: 30 },
    { wch: 12 },
    { wch: 12 },
    { wch: 10 },
    { wch: 10 },
    { wch: 12 },
    { wch: 14 },
    { wch: 14 },
    { wch: 12 },
    { wch: 14 },
    { wch: 14 },
  ];

  XLSX.utils.book_append_sheet(wb, wsSettings, SHEET_SETTINGS);
  XLSX.utils.book_append_sheet(wb, wsLogs, SHEET_WORKLOGS);
  XLSX.utils.book_append_sheet(wb, wsPayroll, SHEET_PAYROLL);

  return wb;
}

export async function exportToExcelBuffer(
  settings: PayrollSettings,
  logs: ReadonlyArray<WorkLog>,
  summaries: ReadonlyArray<PayrollSummary>,
): Promise<Uint8Array> {
  const XLSX = await getXlsx();
  const wb = await buildWorkbook(settings, logs, summaries);
  const out = XLSX.write(wb, { bookType: 'xlsx', type: 'array' }) as ArrayBuffer;
  return new Uint8Array(out);
}

function parseBool(val: unknown, fallback: boolean): boolean {
  if (typeof val === 'boolean') return val;
  if (typeof val === 'string') {
    const normalized = val.trim().toLowerCase();
    if (normalized === 'true' || normalized === '1') return true;
    if (normalized === 'false' || normalized === '0') return false;
  }
  if (typeof val === 'number') return val !== 0;
  return fallback;
}

function parseNum(val: unknown, fallback: number): number {
  const n = Number(val);
  return Number.isFinite(n) ? n : fallback;
}

function parseMode(val: unknown, fallback: DeductionMode): DeductionMode {
  return val === 'fixed' || val === 'percent' ? val : fallback;
}

export async function parseExcelBuffer(buffer: ArrayBuffer | Uint8Array): Promise<{
  settings: PayrollSettings;
  logs: WorkLog[];
}> {
  const XLSX = await getXlsx();
  const wb = XLSX.read(buffer, { type: 'array' });

  // Parse Settings
  const settings: PayrollSettings = structuredClone(DEFAULT_SETTINGS);
  const wsSettings = wb.Sheets[SHEET_SETTINGS];
  if (wsSettings) {
    const rows = XLSX.utils.sheet_to_json<Partial<SettingsRow>>(wsSettings);
    const kv = new Map<string, unknown>();
    for (const row of rows) {
      if (row.Key) kv.set(String(row.Key).trim(), row.Value);
    }

    settings.hourlyRate = Math.max(0, parseNum(kv.get('hourlyRate'), settings.hourlyRate));
    settings.cycleStartDay = Math.min(
      31,
      Math.max(1, Math.floor(parseNum(kv.get('cycleStartDay'), settings.cycleStartDay))),
    );
    settings.socialSecurity = {
      enabled: parseBool(kv.get('socialSecurity.enabled'), settings.socialSecurity.enabled),
      mode: parseMode(kv.get('socialSecurity.mode'), settings.socialSecurity.mode),
      value: Math.max(0, parseNum(kv.get('socialSecurity.value'), settings.socialSecurity.value)),
      cap: Math.max(0, parseNum(kv.get('socialSecurity.cap'), settings.socialSecurity.cap ?? 0)) || undefined,
    };
    settings.tax = {
      enabled: parseBool(kv.get('tax.enabled'), settings.tax.enabled),
      mode: parseMode(kv.get('tax.mode'), settings.tax.mode),
      value: Math.max(0, parseNum(kv.get('tax.value'), settings.tax.value)),
    };
  }

  // Parse WorkLogs
  const logs: WorkLog[] = [];
  const wsLogs = wb.Sheets[SHEET_WORKLOGS];
  if (wsLogs) {
    const rows = XLSX.utils.sheet_to_json<Partial<WorkLogRow>>(wsLogs);
    for (const row of rows) {
      if (!row.clockIn || !row.clockOut) continue;
      const clockIn = String(row.clockIn).trim();
      const clockOut = String(row.clockOut).trim();
      if (Number.isNaN(new Date(clockIn).getTime()) || Number.isNaN(new Date(clockOut).getTime())) {
        continue;
      }

      let breaks: CompletedBreakInterval[] = [];
      if (row.breaksJson) {
        try {
          const parsed = JSON.parse(String(row.breaksJson));
          if (Array.isArray(parsed)) {
            breaks = parsed.filter(
              (b): b is CompletedBreakInterval =>
                typeof b?.start === 'string' && typeof b?.end === 'string',
            );
          }
        } catch {
          breaks = [];
        }
      }

      const id =
        row.id && String(row.id).trim()
          ? String(row.id).trim()
          : `imp-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

      logs.push(
        recalculateWorkLog({
          id,
          clockIn,
          clockOut,
          breaks,
          hourlyRate: Math.max(0, parseNum(row.hourlyRate, settings.hourlyRate)),
          note: row.note ? String(row.note) : '',
        }),
      );
    }
  }

  if (!wsSettings && !wsLogs) {
    throw new Error('ไม่พบชีต Settings หรือ WorkLogs ในไฟล์ Excel นี้ กรุณาใช้ไฟล์ที่ส่งออกจาก WebByRin');
  }

  return { settings, logs };
}

export async function triggerExcelDownload(
  settings: PayrollSettings,
  logs: ReadonlyArray<WorkLog>,
  summaries: ReadonlyArray<PayrollSummary>,
  filename = 'WebByRin-Payroll-DB.xlsx',
): Promise<void> {
  const bytes = await exportToExcelBuffer(settings, logs, summaries);
  const blob = new Blob([bytes.buffer as ArrayBuffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
