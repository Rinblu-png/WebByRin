import type { CalendarDayCell, ThaiHoliday } from '../types/calendar';

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

export function formatMonthKey(year: number, month1Based: number): string {
  return `${year}-${pad2(month1Based)}`;
}

export function parseMonthKey(key: string | null): { year: number; month: number } | null {
  if (!key || !/^\d{4}-\d{2}$/.test(key)) return null;
  const [y, m] = key.split('-').map(Number);
  if (!Number.isFinite(y) || !Number.isFinite(m) || m < 1 || m > 12) return null;
  return { year: y, month: m };
}

export function toDateKey(year: number, month1Based: number, day: number): string {
  return `${year}-${pad2(month1Based)}-${pad2(day)}`;
}

export function shiftMonth(
  year: number,
  month1Based: number,
  delta: number,
): { year: number; month: number } {
  const date = new Date(year, month1Based - 1 + delta, 1);
  return { year: date.getFullYear(), month: date.getMonth() + 1 };
}

const thaiMonthNameFormatter = new Intl.DateTimeFormat('th-TH', { month: 'long' });
const thaiFullDateFormatter = new Intl.DateTimeFormat('th-TH', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  year: 'numeric',
});

export function formatThaiMonthYear(year: number, month1Based: number): string {
  const monthName = thaiMonthNameFormatter.format(new Date(year, month1Based - 1, 1));
  return `${monthName} ${year + 543}`;
}

export function formatThaiFullDate(dateKey: string): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  return thaiFullDateFormatter.format(new Date(y, m - 1, d));
}

/**
 * Fixed Thai public holidays (apply to every year)
 */
const FIXED_PUBLIC_HOLIDAYS: ReadonlyArray<{ month: number; day: number; name: string }> = [
  { month: 1, day: 1, name: 'วันขึ้นปีใหม่' },
  { month: 4, day: 6, name: 'วันจักรี' },
  { month: 4, day: 13, name: 'วันสงกรานต์' },
  { month: 4, day: 14, name: 'วันสงกรานต์ (วันครอบครัว)' },
  { month: 4, day: 15, name: 'วันสงกรานต์' },
  { month: 5, day: 1, name: 'วันแรงงานแห่งชาติ' },
  { month: 5, day: 4, name: 'วันฉัตรมงคล' },
  { month: 6, day: 3, name: 'วันเฉลิมพระชนมพรรษา สมเด็จพระนางเจ้าฯ' },
  { month: 7, day: 28, name: 'วันเฉลิมพระชนมพรรษา ร.10' },
  { month: 8, day: 12, name: 'วันแม่แห่งชาติ' },
  { month: 10, day: 13, name: 'วันนวมินทรมหาราช' },
  { month: 10, day: 23, name: 'วันปิยมหาราช' },
  { month: 12, day: 5, name: 'วันพ่อแห่งชาติ และวันชาติ' },
  { month: 12, day: 10, name: 'วันรัฐธรรมนูญ' },
  { month: 12, day: 31, name: 'วันสิ้นปี' },
];

/**
 * Lunar Buddhist public holidays & major festivals by Gregorian year (2024-2032)
 */
const LUNAR_HOLIDAYS_BY_YEAR: Record<
  number,
  ReadonlyArray<{ month: number; day: number; name: string; kind: 'public' | 'festival' }>
