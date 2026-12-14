import {
  DEFAULT_SETTINGS,
  type PersistedAppState,
  type PayrollSettings,
  type WorkLog,
} from '../types/payroll';
import { recalculateWorkLog } from './payroll';

const STORAGE_KEY = 'webbyrin:time-payroll:v1';

let memoryCache: PersistedAppState | null = null;

export function createInitialState(): PersistedAppState {
  return {
    version: 1,
    settings: structuredClone(DEFAULT_SETTINGS),
    activeShift: null,
    logs: [],
    lastExportedAt: null,
  };
}

export function loadPersistedState(): PersistedAppState {
  if (memoryCache) return memoryCache;
  if (typeof window === 'undefined') return createInitialState();

  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      memoryCache = createInitialState();
      return memoryCache;
    }
    const parsed = JSON.parse(raw) as Partial<PersistedAppState>;
    const state: PersistedAppState = {
      version: 1,
      settings: {
        ...DEFAULT_SETTINGS,
        ...(parsed.settings ?? {}),
        socialSecurity: {
          ...DEFAULT_SETTINGS.socialSecurity,
          ...(parsed.settings?.socialSecurity ?? {}),
        },
        tax: {
          ...DEFAULT_SETTINGS.tax,
          ...(parsed.settings?.tax ?? {}),
        },
      },
      activeShift: parsed.activeShift ?? null,
      logs: Array.isArray(parsed.logs) ? parsed.logs : [],
      lastExportedAt: parsed.lastExportedAt ?? null,
    };
    memoryCache = state;
    return state;
  } catch {
    memoryCache = createInitialState();
    return memoryCache;
  }
}

export function savePersistedState(state: PersistedAppState): void {
  memoryCache = state;
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota or private-mode write failures
  }
}

export function createSampleWorkLogs(settings: PayrollSettings): WorkLog[] {
  const now = new Date();
  const sampleOffsets = [10, 9, 8, 6, 5, 3, 2, 1];
  const notes = [
    'กะเช้าปกติ',
    'เคลียร์งานประจำวัน',
    'ช่วยตรวจสต็อก',
    'กะบ่าย',
    'งานเร่งช่วงบ่าย',
    'กะปกติ',
    'สรุปรายงานสัปดาห์',
    'กะปกติ ไม่มีปัญหา',
  ];

  return sampleOffsets.map((daysAgo, index) => {
    const base = new Date(now.getFullYear(), now.getMonth(), now.getDate() - daysAgo);
    const clockIn = new Date(base.getFullYear(), base.getMonth(), base.getDate(), 9, index % 2 === 0 ? 0 : 15, 0);
    const breakStart = new Date(base.getFullYear(), base.getMonth(), base.getDate(), 12, 0, 0);
    const breakEnd = new Date(base.getFullYear(), base.getMonth(), base.getDate(), 13, 0, 0);
    const clockOut = new Date(
      base.getFullYear(),
      base.getMonth(),
      base.getDate(),
      18,
      index % 3 === 0 ? 30 : 0,
      0,
    );

    return recalculateWorkLog({
      id: `sample-${daysAgo}-${index}`,
      clockIn: clockIn.toISOString(),
      clockOut: clockOut.toISOString(),
      breaks: [{ start: breakStart.toISOString(), end: breakEnd.toISOString() }],
      hourlyRate: settings.hourlyRate,
      note: notes[index] ?? '',
    });
  });
}
