import {
  DEFAULT_SETTINGS,
  type ActiveShift,
  type CompletedBreakInterval,
  type DeductionMode,
  type PayrollSettings,
  type PayrollSummary,
  type WorkLog,
} from '../types/payroll';
import type { CalendarEntry, CalendarEntryCategory, PersistedCalendarState } from '../types/calendar';
import type {
  FinanceCategory,
  FinanceTransaction,
  MonthlyFinanceSummary,
  PersistedFinanceState,
} from '../types/finance';
import { loadCalendarState, saveCalendarState } from './calendarStorage';
import { listMonthlyFinanceSummaries, loadFinanceState, saveFinanceState } from './finance';
import {
  calculatePayrollSummary,
  listRelevantCycles,
  recalculateWorkLog,
  toLocalDateKey,
} from './payroll';
import { loadPersistedState, savePersistedState } from './storage';

export interface SheetsSyncConfig {
  webAppUrl: string;
  token: string;
  autoSync: boolean;
  lastSyncedAt: string | null;
}

const SHEETS_CONFIG_KEY = 'webbyrin:sheets-config:v1';

const VALID_CAL_CATEGORIES: ReadonlySet<string> = new Set([
  'work',
  'meeting',
  'personal',
  'urgent',
]);

const VALID_FINANCE_CATEGORIES: ReadonlySet<string> = new Set([
  'food',
  'transport',
  'housing',
  'shopping',
  'health',
  'other_expense',
  'salary',
  'freelance',
  'bonus',
  'other_income',
]);

export function loadSheetsConfig(): SheetsSyncConfig {
  const envUrl = (import.meta.env.VITE_SHEETS_WEBAPP_URL as string | undefined)?.trim() ?? '';
  const envToken = (import.meta.env.VITE_SHEETS_TOKEN as string | undefined)?.trim() ?? '';

  if (typeof window === 'undefined') {
    return { webAppUrl: envUrl, token: envToken, autoSync: true, lastSyncedAt: null };
  }

  try {
    const raw = window.localStorage.getItem(SHEETS_CONFIG_KEY);
    if (!raw) {
      return { webAppUrl: envUrl, token: envToken, autoSync: true, lastSyncedAt: null };
    }
    const parsed = JSON.parse(raw) as Partial<SheetsSyncConfig>;
    return {
      webAppUrl:
        typeof parsed.webAppUrl === 'string' && parsed.webAppUrl.trim()
          ? parsed.webAppUrl.trim()
          : envUrl,
      token: typeof parsed.token === 'string' ? parsed.token : envToken,
      autoSync: parsed.autoSync ?? true,
      lastSyncedAt: parsed.lastSyncedAt ?? null,
    };
  } catch {
    return { webAppUrl: envUrl, token: envToken, autoSync: true, lastSyncedAt: null };
  }
}

export function saveSheetsConfig(config: SheetsSyncConfig): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(SHEETS_CONFIG_KEY, JSON.stringify(config));
  } catch {
    // ignore storage errors
  }
}