> = {
  2024: [
    { month: 2, day: 10, name: 'วันตรุษจีน', kind: 'festival' },
    { month: 2, day: 24, name: 'วันมาฆบูชา', kind: 'public' },
    { month: 5, day: 10, name: 'วันพืชมงคล', kind: 'festival' },
    { month: 5, day: 22, name: 'วันวิสาขบูชา', kind: 'public' },
    { month: 7, day: 20, name: 'วันอาสาฬหบูชา', kind: 'public' },
    { month: 7, day: 21, name: 'วันเข้าพรรษา', kind: 'public' },
    { month: 11, day: 15, name: 'วันลอยกระทง', kind: 'festival' },
  ],
  2025: [
    { month: 1, day: 29, name: 'วันตรุษจีน', kind: 'festival' },
    { month: 2, day: 12, name: 'วันมาฆบูชา', kind: 'public' },
    { month: 5, day: 9, name: 'วันพืชมงคล', kind: 'festival' },
    { month: 5, day: 11, name: 'วันวิสาขบูชา', kind: 'public' },
    { month: 7, day: 10, name: 'วันอาสาฬหบูชา', kind: 'public' },
    { month: 7, day: 11, name: 'วันเข้าพรรษา', kind: 'public' },
    { month: 11, day: 5, name: 'วันลอยกระทง', kind: 'festival' },
  ],
  2026: [
    { month: 2, day: 17, name: 'วันตรุษจีน', kind: 'festival' },
    { month: 3, day: 3, name: 'วันมาฆบูชา', kind: 'public' },
    { month: 5, day: 13, name: 'วันพืชมงคล', kind: 'festival' },
    { month: 5, day: 31, name: 'วันวิสาขบูชา', kind: 'public' },
    { month: 7, day: 29, name: 'วันอาสาฬหบูชา', kind: 'public' },
    { month: 7, day: 30, name: 'วันเข้าพรรษา', kind: 'public' },
    { month: 11, day: 24, name: 'วันลอยกระทง', kind: 'festival' },
  ],
  2027: [
    { month: 2, day: 6, name: 'วันตรุษจีน', kind: 'festival' },
    { month: 2, day: 21, name: 'วันมาฆบูชา', kind: 'public' },
    { month: 5, day: 20, name: 'วันวิสาขบูชา', kind: 'public' },
    { month: 7, day: 18, name: 'วันอาสาฬหบูชา', kind: 'public' },
    { month: 7, day: 19, name: 'วันเข้าพรรษา', kind: 'public' },
    { month: 11, day: 13, name: 'วันลอยกระทง', kind: 'festival' },
  ],
  2028: [
    { month: 1, day: 26, name: 'วันตรุษจีน', kind: 'festival' },
    { month: 2, day: 10, name: 'วันมาฆบูชา', kind: 'public' },
    { month: 5, day: 8, name: 'วันวิสาขบูชา', kind: 'public' },
    { month: 7, day: 6, name: 'วันอาสาฬหบูชา', kind: 'public' },
    { month: 7, day: 7, name: 'วันเข้าพรรษา', kind: 'public' },
    { month: 11, day: 1, name: 'วันลอยกระทง', kind: 'festival' },
  ],
  2029: [
    { month: 2, day: 13, name: 'วันตรุษจีน', kind: 'festival' },
    { month: 2, day: 28, name: 'วันมาฆบูชา', kind: 'public' },
    { month: 5, day: 27, name: 'วันวิสาขบูชา', kind: 'public' },
    { month: 7, day: 25, name: 'วันอาสาฬหบูชา', kind: 'public' },
    { month: 7, day: 26, name: 'วันเข้าพรรษา', kind: 'public' },
    { month: 11, day: 20, name: 'วันลอยกระทง', kind: 'festival' },
  ],
  2030: [
    { month: 2, day: 3, name: 'วันตรุษจีน', kind: 'festival' },
    { month: 2, day: 17, name: 'วันมาฆบูชา', kind: 'public' },
    { month: 5, day: 16, name: 'วันวิสาขบูชา', kind: 'public' },
    { month: 7, day: 15, name: 'วันอาสาฬหบูชา', kind: 'public' },
    { month: 7, day: 16, name: 'วันเข้าพรรษา', kind: 'public' },
    { month: 11, day: 9, name: 'วันลอยกระทง', kind: 'festival' },
  ],
};

function getThaiChildrensDay(year: number): number {
  // Second Saturday of January
  const jan1Dow = new Date(year, 0, 1).getDay(); // 0=Sun..6=Sat
  const firstSaturday = 1 + ((6 - jan1Dow + 7) % 7);
  return firstSaturday + 7;
}

const yearHolidaysCache = new Map<number, Map<string, ThaiHoliday[]>>();

