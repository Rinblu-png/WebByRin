import { describe, expect, it } from 'vitest';
import {
  buildMonthGrid,
  formatThaiMonthYear,
  getMonthHolidays,
  getThaiHolidaysForYear,
  parseMonthKey,
  shiftMonth,
} from './thaiHolidays';

describe('thaiHolidays & calendar grid', () => {
  it('builds a full month grid containing day 1 through last day of the month', () => {
    const cells = buildMonthGrid(2026, 12, '2026-12-15', true);
    const inMonth = cells.filter((c) => c.inCurrentMonth);
    expect(inMonth).toHaveLength(31);
    expect(inMonth[0].day).toBe(1);
    expect(inMonth[30].day).toBe(31);
    expect(cells.length % 7).toBe(0);
    expect(cells.find((c) => c.dateKey === '2026-12-15')?.isToday).toBe(true);
  });

  it('includes fixed Thai public holidays and substitute holidays for December 2026', () => {
    const holidays = getMonthHolidays(2026, 12, false);
    const names = holidays.map((h) => `${h.date}:${h.name}`);
    // 2026-12-05 is Saturday -> substitute on Monday 2026-12-07
    expect(names).toContain('2026-12-05:วันพ่อแห่งชาติ และวันชาติ');
    expect(names).toContain('2026-12-07:ชดเชยวันพ่อแห่งชาติ และวันชาติ');
    expect(names).toContain('2026-12-10:วันรัฐธรรมนูญ');
    expect(names).toContain('2026-12-31:วันสิ้นปี');
  });

  it('includes lunar Buddhist holidays and Thai festivals', () => {
    const map2026 = getThaiHolidaysForYear(2026);
    expect(map2026.get('2026-03-03')?.some((h) => h.name === 'วันมาฆบูชา')).toBe(true);
    expect(map2026.get('2026-04-13')?.some((h) => h.name === 'วันสงกรานต์')).toBe(true);
    expect(map2026.get('2026-11-24')?.some((h) => h.name === 'วันลอยกระทง')).toBe(true);
  });

  it('formats Buddhist Era month/year and shifts months safely across year boundaries', () => {
    expect(formatThaiMonthYear(2026, 12)).toBe('ธันวาคม 2569');
    expect(shiftMonth(2026, 12, 1)).toEqual({ year: 2027, month: 1 });
    expect(shiftMonth(2026, 1, -1)).toEqual({ year: 2025, month: 12 });
    expect(parseMonthKey('2026-12')).toEqual({ year: 2026, month: 12 });
    expect(parseMonthKey('invalid')).toBeNull();
  });
});
