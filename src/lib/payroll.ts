import type {
  ActiveShift,
  BreakInterval,
  CompletedBreakInterval,
  DeductionConfig,
  PayrollCycle,
  PayrollSettings,
  PayrollSummary,
  WorkLog,
} from '../types/payroll';

const thbFormatter = new Intl.NumberFormat('th-TH', {
  style: 'currency',
  currency: 'THB',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const numberFormatter = new Intl.NumberFormat('th-TH', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const thaiShortDateFormatter = new Intl.DateTimeFormat('th-TH', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
});

const thaiWeekdayDateFormatter = new Intl.DateTimeFormat('th-TH', {
  weekday: 'short',
  day: 'numeric',
  month: 'short',
  year: 'numeric',
});

const thaiTimeFormatter = new Intl.DateTimeFormat('th-TH', {
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
});

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

export function round2(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function toLocalDateKey(date: Date): string {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

export function parseDateKey(dateKey: string): { year: number; month: number; day: number } {
  const [y, m, d] = dateKey.split('-').map(Number);
  return { year: y, month: m, day: d };
}

export function daysInMonth(year: number, month1Based: number): number {
  return new Date(year, month1Based, 0).getDate();
}

export function makeDateKey(year: number, month1Based: number, day: number): string {
  const clampedDay = Math.min(Math.max(1, day), daysInMonth(year, month1Based));
  return `${year}-${pad2(month1Based)}-${pad2(clampedDay)}`;
}

export function formatCurrency(amount: number): string {
  return thbFormatter.format(Number.isFinite(amount) ? amount : 0);
}

export function formatDecimal(value: number): string {
  return numberFormatter.format(Number.isFinite(value) ? value : 0);
}

export function formatThaiDate(dateKey: string): string {
  const { year, month, day } = parseDateKey(dateKey);
  return thaiShortDateFormatter.format(new Date(year, month - 1, day));
}

export function formatThaiWeekdayDate(dateKey: string): string {
  const { year, month, day } = parseDateKey(dateKey);
  return thaiWeekdayDateFormatter.format(new Date(year, month - 1, day));
}

export function formatThaiTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return `${thaiTimeFormatter.format(date)} น.`;
}

export function formatDurationHMS(ms: number): string {
  const safeSeconds = Math.max(0, Math.floor(ms / 1000));
  const hours = Math.floor(safeSeconds / 3600);
  const minutes = Math.floor((safeSeconds % 3600) / 60);
  const seconds = safeSeconds % 60;
  return `${pad2(hours)}:${pad2(minutes)}:${pad2(seconds)}`;
}

export function formatHoursMinutes(totalMinutes: number): string {
  const safeMinutes = Math.max(0, Math.round(totalMinutes));
  const hours = Math.floor(safeMinutes / 60);
  const minutes = safeMinutes % 60;
  if (hours === 0) return `${minutes} นาที`;
  if (minutes === 0) return `${hours} ชม.`;
  return `${hours} ชม. ${minutes} นาที`;
}

export function calculateShiftDurationsMs(
  clockInIso: string,
  endIso: string,
  breaks: ReadonlyArray<BreakInterval>,
): { netWorkMs: number; totalBreakMs: number } {
  const startMs = new Date(clockInIso).getTime();
  const endMs = new Date(endIso).getTime();

  if (Number.isNaN(startMs) || Number.isNaN(endMs) || endMs <= startMs) {
    return { netWorkMs: 0, totalBreakMs: 0 };
  }

  let totalBreakMs = 0;
  for (const brk of breaks) {
    const brkStart = Math.max(startMs, new Date(brk.start).getTime());
    const brkEnd = Math.min(endMs, brk.end ? new Date(brk.end).getTime() : endMs);
    if (!Number.isNaN(brkStart) && !Number.isNaN(brkEnd) && brkEnd > brkStart) {
      totalBreakMs += brkEnd - brkStart;
    }
  }

  const grossMs = endMs - startMs;
  const netWorkMs = Math.max(0, grossMs - totalBreakMs);
  return { netWorkMs, totalBreakMs };
}

export function calculatePayFromMinutes(netWorkMinutes: number, hourlyRate: number): number {
  if (netWorkMinutes <= 0 || hourlyRate <= 0) return 0;
  return round2((netWorkMinutes / 60) * hourlyRate);
}

export function createCompletedWorkLog(activeShift: ActiveShift, clockOutIso: string): WorkLog {
  const completedBreaks: CompletedBreakInterval[] = activeShift.breaks
    .map((brk) => ({
      start: brk.start,
      end: brk.end ?? clockOutIso,
    }))
    .filter((brk) => new Date(brk.end).getTime() > new Date(brk.start).getTime());

  const { netWorkMs, totalBreakMs } = calculateShiftDurationsMs(
    activeShift.clockIn,
    clockOutIso,
    completedBreaks,
  );

  const netWorkMinutes = round2(netWorkMs / 60000);
  const totalBreakMinutes = round2(totalBreakMs / 60000);
  const dailyPay = calculatePayFromMinutes(netWorkMinutes, activeShift.hourlyRate);

  return {
    id: activeShift.id,
    date: toLocalDateKey(new Date(activeShift.clockIn)),
    clockIn: activeShift.clockIn,
    clockOut: clockOutIso,
    breaks: completedBreaks,
    totalBreakMinutes,
    netWorkMinutes,
    hourlyRate: activeShift.hourlyRate,
    dailyPay,
    note: activeShift.note.trim(),
  };
}

export function recalculateWorkLog(
  input: Pick<WorkLog, 'id' | 'clockIn' | 'clockOut' | 'breaks' | 'hourlyRate' | 'note'>,
): WorkLog {
  const { netWorkMs, totalBreakMs } = calculateShiftDurationsMs(
    input.clockIn,
    input.clockOut,
    input.breaks,
  );
  const netWorkMinutes = round2(netWorkMs / 60000);
  const totalBreakMinutes = round2(totalBreakMs / 60000);
  const dailyPay = calculatePayFromMinutes(netWorkMinutes, input.hourlyRate);

  return {
    id: input.id,
    date: toLocalDateKey(new Date(input.clockIn)),
    clockIn: input.clockIn,
    clockOut: input.clockOut,
    breaks: input.breaks,
    totalBreakMinutes,
    netWorkMinutes,
    hourlyRate: input.hourlyRate,
    dailyPay,
    note: input.note.trim(),
  };
}

function buildCycle(startYear: number, startMonth1Based: number, cycleStartDay: number): PayrollCycle {
  const normalizedStart = Math.min(Math.max(1, Math.floor(cycleStartDay)), 31);

  if (normalizedStart === 1) {
    const startDate = makeDateKey(startYear, startMonth1Based, 1);
    const endDate = makeDateKey(startYear, startMonth1Based, daysInMonth(startYear, startMonth1Based));
    return {
      key: `${startYear}-${pad2(startMonth1Based)}`,
      startDate,
      endDate,
      label: `${formatThaiDate(startDate)} – ${formatThaiDate(endDate)}`,
    };
  }

  const startDate = makeDateKey(startYear, startMonth1Based, normalizedStart);
  const nextMonth = startMonth1Based === 12 ? 1 : startMonth1Based + 1;
  const nextYear = startMonth1Based === 12 ? startYear + 1 : startYear;
  const endDate = makeDateKey(nextYear, nextMonth, normalizedStart - 1);

  return {
    key: `${startYear}-${pad2(startMonth1Based)}`,
    startDate,
    endDate,
    label: `${formatThaiDate(startDate)} – ${formatThaiDate(endDate)}`,
  };
}

export function getCycleForDate(dateKey: string, cycleStartDay: number): PayrollCycle {
  const { year, month, day } = parseDateKey(dateKey);
  const normalizedStart = Math.min(Math.max(1, Math.floor(cycleStartDay)), 31);

  if (normalizedStart === 1) {
    return buildCycle(year, month, 1);
  }

  const effectiveStartThisMonth = Math.min(normalizedStart, daysInMonth(year, month));
  if (day >= effectiveStartThisMonth) {
    return buildCycle(year, month, normalizedStart);
  }

  const prevMonth = month === 1 ? 12 : month - 1;
  const prevYear = month === 1 ? year - 1 : year;
  return buildCycle(prevYear, prevMonth, normalizedStart);
}

export function getAdjacentCycle(
  cycle: PayrollCycle,
  offsetMonths: number,
  cycleStartDay: number,
): PayrollCycle {
  const [y, m] = cycle.key.split('-').map(Number);
  const date = new Date(y, m - 1 + offsetMonths, 1);
  return buildCycle(date.getFullYear(), date.getMonth() + 1, cycleStartDay);
}

export function listRelevantCycles(
  logs: ReadonlyArray<WorkLog>,
  cycleStartDay: number,
  todayDateKey: string,
): PayrollCycle[] {
  const map = new Map<string, PayrollCycle>();
  const current = getCycleForDate(todayDateKey, cycleStartDay);
  map.set(current.key, current);

  for (const log of logs) {
    const c = getCycleForDate(log.date, cycleStartDay);
    if (!map.has(c.key)) {
      map.set(c.key, c);
    }
  }

  return Array.from(map.values()).toSorted((a, b) => b.startDate.localeCompare(a.startDate));
}

export function calculateDeduction(grossPay: number, config: DeductionConfig): number {
  if (!config.enabled || grossPay <= 0 || config.value <= 0) {
    return 0;
  }

  if (config.mode === 'fixed') {
    return round2(Math.min(grossPay, config.value));
  }

  const raw = (grossPay * config.value) / 100;
  const capped = config.cap && config.cap > 0 ? Math.min(raw, config.cap) : raw;
  return round2(capped);
}

export function calculatePayrollSummary(
  logs: ReadonlyArray<WorkLog>,
  cycle: PayrollCycle,
  settings: PayrollSettings,
): PayrollSummary {
  const cycleLogs = logs
    .filter((log) => log.date >= cycle.startDate && log.date <= cycle.endDate)
    .toSorted((a, b) => a.clockIn.localeCompare(b.clockIn));

  const distinctDays = new Set<string>();
  let totalWorkMinutes = 0;
  let totalBreakMinutes = 0;
  let grossPay = 0;

  for (const log of cycleLogs) {
    distinctDays.add(log.date);
    totalWorkMinutes += log.netWorkMinutes;
    totalBreakMinutes += log.totalBreakMinutes;
    grossPay += log.dailyPay;
  }

  totalWorkMinutes = round2(totalWorkMinutes);
  totalBreakMinutes = round2(totalBreakMinutes);
  grossPay = round2(grossPay);

  const socialSecurityDeduction = calculateDeduction(grossPay, settings.socialSecurity);
  const taxDeduction = calculateDeduction(grossPay, settings.tax);
  const totalDeductions = round2(socialSecurityDeduction + taxDeduction);
  const netPay = round2(Math.max(0, grossPay - totalDeductions));

  return {
    cycle,
    workDays: distinctDays.size,
    shiftCount: cycleLogs.length,
    totalWorkMinutes,
    totalBreakMinutes,
    totalHours: round2(totalWorkMinutes / 60),
    grossPay,
    socialSecurityDeduction,
    taxDeduction,
    totalDeductions,
    netPay,
    logs: cycleLogs,
  };
}
