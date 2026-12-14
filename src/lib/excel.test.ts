import { describe, expect, it } from 'vitest';
import { exportToExcelBuffer, parseExcelBuffer } from './excel';
import { calculatePayrollSummary, createCompletedWorkLog, getCycleForDate } from './payroll';
import { DEFAULT_SETTINGS, type PayrollSettings } from '../types/payroll';

describe('Excel export & import round-trip', () => {
  it('preserves settings and work logs across .xlsx export and import', async () => {
    const settings: PayrollSettings = {
      ...DEFAULT_SETTINGS,
      hourlyRate: 125.5,
      cycleStartDay: 16,
      socialSecurity: { enabled: true, mode: 'percent', value: 5, cap: 750 },
      tax: { enabled: true, mode: 'fixed', value: 250 },
    };

    const logs = [
      createCompletedWorkLog(
        {
          id: 'log-abc',
          clockIn: '2026-12-10T02:00:00.000Z',
          breaks: [{ start: '2026-12-10T05:00:00.000Z', end: '2026-12-10T06:00:00.000Z' }],
          status: 'working',
          hourlyRate: 125.5,
          note: 'ทดสอบบันทึก Excel',
        },
        '2026-12-10T11:00:00.000Z',
      ),
    ];

    const cycle = getCycleForDate(logs[0].date, settings.cycleStartDay);
    const summaries = [calculatePayrollSummary(logs, cycle, settings)];

    const bytes = await exportToExcelBuffer(settings, logs, summaries);
    const restored = await parseExcelBuffer(bytes);

    expect(restored.settings.hourlyRate).toBe(125.5);
    expect(restored.settings.cycleStartDay).toBe(16);
    expect(restored.settings.socialSecurity.cap).toBe(750);
    expect(restored.settings.tax).toEqual({ enabled: true, mode: 'fixed', value: 250 });

    expect(restored.logs).toHaveLength(1);
    expect(restored.logs[0].id).toBe('log-abc');
    expect(restored.logs[0].netWorkMinutes).toBe(480);
    expect(restored.logs[0].totalBreakMinutes).toBe(60);
    expect(restored.logs[0].dailyPay).toBe(1004);
    expect(restored.logs[0].note).toBe('ทดสอบบันทึก Excel');
  });
});
