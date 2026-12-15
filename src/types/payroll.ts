export type DeductionMode = 'percent' | 'fixed';

export interface DeductionConfig {
  enabled: boolean;
  mode: DeductionMode;
  value: number;
  cap?: number;
}

export interface PayrollSettings {
  hourlyRate: number;
  cycleStartDay: number; // 1..31
  socialSecurity: DeductionConfig;
  tax: DeductionConfig;
}

export interface BreakInterval {
  start: string; // ISO string
  end: string | null; // ISO string or null if currently on break
}

export interface CompletedBreakInterval {
  start: string;
  end: string;
}

export type ActiveShiftStatus = 'working' | 'on_break';

export interface ActiveShift {
  id: string;
  clockIn: string;
  breaks: BreakInterval[];
  status: ActiveShiftStatus;
  hourlyRate: number;
  note: string;
}

export interface WorkLog {
  id: string;
  date: string; // YYYY-MM-DD local date of clockIn
  clockIn: string; // ISO
  clockOut: string; // ISO
  breaks: CompletedBreakInterval[];
  totalBreakMinutes: number;
  netWorkMinutes: number;
  hourlyRate: number;
  dailyPay: number;
  note: string;
}

export interface PayrollCycle {
  key: string; // YYYY-MM of cycle start month
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
  label: string;
}

export interface PayrollSummary {
  cycle: PayrollCycle;
  workDays: number;
  shiftCount: number;
  totalWorkMinutes: number;
  totalBreakMinutes: number;
  totalHours: number;
  grossPay: number;
  socialSecurityDeduction: number;
  taxDeduction: number;
  totalDeductions: number;
  netPay: number;
  logs: WorkLog[];
}

export type AppTab = 'clock' | 'history' | 'payroll' | 'settings';

export interface PersistedAppState {
  version: 1;
  settings: PayrollSettings;
  activeShift: ActiveShift | null;
  logs: WorkLog[];
  lastExportedAt: string | null;
}

export const DEFAULT_SETTINGS: PayrollSettings = {
  hourlyRate: 100,
  cycleStartDay: 26,
  socialSecurity: {
    enabled: true,
    mode: 'percent',
    value: 5,
    cap: 750,
  },
  tax: {
    enabled: false,
    mode: 'percent',
    value: 3,
  },
};
