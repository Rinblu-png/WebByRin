import { createInitialCalendarState, loadCalendarState, saveCalendarState } from './calendarStorage';
import { createInitialFinanceState, loadFinanceState, saveFinanceState } from './finance';
import { toLocalDateKey } from './payroll';
import { createInitialState, loadPersistedState, savePersistedState } from './storage';
import type { PersistedCalendarState } from '../types/calendar';
import type { PersistedFinanceState } from '../types/finance';
import type { PersistedAppState } from '../types/payroll';

export interface WebByRinBackupPayload {
  app: 'WebByRin';
  version: 1;
  exportedAt: string;
  data: {
    timePayroll: PersistedAppState;
    calendar: PersistedCalendarState;
    finance: PersistedFinanceState;
  };
}

export interface StorageModuleStats {
  id: 'timePayroll' | 'calendar' | 'finance';
  label: string;
  count: number;
  bytes: number;
}

function estimateBytes(value: unknown): number {
  try {
    return new Blob([JSON.stringify(value)]).size;
  } catch {
    return JSON.stringify(value).length;
  }
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(1)} KB`;
  return `${(kb / 1024).toFixed(2)} MB`;
}

export function getDatabaseStats(): StorageModuleStats[] {
  const timePayroll = loadPersistedState();
  const calendar = loadCalendarState();
  const finance = loadFinanceState();

  return [
    {
      id: 'timePayroll',
      label: 'ลงเวลาทำงาน & เงินเดือน',
      count: timePayroll.logs.length,
      bytes: estimateBytes(timePayroll),
    },
    {
      id: 'calendar',
      label: 'ตารางงานรายเดือน & ปฏิทินไทย',
      count: calendar.entries.length,
      bytes: estimateBytes(calendar),
    },
    {
      id: 'finance',
      label: 'บันทึกรายรับ-รายจ่าย',
      count: finance.transactions.length,
      bytes: estimateBytes(finance),
    },
  ];
}

export function createFullBackupPayload(): WebByRinBackupPayload {
  return {
    app: 'WebByRin',
    version: 1,
    exportedAt: new Date().toISOString(),
    data: {
      timePayroll: loadPersistedState(),
      calendar: loadCalendarState(),
      finance: loadFinanceState(),
    },
  };
}

export function parseFullBackupJson(rawText: string): WebByRinBackupPayload {
  const parsed = JSON.parse(rawText) as Partial<WebByRinBackupPayload>;

  if (!parsed || parsed.app !== 'WebByRin' || !parsed.data || typeof parsed.data !== 'object') {
    throw new Error('ไฟล์สำรองไม่ถูกต้อง — กรุณาเลือกไฟล์ .json ที่ส่งออกจาก WebByRin');
  }

  const data = parsed.data as Partial<WebByRinBackupPayload['data']>;
  const timePayroll =
    data.timePayroll && Array.isArray(data.timePayroll.logs)
      ? data.timePayroll
      : loadPersistedState();
  const calendar =
    data.calendar && Array.isArray(data.calendar.entries)
      ? data.calendar
      : loadCalendarState();
  const finance =
    data.finance && Array.isArray(data.finance.transactions)
      ? data.finance
      : loadFinanceState();

  return {
    app: 'WebByRin',
    version: 1,
    exportedAt: typeof parsed.exportedAt === 'string' ? parsed.exportedAt : new Date().toISOString(),
    data: {
      timePayroll,
      calendar,
      finance,
    },
  };
}

export function applyFullBackupPayload(payload: WebByRinBackupPayload): void {
  savePersistedState(payload.data.timePayroll);
  saveCalendarState(payload.data.calendar);
  saveFinanceState(payload.data.finance);
}

export function triggerJsonBackupDownload(): string {
  const payload = createFullBackupPayload();
  const filename = `WebByRin-Backup-${toLocalDateKey(new Date())}.json`;
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
  return filename;
}

export async function triggerAllAppsExcelDownload(): Promise<string> {
  const XLSX = await import('xlsx');
  const timePayroll = loadPersistedState();
  const calendar = loadCalendarState();
  const finance = loadFinanceState();

  const workbook = XLSX.utils.book_new();

  const workLogsSheet = XLSX.utils.json_to_sheet(
    timePayroll.logs.map((log) => ({
      Date: log.date,
      ClockIn: log.clockIn,
      ClockOut: log.clockOut,
      NetWorkMinutes: log.netWorkMinutes,
      TotalBreakMinutes: log.totalBreakMinutes,
      DailyPay: log.dailyPay,
      Note: log.note,
    })),
  );
  XLSX.utils.book_append_sheet(workbook, workLogsSheet, 'WorkLogs');

  const calendarSheet = XLSX.utils.json_to_sheet(
    calendar.entries.map((entry) => ({
      Date: entry.date,
      Time: entry.time ?? '',
      Category: entry.category,
      Text: entry.text,
      Done: entry.done ? 'Yes' : 'No',
    })),
  );
  XLSX.utils.book_append_sheet(workbook, calendarSheet, 'CalendarEntries');

  const financeSheet = XLSX.utils.json_to_sheet(
    finance.transactions.map((tx) => ({
      Date: tx.date,
      Type: tx.type,
      Category: tx.category,
      Amount: tx.amount,
      Note: tx.note,
    })),
  );
  XLSX.utils.book_append_sheet(workbook, financeSheet, 'FinanceTransactions');

  const filename = `WebByRin-AllData-${toLocalDateKey(new Date())}.xlsx`;
  XLSX.writeFile(workbook, filename);
  return filename;
}

export function resetDatabaseModule(
  target: 'timePayroll' | 'calendar' | 'finance' | 'all',
): void {
  if (target === 'timePayroll' || target === 'all') {
    savePersistedState(createInitialState());
  }
  if (target === 'calendar' || target === 'all') {
    saveCalendarState(createInitialCalendarState());
  }
  if (target === 'finance' || target === 'all') {
    saveFinanceState(createInitialFinanceState());
  }
}
