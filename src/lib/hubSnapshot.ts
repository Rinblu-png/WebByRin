import { useEffect, useMemo, useRef, useState } from 'react';
import { loadCalendarState } from './calendarStorage';
import { calculateMonthlyFinanceSummary, loadFinanceState } from './finance';
import {
  calculatePayrollSummary,
  calculateShiftDurationsMs,
  getCycleForDate,
  toLocalDateKey,
} from './payroll';
import {
  loadSheetsConfig,
  pullAllAppsFromGoogleSheets,
  type SheetsSyncConfig,
} from './sheets';
import { loadPersistedState } from './storage';
import { getThaiHolidaysForYear } from './thaiHolidays';
import type { CalendarEntry, PersistedCalendarState, ThaiHoliday } from '../types/calendar';
import type { MonthlyFinanceSummary, PersistedFinanceState } from '../types/finance';
import type { ActiveShift, PayrollCycle, PayrollSummary, PersistedAppState } from '../types/payroll';

export interface UpcomingHolidayInfo {
  holiday: ThaiHoliday;
  daysUntil: number;
}

export interface CalendarHubSnapshot {
  todayEntries: CalendarEntry[];
  monthEntryCount: number;
  monthDoneCount: number;
  upcomingHoliday: UpcomingHolidayInfo | null;
}

export interface TimeAppSnapshot {
  activeShift: ActiveShift | null;
  activeWorkMs: number;
  activeBreakMs: number;
  todayCompletedMinutes: number;
  todayCompletedPay: number;
  todayLogCount: number;
  totalLogCount: number;
  currentCycle: PayrollCycle;
  currentSummary: PayrollSummary;
  sheetsConfig: SheetsSyncConfig;
  lastExportedAt: string | null;
  calendar: CalendarHubSnapshot;
  finance: MonthlyFinanceSummary;
}

function findNextHoliday(todayKey: string, includeFestivals: boolean): UpcomingHolidayInfo | null {
  const [y, m, d] = todayKey.split('-').map(Number);
  const todayUtc = Date.UTC(y, m - 1, d);
  const candidates: ThaiHoliday[] = [];

  for (const year of [y, y + 1]) {
    const yearMap = getThaiHolidaysForYear(year);
    for (const list of yearMap.values()) {
      for (const h of list) {
        if (!includeFestivals && h.kind === 'festival') continue;
        if (h.date >= todayKey) {
          candidates.push(h);
        }
      }
    }
  }

  if (candidates.length === 0) return null;
  candidates.sort((a, b) => a.date.localeCompare(b.date));
  const next = candidates[0];
  const [ny, nm, nd] = next.date.split('-').map(Number);
  const nextUtc = Date.UTC(ny, nm - 1, nd);
  const daysUntil = Math.max(0, Math.round((nextUtc - todayUtc) / 86_400_000));

  return { holiday: next, daysUntil };
}

export function useTimeAppSnapshot(): TimeAppSnapshot {
  const [persisted, setPersisted] = useState<PersistedAppState>(() => loadPersistedState());
  const [calendarState, setCalendarState] = useState<PersistedCalendarState>(() =>
    loadCalendarState(),
  );
  const [financeState, setFinanceState] = useState<PersistedFinanceState>(() =>
    loadFinanceState(),
  );
  const [sheetsConfig, setSheetsConfig] = useState<SheetsSyncConfig>(() => loadSheetsConfig());
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const hasAutoPulledRef = useRef(false);

  const hasActiveShift = persisted.activeShift !== null;

  // Automatically hydrate all 3 apps from Google Sheets when opening the Hub
  useEffect(() => {
    if (hasAutoPulledRef.current) return;
    const cfg = loadSheetsConfig();
    if (!cfg.webAppUrl.trim()) return;
    hasAutoPulledRef.current = true;

    let cancelled = false;
    pullAllAppsFromGoogleSheets(cfg)
      .then(() => {
        if (cancelled) return;
        setPersisted(loadPersistedState());
        setCalendarState(loadCalendarState());
        setFinanceState(loadFinanceState());
        setSheetsConfig(loadSheetsConfig());
      })
      .catch(() => {
        // Keep local cache if offline
      });

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!hasActiveShift) return;
    setNowMs(Date.now());
    const interval = window.setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => window.clearInterval(interval);
  }, [hasActiveShift]);

  useEffect(() => {
    const onStorage = () => {
      setPersisted(loadPersistedState());
      setCalendarState(loadCalendarState());
      setFinanceState(loadFinanceState());
      setSheetsConfig(loadSheetsConfig());
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  return useMemo<TimeAppSnapshot>(() => {
    const todayDateKey = toLocalDateKey(new Date(nowMs));
    const currentCycle = getCycleForDate(todayDateKey, persisted.settings.cycleStartDay);
    const currentSummary = calculatePayrollSummary(persisted.logs, currentCycle, persisted.settings);

    let todayCompletedMinutes = 0;
    let todayCompletedPay = 0;
    let todayLogCount = 0;

    for (const log of persisted.logs) {
      if (log.date === todayDateKey) {
        todayCompletedMinutes += log.netWorkMinutes;
        todayCompletedPay += log.dailyPay;
        todayLogCount += 1;
      }
    }

    let activeWorkMs = 0;
    let activeBreakMs = 0;
    if (persisted.activeShift) {
      const durations = calculateShiftDurationsMs(
        persisted.activeShift.clockIn,
        new Date(nowMs).toISOString(),
        persisted.activeShift.breaks,
      );
      activeWorkMs = durations.netWorkMs;
      activeBreakMs = durations.totalBreakMs;
    }

    const monthPrefix = todayDateKey.slice(0, 8); // YYYY-MM-
    const todayEntries: CalendarEntry[] = [];
    let monthEntryCount = 0;
    let monthDoneCount = 0;

    for (const entry of calendarState.entries) {
      if (entry.date === todayDateKey) {
        todayEntries.push(entry);
      }
      if (entry.date.startsWith(monthPrefix)) {
        monthEntryCount += 1;
        if (entry.done) monthDoneCount += 1;
      }
    }

    todayEntries.sort((a, b) => {
      if (a.time && b.time) return a.time.localeCompare(b.time);
      if (a.time) return -1;
      if (b.time) return 1;
      return a.createdAt.localeCompare(b.createdAt);
    });

    const upcomingHoliday = findNextHoliday(todayDateKey, calendarState.showFestivals);
    const finance = calculateMonthlyFinanceSummary(
      financeState.transactions,
      todayDateKey.slice(0, 7),
    );

    return {
      activeShift: persisted.activeShift,
      activeWorkMs,
      activeBreakMs,
      todayCompletedMinutes,
      todayCompletedPay,
      todayLogCount,
      totalLogCount: persisted.logs.length,
      currentCycle,
      currentSummary,
      sheetsConfig,
      lastExportedAt: persisted.lastExportedAt,
      calendar: {
        todayEntries,
        monthEntryCount,
        monthDoneCount,
        upcomingHoliday,
      },
      finance,
    };
  }, [persisted, calendarState, financeState, sheetsConfig, nowMs]);
}
