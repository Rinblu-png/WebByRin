import {
  createContext,
  use,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { loadCalendarState, saveCalendarState } from '../lib/calendarStorage';
import {
  loadSheetsConfig,
  pullFromGoogleSheets,
  pushCalendarToGoogleSheets,
  saveSheetsConfig,
} from '../lib/sheets';
import {
  buildMonthGrid,
  formatMonthKey,
  getMonthHolidays,
  parseMonthKey,
  shiftMonth,
  toDateKey,
} from '../lib/thaiHolidays';
import type {
  CalendarDayCell,
  CalendarEntry,
  CalendarEntryCategory,
  PersistedCalendarState,
  ThaiHoliday,
} from '../types/calendar';

export interface AddEntryInput {
  date: string;
  text: string;
  time?: string;
  category?: CalendarEntryCategory;
}

export interface UpdateEntryInput {
  text?: string;
  time?: string;
  category?: CalendarEntryCategory;
  done?: boolean;
}

interface CalendarContextValue {
  state: {
    year: number;
    month: number;
    selectedDateKey: string;
    entries: CalendarEntry[];
    showFestivals: boolean;
  };
  actions: {
    goToPrevMonth: () => void;
    goToNextMonth: () => void;
    goToToday: () => void;
    selectDate: (dateKey: string) => void;
    addEntry: (input: AddEntryInput) => void;
    updateEntry: (id: string, patch: UpdateEntryInput) => void;
    toggleEntryDone: (id: string) => void;
    deleteEntry: (id: string) => void;
    toggleShowFestivals: () => void;
  };
  meta: {
    todayKey: string;
    monthKey: string;
    days: CalendarDayCell[];
    entriesByDate: Map<string, CalendarEntry[]>;
    monthHolidays: ThaiHoliday[];
    monthEntryCount: number;
    monthDoneCount: number;
  };
}

const CalendarContext = createContext<CalendarContextValue | null>(null);

function createEntryId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `cal-${crypto.randomUUID().slice(0, 8)}`;
  }
  return `cal-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
}

function readInitialMonth(): { year: number; month: number } {
  const now = new Date();
  if (typeof window !== 'undefined') {
    const param = new URLSearchParams(window.location.search).get('month');
    const parsed = parseMonthKey(param);
    if (parsed) return parsed;
  }
  return { year: now.getFullYear(), month: now.getMonth() + 1 };
}

function syncMonthUrl(year: number, month: number): void {
  if (typeof window === 'undefined') return;
  const url = new URL(window.location.href);
  url.pathname = '/calendar';
  url.searchParams.set('month', formatMonthKey(year, month));
  window.history.replaceState({}, '', url);
}

export function CalendarProvider({ children }: { children: ReactNode }) {
  const [todayKey] = useState<string>(() => {
    const now = new Date();
    return toDateKey(now.getFullYear(), now.getMonth() + 1, now.getDate());
  });
  const [viewMonth, setViewMonth] = useState<{ year: number; month: number }>(() =>
    readInitialMonth(),
  );
  const [selectedDateKey, setSelectedDateKey] = useState<string>(() => todayKey);
  const [persisted, setPersisted] = useState<PersistedCalendarState>(() => loadCalendarState());
  const [mutationVersion, setMutationVersion] = useState(0);
  const hasPulledRef = useRef(false);

  useEffect(() => {
    saveCalendarState(persisted);
  }, [persisted]);

  // Initial pull from Google Sheets if configured
  useEffect(() => {
    if (hasPulledRef.current) return;
    const cfg = loadSheetsConfig();
    if (!cfg.webAppUrl.trim()) return;
    hasPulledRef.current = true;

    let cancelled = false;
    pullFromGoogleSheets(cfg)
      .then((res) => {
        if (cancelled || !res.hasCalendarData) return;
        setPersisted({
          version: 1,
          entries: res.calendarEntries,
          showFestivals: res.calendarShowFestivals,
        });
        saveSheetsConfig({ ...cfg, lastSyncedAt: res.syncedAt });
      })
      .catch(() => {
        // Keep local cache silently if offline
      });

    return () => {
      cancelled = true;
    };
  }, []);

  // Debounced auto-push to Google Sheets on mutations
  useEffect(() => {
    if (mutationVersion === 0) return;
    const cfg = loadSheetsConfig();
    if (!cfg.webAppUrl.trim() || !cfg.autoSync) return;

    const timer = window.setTimeout(() => {
      pushCalendarToGoogleSheets(cfg, persisted)
        .then((res) => {
          saveSheetsConfig({ ...cfg, lastSyncedAt: res.syncedAt });
        })
        .catch(() => {
          // Local cache remains intact
        });
    }, 1200);

    return () => window.clearTimeout(timer);
  }, [mutationVersion, persisted]);

  const goToPrevMonth = useCallback(() => {
    setViewMonth((prev) => {
      const next = shiftMonth(prev.year, prev.month, -1);
      syncMonthUrl(next.year, next.month);
      return next;
    });
  }, []);

  const goToNextMonth = useCallback(() => {
    setViewMonth((prev) => {
      const next = shiftMonth(prev.year, prev.month, 1);
      syncMonthUrl(next.year, next.month);
      return next;
    });
  }, []);

  const goToToday = useCallback(() => {
    const now = new Date();
    const next = { year: now.getFullYear(), month: now.getMonth() + 1 };
    setViewMonth(next);
    setSelectedDateKey(toDateKey(next.year, next.month, now.getDate()));
    syncMonthUrl(next.year, next.month);
  }, []);

  const selectDate = useCallback((dateKey: string) => {
    setSelectedDateKey(dateKey);
    const [y, m] = dateKey.split('-').map(Number);
    if (Number.isFinite(y) && Number.isFinite(m)) {
      setViewMonth((prev) => {
        if (prev.year === y && prev.month === m) return prev;
        syncMonthUrl(y, m);
        return { year: y, month: m };
      });
    }
  }, []);

  const addEntry = useCallback((input: AddEntryInput) => {
    const trimmed = input.text.trim();
    if (!trimmed) return;
    const nextEntry: CalendarEntry = {
      id: createEntryId(),
      date: input.date,
      text: trimmed,
      time: input.time?.trim() || undefined,
      category: input.category ?? 'work',
      done: false,
      createdAt: new Date().toISOString(),
    };
    setPersisted((prev) => ({
      ...prev,
      entries: [...prev.entries, nextEntry],
    }));
    setMutationVersion((v) => v + 1);
  }, []);

  const updateEntry = useCallback((id: string, patch: UpdateEntryInput) => {
    setPersisted((prev) => ({
      ...prev,
      entries: prev.entries.map((entry) => {
        if (entry.id !== id) return entry;
        return {
          ...entry,
          text: patch.text !== undefined ? patch.text.trim() || entry.text : entry.text,
          time: patch.time !== undefined ? patch.time.trim() || undefined : entry.time,
          category: patch.category ?? entry.category,
          done: patch.done ?? entry.done,
        };
      }),
    }));
    setMutationVersion((v) => v + 1);
  }, []);

  const toggleEntryDone = useCallback((id: string) => {
    setPersisted((prev) => ({
      ...prev,
      entries: prev.entries.map((entry) =>
        entry.id === id ? { ...entry, done: !entry.done } : entry,
      ),
    }));
    setMutationVersion((v) => v + 1);
  }, []);

  const deleteEntry = useCallback((id: string) => {
    setPersisted((prev) => ({
      ...prev,
      entries: prev.entries.filter((entry) => entry.id !== id),
    }));
    setMutationVersion((v) => v + 1);
  }, []);

  const toggleShowFestivals = useCallback(() => {
    setPersisted((prev) => ({
      ...prev,
      showFestivals: !prev.showFestivals,
    }));
    setMutationVersion((v) => v + 1);
  }, []);

  const monthKey = formatMonthKey(viewMonth.year, viewMonth.month);

  const days = useMemo(
    () => buildMonthGrid(viewMonth.year, viewMonth.month, todayKey, persisted.showFestivals),
    [viewMonth.year, viewMonth.month, todayKey, persisted.showFestivals],
  );

  const monthHolidays = useMemo(
    () => getMonthHolidays(viewMonth.year, viewMonth.month, persisted.showFestivals),
    [viewMonth.year, viewMonth.month, persisted.showFestivals],
  );

  const { entriesByDate, monthEntryCount, monthDoneCount } = useMemo(() => {
    const map = new Map<string, CalendarEntry[]>();
    const prefix = `${monthKey}-`;
    let totalInMonth = 0;
    let doneInMonth = 0;

    for (const entry of persisted.entries) {
      const list = map.get(entry.date);
      if (list) {
        list.push(entry);
      } else {
        map.set(entry.date, [entry]);
      }

      if (entry.date.startsWith(prefix)) {
        totalInMonth += 1;
        if (entry.done) doneInMonth += 1;
      }
    }

    // Sort entries within each day: timed entries first chronologically, then creation order
    for (const list of map.values()) {
      list.sort((a, b) => {
        if (a.time && b.time) return a.time.localeCompare(b.time);
        if (a.time) return -1;
        if (b.time) return 1;
        return a.createdAt.localeCompare(b.createdAt);
      });
    }

    return {
      entriesByDate: map,
      monthEntryCount: totalInMonth,
      monthDoneCount: doneInMonth,
    };
  }, [persisted.entries, monthKey]);

  const value = useMemo<CalendarContextValue>(
    () => ({
      state: {
        year: viewMonth.year,
        month: viewMonth.month,
        selectedDateKey,
        entries: persisted.entries,
        showFestivals: persisted.showFestivals,
      },
      actions: {
        goToPrevMonth,
        goToNextMonth,
        goToToday,
        selectDate,
        addEntry,
        updateEntry,
        toggleEntryDone,
        deleteEntry,
        toggleShowFestivals,
      },
      meta: {
        todayKey,
        monthKey,
        days,
        entriesByDate,
        monthHolidays,
        monthEntryCount,
        monthDoneCount,
      },
    }),
    [
      viewMonth.year,
      viewMonth.month,
      selectedDateKey,
      persisted.entries,
      persisted.showFestivals,
      goToPrevMonth,
      goToNextMonth,
      goToToday,
      selectDate,
      addEntry,
      updateEntry,
      toggleEntryDone,
      deleteEntry,
      toggleShowFestivals,
      todayKey,
      monthKey,
      days,
      entriesByDate,
      monthHolidays,
      monthEntryCount,
      monthDoneCount,
    ],
  );

  return <CalendarContext value={value}>{children}</CalendarContext>;
}

export function useCalendar(): CalendarContextValue {
  const ctx = use(CalendarContext);
  if (!ctx) {
    throw new Error('useCalendar must be used inside CalendarProvider');
  }
  return ctx;
}
