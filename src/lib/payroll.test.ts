import { describe, expect, it } from 'vitest';
import {
  calculateDeduction,
  calculatePayrollSummary,
  calculateShiftDurationsMs,
  createCompletedWorkLog,
  getCycleForDate,
} from './payroll';
import { DEFAULT_SETTINGS, type ActiveShift, type PayrollSettings } from '../types/payroll';

describe('calculateShiftDurationsMs', () => {
  it('subtracts multiple breaks from work duration accurately', () => {
    const { netWorkMs, totalBreakMs } = calculateShiftDurationsMs(
      '2026-12-01T09:00:00.000Z',
      '2026-12-01T18:00:00.000Z',
      [
        { start: '2026-12-01T12:00:00.000Z', end: '2026-12-01T13:00:00.000Z' },
        { start: '2026-12-01T15:30:00.000Z', end: '2026-12-01T15:45:00.000Z' },
      ],
    );

    expect(totalBreakMs).toBe(75 * 60 * 1000);
    expect(netWorkMs).toBe((9 * 60 - 75) * 60 * 1000);
  });

  it('handles overnight shifts cleanly', () => {
    const { netWorkMs, totalBreakMs } = calculateShiftDurationsMs(
      '2026-12-01T22:00:00.000Z',
      '2026-12-02T06:00:00.000Z',
      [{ start: '2026-12-02T01:00:00.000Z', end: '2026-12-02T01:30:00.000Z' }],
    );

    expect(totalBreakMs).toBe(30 * 60 * 1000);
    expect(netWorkMs).toBe(7.5 * 60 * 60 * 1000);
  });
});

describe('createCompletedWorkLog', () => {
  it('closes an open break on clock-out and calculates daily pay', () => {
    const active: ActiveShift = {
      id: 'shift-1',
      clockIn: '2026-12-10T02:00:00.000Z',
      breaks: [{ start: '2026-12-10T05:00:00.000Z', end: null }],
      status: 'on_break',
      hourlyRate: 120,
      note: 'กะเช้า',
    };

    const log = createCompletedWorkLog(active, '2026-12-10T06:00:00.000Z');
    expect(log.totalBreakMinutes).toBe(60);
    expect(log.netWorkMinutes).toBe(180);
    expect(log.dailyPay).toBe(360);
  });
});

describe('getCycleForDate', () => {
  it('handles mid-month cutoff (26th to 25th)', () => {
    const beforeCutoff = getCycleForDate('2026-12-14', 26);
    expect(beforeCutoff.startDate).toBe('2026-11-26');
    expect(beforeCutoff.endDate).toBe('2026-12-25');

    const onStartDay = getCycleForDate('2026-12-26', 26);
    expect(onStartDay.startDate).toBe('2026-12-26');
    expect(onStartDay.endDate).toBe('2027-01-25');
  });

  it('handles full calendar month when start day is 1', () => {
    const feb = getCycleForDate('2026-02-15', 1);
    expect(feb.startDate).toBe('2026-02-01');
    expect(feb.endDate).toBe('2026-02-28');
  });

  it('clamps start day 31 safely in February', () => {
    const cycle = getCycleForDate('2026-02-28', 31);
    expect(cycle.startDate).toBe('2026-02-28');
    expect(cycle.endDate).toBe('2026-03-30');
  });
});

describe('calculateDeduction & calculatePayrollSummary', () => {
  it('applies percentage cap for social security and fixed tax', () => {
    expect(
      calculateDeduction(20000, { enabled: true, mode: 'percent', value: 5, cap: 750 }),
    ).toBe(750);
    expect(
      calculateDeduction(10000, { enabled: true, mode: 'percent', value: 5, cap: 750 }),
    ).toBe(500);
    expect(calculateDeduction(10000, { enabled: true, mode: 'fixed', value: 300 })).toBe(300);
  });

  it('aggregates cycle hours, gross pay, deductions, and net pay', () => {
    const settings: PayrollSettings = {
      ...DEFAULT_SETTINGS,
      hourlyRate: 100,
      cycleStartDay: 26,
      socialSecurity: { enabled: true, mode: 'percent', value: 5, cap: 750 },
      tax: { enabled: true, mode: 'percent', value: 3 },
    };

    const cycle = getCycleForDate('2026-12-10', 26);
    const logs = [
      createCompletedWorkLog(
        {
          id: '1',
          clockIn: '2026-12-01T02:00:00.000Z',
          breaks: [{ start: '2026-12-01T05:00:00.000Z', end: '2026-12-01T06:00:00.000Z' }],
          status: 'working',
          hourlyRate: 100,
          note: '',
        },
        '2026-12-01T11:00:00.000Z', // 8h = 800 THB
      ),
      createCompletedWorkLog(
        {
          id: '2',
          clockIn: '2026-12-02T02:00:00.000Z',
          breaks: [],
          status: 'working',
          hourlyRate: 100,
          note: '',
        },
        '2026-12-02T07:00:00.000Z', // 5h = 500 THB
      ),
    ];

    const summary = calculatePayrollSummary(logs, cycle, settings);
    expect(summary.workDays).toBe(2);
    expect(summary.totalHours).toBe(13);
    expect(summary.grossPay).toBe(1300);
    expect(summary.socialSecurityDeduction).toBe(65);
    expect(summary.taxDeduction).toBe(39);
    expect(summary.netPay).toBe(1196);
  });
});