export function getThaiHolidaysForYear(year: number): Map<string, ThaiHoliday[]> {
  const cached = yearHolidaysCache.get(year);
  if (cached) return cached;

  const map = new Map<string, ThaiHoliday[]>();
  const publicHolidayDates = new Set<string>();

  const pushHoliday = (date: string, holiday: ThaiHoliday) => {
    const existing = map.get(date);
    if (existing) {
      existing.push(holiday);
    } else {
      map.set(date, [holiday]);
    }
  };

  // 1. Fixed public holidays
  const rawPublic: Array<{ date: string; name: string }> = [];
  for (const h of FIXED_PUBLIC_HOLIDAYS) {
    const date = toDateKey(year, h.month, h.day);
    pushHoliday(date, { date, name: h.name, kind: 'public' });
    publicHolidayDates.add(date);
    rawPublic.push({ date, name: h.name });
  }

  // 2. Lunar public holidays & festivals
  const lunarList = LUNAR_HOLIDAYS_BY_YEAR[year] ?? [];
  for (const h of lunarList) {
    const date = toDateKey(year, h.month, h.day);
    pushHoliday(date, { date, name: h.name, kind: h.kind });
    if (h.kind === 'public') {
      publicHolidayDates.add(date);
      rawPublic.push({ date, name: h.name });
    }
  }

  // 3. Fixed Thai festivals (non-holiday observances)
  const childrensDay = toDateKey(year, 1, getThaiChildrensDay(year));
  pushHoliday(childrensDay, { date: childrensDay, name: 'วันเด็กแห่งชาติ', kind: 'festival' });

  const teachersDay = toDateKey(year, 1, 16);
  pushHoliday(teachersDay, { date: teachersDay, name: 'วันครู', kind: 'festival' });

  const valentinesDay = toDateKey(year, 2, 14);
  pushHoliday(valentinesDay, { date: valentinesDay, name: 'วันวาเลนไทน์', kind: 'festival' });

  const halloweenDay = toDateKey(year, 10, 31);
  pushHoliday(halloweenDay, { date: halloweenDay, name: 'วันฮาโลวีน', kind: 'festival' });

  const christmasDay = toDateKey(year, 12, 25);
  pushHoliday(christmasDay, { date: christmasDay, name: 'วันคริสต์มาส', kind: 'festival' });

  // 4. Automatic substitute holidays (วันหยุดชดเชย) when public holiday falls on Sat/Sun
  const sortedPublic = rawPublic.toSorted((a, b) => a.date.localeCompare(b.date));
  for (const item of sortedPublic) {
    const [y, m, d] = item.date.split('-').map(Number);
    const dt = new Date(y, m - 1, d);
    const dow = dt.getDay();
    if (dow === 0 || dow === 6) {
      const next = new Date(y, m - 1, d);
      // Advance until we find a weekday that is not already a public/substitute holiday
      do {
        next.setDate(next.getDate() + 1);
      } while (
        next.getDay() === 0 ||
        next.getDay() === 6 ||
        publicHolidayDates.has(toDateKey(next.getFullYear(), next.getMonth() + 1, next.getDate()))
      );

      if (next.getFullYear() === year) {
        const subKey = toDateKey(next.getFullYear(), next.getMonth() + 1, next.getDate());
        publicHolidayDates.add(subKey);
        pushHoliday(subKey, {
          date: subKey,
          name: `ชดเชย${item.name}`,
          kind: 'substitute',
        });
      }
    }
  }

  yearHolidaysCache.set(year, map);
  return map;
}

export function buildMonthGrid(
  year: number,
  month1Based: number,
  todayKey: string,
  includeFestivals: boolean,
): CalendarDayCell[] {
  const firstDay = new Date(year, month1Based - 1, 1);
  const startDow = firstDay.getDay(); // 0=Sunday .. 6=Saturday
  const daysInThisMonth = new Date(year, month1Based, 0).getDate();

  const totalCells = Math.ceil((startDow + daysInThisMonth) / 7) * 7;
  const cells: CalendarDayCell[] = [];

  for (let i = 0; i < totalCells; i += 1) {
    const offset = i - startDow;
    const cellDate = new Date(year, month1Based - 1, 1 + offset);
    const cy = cellDate.getFullYear();
    const cm = cellDate.getMonth() + 1;
    const cd = cellDate.getDate();
    const dateKey = toDateKey(cy, cm, cd);
    const dow = cellDate.getDay();

    const yearMap = getThaiHolidaysForYear(cy);
    const rawHolidays = yearMap.get(dateKey) ?? [];
    const holidays = includeFestivals
      ? rawHolidays
      : rawHolidays.filter((h) => h.kind !== 'festival');

    cells.push({
      dateKey,
      day: cd,
      inCurrentMonth: cy === year && cm === month1Based,
      isToday: dateKey === todayKey,
      isWeekend: dow === 0 || dow === 6,
      holidays,
    });
  }

  return cells;
}

export function getMonthHolidays(
  year: number,
  month1Based: number,
  includeFestivals: boolean,
): ThaiHoliday[] {
  const yearMap = getThaiHolidaysForYear(year);
  const prefix = `${formatMonthKey(year, month1Based)}-`;
  const result: ThaiHoliday[] = [];

  for (const [date, list] of yearMap.entries()) {
    if (!date.startsWith(prefix)) continue;
    for (const h of list) {
      if (!includeFestivals && h.kind === 'festival') continue;
      result.push(h);
    }
  }

  return result.toSorted((a, b) => a.date.localeCompare(b.date));
}