function parseBool(val: unknown, fallback: boolean): boolean {
  if (typeof val === 'boolean') return val;
  if (typeof val === 'string') {
    const n = val.trim().toLowerCase();
    if (n === 'true' || n === '1') return true;
    if (n === 'false' || n === '0') return false;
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

function parseSettingsKv(kv: Record<string, unknown> | undefined): PayrollSettings {
  const settings: PayrollSettings = structuredClone(DEFAULT_SETTINGS);
  if (!kv) return settings;

  settings.hourlyRate = Math.max(0, parseNum(kv['hourlyRate'], settings.hourlyRate));
  settings.cycleStartDay = Math.min(
    31,
    Math.max(1, Math.floor(parseNum(kv['cycleStartDay'], settings.cycleStartDay))),
  );
  settings.socialSecurity = {
    enabled: parseBool(kv['socialSecurity.enabled'], settings.socialSecurity.enabled),
    mode: parseMode(kv['socialSecurity.mode'], settings.socialSecurity.mode),
    value: Math.max(0, parseNum(kv['socialSecurity.value'], settings.socialSecurity.value)),
    cap:
      Math.max(0, parseNum(kv['socialSecurity.cap'], settings.socialSecurity.cap ?? 0)) ||
      undefined,
  };
  settings.tax = {
    enabled: parseBool(kv['tax.enabled'], settings.tax.enabled),
    mode: parseMode(kv['tax.mode'], settings.tax.mode),
    value: Math.max(0, parseNum(kv['tax.value'], settings.tax.value)),
  };
  return settings;
}

export function normalizeSheetDateKey(val: unknown): string {
  if (!val) return '';
  const str = String(val).trim();
  if (!str) return '';
  if (/^\d{4}-\d{2}-\d{2}$/.test(str)) return str;
  const parsed = new Date(str);
  if (Number.isNaN(parsed.getTime())) return '';
  return toLocalDateKey(parsed);
}

export function normalizeSheetTimeHHMM(val: unknown): string | undefined {
  if (!val) return undefined;
  const str = String(val).trim();
  if (!str) return undefined;
  if (/^\d{2}:\d{2}$/.test(str)) return str;
  const match = /\b(\d{2}:\d{2}):\d{2}\b/.exec(str);
  if (match) return match[1];
  const parsed = new Date(str);
  if (Number.isNaN(parsed.getTime())) return undefined;
  const hh = String(parsed.getHours()).padStart(2, '0');
  const mm = String(parsed.getMinutes()).padStart(2, '0');
  return `${hh}:${mm}`;
}

function parseCalendarEntries(raw: unknown): CalendarEntry[] {
  if (!Array.isArray(raw)) return [];
  const entries: CalendarEntry[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const row = item as Partial<CalendarEntry>;
    const dateKey = normalizeSheetDateKey(row.date);
    if (!dateKey || !row.text) continue;
    const cat =
      typeof row.category === 'string' && VALID_CAL_CATEGORIES.has(row.category)
        ? (row.category as CalendarEntryCategory)
        : 'work';
    entries.push({
      id:
        row.id && String(row.id).trim()
          ? String(row.id).trim()
          : `cal-gs-${Date.now()}-${entries.length}`,
      date: dateKey,
      time: normalizeSheetTimeHHMM(row.time),
      category: cat,
      text: String(row.text).trim(),
      done: Boolean(row.done),
      createdAt: row.createdAt ? String(row.createdAt) : new Date().toISOString(),
    });
  }
  return entries;
}

function parseFinanceTransactions(raw: unknown): FinanceTransaction[] {
  if (!Array.isArray(raw)) return [];
  const list: FinanceTransaction[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const row = item as Partial<FinanceTransaction>;
    const type = row.type === 'income' || row.type === 'expense' ? row.type : null;
    const amount = Number(row.amount);
    const dateKey = normalizeSheetDateKey(row.date);
    if (!type || !dateKey || !Number.isFinite(amount) || amount <= 0) continue;
    const fallbackCat: FinanceCategory = type === 'income' ? 'other_income' : 'other_expense';
    const category =
      typeof row.category === 'string' && VALID_FINANCE_CATEGORIES.has(row.category)
        ? (row.category as FinanceCategory)
        : fallbackCat;
    list.push({
      id:
        row.id && String(row.id).trim()
          ? String(row.id).trim()
          : `tx-gs-${Date.now()}-${list.length}`,
      type,
      amount,
      category,
      date: dateKey,
      note: row.note ? String(row.note) : '',
      createdAt: row.createdAt ? String(row.createdAt) : new Date().toISOString(),
    });
  }
  return list;
}

async function postToSheetsEndpoint(
  config: SheetsSyncConfig,
  body: Record<string, unknown>,
): Promise<{ syncedAt: string }> {
  const baseUrl = config.webAppUrl.trim();
  if (!baseUrl) {
    throw new Error('กรุณากรอก URL ของ Google Apps Script ก่อนบันทึกข้อมูล');
  }

  let response: Response;
  try {
    response = await fetch(baseUrl, {
      method: 'POST',
      redirect: 'follow',
      credentials: 'omit',
      headers: {
        'Content-Type': 'text/plain;charset=utf-8',
      },
      body: JSON.stringify({
        token: config.token.trim(),
        ...body,
      }),
    });
  } catch {
    throw new Error(
      'ส่งข้อมูลขึ้น Google Sheets ไม่ได้ (Failed to fetch) — กรุณาตรวจว่า URL ลงท้ายด้วย /exec และตั้งสิทธิ์ Deploy เป็น "ทุกคน (Anyone)"',
    );
  }

  if (!response.ok) {
    throw new Error(`บันทึกขึ้น Google Sheets ไม่สำเร็จ (HTTP ${response.status})`);
  }

  const data = (await response.json()) as { ok?: boolean; error?: string; syncedAt?: string };
  if (!data.ok) {
    throw new Error(data.error || 'Google Sheets ปฏิเสธการบันทึก');
  }

  return { syncedAt: data.syncedAt ?? new Date().toISOString() };
}

export interface FullSheetsPullResult {
  hasData: boolean;
  hasCalendarData: boolean;
  hasFinanceData: boolean;
  settings: PayrollSettings;
  activeShift: ActiveShift | null;
  logs: WorkLog[];
  calendarEntries: CalendarEntry[];
  calendarShowFestivals: boolean;
  financeTransactions: FinanceTransaction[];
  syncedAt: string;
}

export async function pullFromGoogleSheets(
  config: SheetsSyncConfig,
): Promise<FullSheetsPullResult> {
  const baseUrl = config.webAppUrl.trim();
  if (!baseUrl) {
    throw new Error('กรุณากรอก URL ของ Google Apps Script ก่อนดึงข้อมูล');
  }

  const url = new URL(baseUrl);
  if (config.token.trim()) {
    url.searchParams.set('token', config.token.trim());
  }

  let response: Response;
  try {
    response = await fetch(url.toString(), {
      method: 'GET',
      redirect: 'follow',
      credentials: 'omit',
    });
  } catch {
    throw new Error(
      'เชื่อมต่อ Google Sheets ไม่ได้ (Failed to fetch) — กรุณาตรวจว่า URL ลงท้ายด้วย /exec และตั้งสิทธิ์ Deploy เป็น "ทุกคน (Anyone)"',
    );
  }
  if (!response.ok) {
    throw new Error(`เชื่อมต่อ Google Sheets ไม่สำเร็จ (HTTP ${response.status})`);
  }

  const data = (await response.json()) as {
    ok?: boolean;
    error?: string;
    hasData?: boolean;
    hasCalendarData?: boolean;
    hasFinanceData?: boolean;
    settingsKv?: Record<string, unknown>;
    activeShift?: ActiveShift | null;
    logs?: Array<Partial<WorkLog>>;
    calendarEntries?: unknown;
    financeTransactions?: unknown;
    syncedAt?: string;
  };

  if (!data.ok) {
    throw new Error(data.error || 'Google Sheets ตอบกลับผิดพลาด');
  }

  const settings = parseSettingsKv(data.settingsKv);
  const rawLogs = Array.isArray(data.logs) ? data.logs : [];
  const logs: WorkLog[] = [];

  for (const row of rawLogs) {
    if (!row.clockIn || !row.clockOut) continue;
    const breaks: CompletedBreakInterval[] = Array.isArray(row.breaks)
      ? row.breaks.filter(
          (b): b is CompletedBreakInterval =>
            typeof b?.start === 'string' && typeof b?.end === 'string',
        )
      : [];

    logs.push(
      recalculateWorkLog({
        id:
          row.id && String(row.id).trim()
            ? String(row.id).trim()
            : `gs-${Date.now()}-${logs.length}`,
        clockIn: String(row.clockIn),
        clockOut: String(row.clockOut),
        breaks,
        hourlyRate: Math.max(0, parseNum(row.hourlyRate, settings.hourlyRate)),
        note: row.note ? String(row.note) : '',
      }),
    );
  }

  const calendarEntries = parseCalendarEntries(data.calendarEntries);
  const financeTransactions = parseFinanceTransactions(data.financeTransactions);
  const calendarShowFestivals = parseBool(data.settingsKv?.['calendar.showFestivals'], true);

  return {
    hasData: Boolean(data.hasData),
    hasCalendarData: Boolean(data.hasCalendarData ?? calendarEntries.length > 0),
    hasFinanceData: Boolean(data.hasFinanceData ?? financeTransactions.length > 0),
    settings,
    activeShift: data.activeShift ?? null,
    logs,
    calendarEntries,
    calendarShowFestivals,
    financeTransactions,
    syncedAt: data.syncedAt ?? new Date().toISOString(),
  };
}

export async function pushToGoogleSheets(
  config: SheetsSyncConfig,
  payload: {
    settings: PayrollSettings;
    activeShift: ActiveShift | null;
    logs: ReadonlyArray<WorkLog>;
    summaries: ReadonlyArray<PayrollSummary>;
  },
): Promise<{ syncedAt: string }> {
  return postToSheetsEndpoint(config, {
    settings: payload.settings,
    activeShift: payload.activeShift,
    logs: payload.logs,
    summaries: payload.summaries.map((s) => ({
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
    })),
  });
}

export async function pushCalendarToGoogleSheets(
  config: SheetsSyncConfig,
  calendarState: PersistedCalendarState,
): Promise<{ syncedAt: string }> {
  return postToSheetsEndpoint(config, {
    calendarEntries: calendarState.entries,
    calendarShowFestivals: calendarState.showFestivals,
  });
}

export async function pushFinanceToGoogleSheets(
  config: SheetsSyncConfig,
  financeState: PersistedFinanceState,
  monthlySummaries: ReadonlyArray<MonthlyFinanceSummary>,
): Promise<{ syncedAt: string }> {
  return postToSheetsEndpoint(config, {
    financeTransactions: financeState.transactions,
    financeMonthlySummaries: monthlySummaries.map((m) => ({
      monthKey: m.monthKey,
      totalIncome: m.totalIncome,
      totalExpense: m.totalExpense,
      netBalance: m.netBalance,
      savingsRate: m.savingsRate,
      transactionCount: m.transactionCount,
    })),
  });
}

export async function pushAllAppsToGoogleSheets(
  config: SheetsSyncConfig,
): Promise<{ syncedAt: string }> {
  const timeState = loadPersistedState();
  const calendarState = loadCalendarState();
  const financeState = loadFinanceState();

  const todayKey = toLocalDateKey(new Date());
  const cycles = listRelevantCycles(timeState.logs, timeState.settings.cycleStartDay, todayKey);
  const payrollSummaries = cycles.map((c) =>
    calculatePayrollSummary(timeState.logs, c, timeState.settings),
  );
  const financeMonthlySummaries = listMonthlyFinanceSummaries(
    financeState.transactions,
    todayKey.slice(0, 7),
  );

  const res = await postToSheetsEndpoint(config, {
    settings: timeState.settings,
    activeShift: timeState.activeShift,
    logs: timeState.logs,
    summaries: payrollSummaries.map((s) => ({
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
    })),
    calendarEntries: calendarState.entries,
    calendarShowFestivals: calendarState.showFestivals,
    financeTransactions: financeState.transactions,
    financeMonthlySummaries: financeMonthlySummaries.map((m) => ({
      monthKey: m.monthKey,
      totalIncome: m.totalIncome,
      totalExpense: m.totalExpense,
      netBalance: m.netBalance,
      savingsRate: m.savingsRate,
      transactionCount: m.transactionCount,
    })),
  });

  saveSheetsConfig({ ...config, lastSyncedAt: res.syncedAt });
  return res;
}

export async function pullAllAppsFromGoogleSheets(
  config: SheetsSyncConfig,
): Promise<FullSheetsPullResult> {
  const res = await pullFromGoogleSheets(config);

  if (res.hasData) {
    const prevTime = loadPersistedState();
    savePersistedState({
      ...prevTime,
      settings: res.settings,
      activeShift: res.activeShift,
      logs: res.logs,
    });
  }

  if (res.hasCalendarData) {
    saveCalendarState({
      version: 1,
      entries: res.calendarEntries,
      showFestivals: res.calendarShowFestivals,
    });
  }

  if (res.hasFinanceData) {
    saveFinanceState({
      version: 1,
      transactions: res.financeTransactions,
    });
  }

  saveSheetsConfig({ ...config, lastSyncedAt: res.syncedAt });
  return res;
}
