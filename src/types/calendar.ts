export type CalendarEntryCategory = 'work' | 'meeting' | 'personal' | 'urgent';

export interface CalendarEntry {
  id: string;
  date: string; // YYYY-MM-DD
  text: string;
  time?: string; // HH:mm optional
  category: CalendarEntryCategory;
  done: boolean;
  createdAt: string;
}

export interface PersistedCalendarState {
  version: 1;
  entries: CalendarEntry[];
  showFestivals: boolean;
}

export type ThaiHolidayKind = 'public' | 'substitute' | 'festival';

export interface ThaiHoliday {
  date: string; // YYYY-MM-DD
  name: string;
  kind: ThaiHolidayKind;
}

export interface CalendarDayCell {
  dateKey: string; // YYYY-MM-DD
  day: number;
  inCurrentMonth: boolean;
  isToday: boolean;
  isWeekend: boolean;
  holidays: ThaiHoliday[];
}

export const ENTRY_CATEGORY_META: Record<
  CalendarEntryCategory,
  { label: string; dotClass: string; badgeClass: string }
> = {
  work: {
    label: 'งาน',
    dotClass: 'bg-[#0066cc]',
    badgeClass: 'bg-[#e0f0ff] text-[#003d80] border-[#80bfff]',
  },
  meeting: {
    label: 'นัดหมาย',
    dotClass: 'bg-[#003d80]',
    badgeClass: 'bg-[#eef6ff] text-[#001f4d] border-[#80bfff]',
  },
  personal: {
    label: 'ส่วนตัว',
    dotClass: 'bg-[#0f766e]',
    badgeClass: 'bg-[#e6f7f5] text-[#115e59] border-[#99dcd4]',
  },
  urgent: {
    label: 'สำคัญ',
    dotClass: 'bg-[#b91c1c]',
    badgeClass: 'bg-[#feeceb] text-[#991b1b] border-[#f5b5b2]',
  },
};
