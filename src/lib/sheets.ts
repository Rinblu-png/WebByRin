import {
  DEFAULT_SETTINGS,
  type ActiveShift,
  type CompletedBreakInterval,
  type DeductionMode,
  type PayrollSettings,
  type PayrollSummary,
  type WorkLog,
} from '../types/payroll';
import { recalculateWorkLog } from './payroll';

export interface SheetsSyncConfig {
  webAppUrl: string;
  token: string;
  autoSync: boolean;
  lastSyncedAt: string | null;
}

const SHEETS_CONFIG_KEY = 'webbyrin:sheets-config:v1';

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
      webAppUrl: typeof parsed.webAppUrl === 'string' && parsed.webAppUrl.trim() ? parsed.webAppUrl.trim() : envUrl,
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
    cap: Math.max(0, parseNum(kv['socialSecurity.cap'], settings.socialSecurity.cap ?? 0)) || undefined,
  };
  settings.tax = {
    enabled: parseBool(kv['tax.enabled'], settings.tax.enabled),
    mode: parseMode(kv['tax.mode'], settings.tax.mode),
    value: Math.max(0, parseNum(kv['tax.value'], settings.tax.value)),
  };
  return settings;
}

export async function pullFromGoogleSheets(config: SheetsSyncConfig): Promise<{
  hasData: boolean;
  settings: PayrollSettings;
  activeShift: ActiveShift | null;
  logs: WorkLog[];
  syncedAt: string;
}> {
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
    settingsKv?: Record<string, unknown>;
    activeShift?: ActiveShift | null;
    logs?: Array<Partial<WorkLog>>;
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
        id: row.id && String(row.id).trim() ? String(row.id).trim() : `gs-${Date.now()}-${logs.length}`,
        clockIn: String(row.clockIn),
        clockOut: String(row.clockOut),
        breaks,
        hourlyRate: Math.max(0, parseNum(row.hourlyRate, settings.hourlyRate)),
        note: row.note ? String(row.note) : '',
      }),
    );
  }

  return {
    hasData: Boolean(data.hasData),
    settings,
    activeShift: data.activeShift ?? null,
    logs,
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
  const baseUrl = config.webAppUrl.trim();
  if (!baseUrl) {
    throw new Error('กรุณากรอก URL ของ Google Apps Script ก่อนบันทึกข้อมูล');
  }

  // Use text/plain + credentials:'omit' to avoid CORS preflight and multi-account Google redirects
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
