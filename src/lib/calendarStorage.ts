import { toLocalDateKey } from './payroll';
import type { CalendarEntry, PersistedCalendarState } from '../types/calendar';

const STORAGE_KEY = 'webbyrin:monthly-calendar:v1';

let memoryCache: PersistedCalendarState | null = null;

function cleanDateKey(raw: string): string {
  const str = raw.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(str)) return str;
  const parsed = new Date(str);
  return Number.isNaN(parsed.getTime()) ? str : toLocalDateKey(parsed);
}

export function createInitialCalendarState(): PersistedCalendarState {
  return {
    version: 1,
    entries: [],
    showFestivals: true,
  };
}

export function loadCalendarState(): PersistedCalendarState {
  if (memoryCache) return memoryCache;
  if (typeof window === 'undefined') return createInitialCalendarState();

  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      memoryCache = createInitialCalendarState();
      return memoryCache;
    }
    const parsed = JSON.parse(raw) as Partial<PersistedCalendarState>;
    const entries: CalendarEntry[] = Array.isArray(parsed.entries)
      ? parsed.entries
          .filter(
            (item): item is CalendarEntry =>
              Boolean(item) &&
              typeof item.id === 'string' &&
              typeof item.date === 'string' &&
              typeof item.text === 'string',
          )
          .map((item) => ({ ...item, date: cleanDateKey(item.date) }))
      : [];

    const state: PersistedCalendarState = {
      version: 1,
      entries,
      showFestivals: typeof parsed.showFestivals === 'boolean' ? parsed.showFestivals : true,
    };
    memoryCache = state;
    return state;
  } catch {
    memoryCache = createInitialCalendarState();
    return memoryCache;
  }
}

export function saveCalendarState(state: PersistedCalendarState): void {
  memoryCache = state;
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota or private-mode errors
  }
}
