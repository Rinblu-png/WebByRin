import { describe, expect, it } from 'vitest';
import {
  calculateMonthlyClosingReport,
  calculateMonthlyFinanceSummary,
  formatMonthlyReportText,
  listMonthlyFinanceSummaries,
} from './finance';
import type { FinanceTransaction } from '../types/finance';

describe('calculateMonthlyFinanceSummary', () => {
  const sampleTransactions: FinanceTransaction[] = [
    {
      id: 'tx-1',
      type: 'income',
      amount: 15000,
      category: 'salary',
      date: '2026-12-01',
      note: 'เงินเดือน',
      createdAt: '2026-12-01T09:00:00.000Z',
    },
    {
      id: 'tx-2',
      type: 'expense',
      amount: 3000,
      category: 'food',
      date: '2026-12-05',
      note: 'ค่าอาหาร',
      createdAt: '2026-12-05T12:00:00.000Z',
    },
    {
      id: 'tx-3',
      type: 'expense',
      amount: 1500,
      category: 'transport',
      date: '2026-12-10',
      note: 'ค่าเดินทาง',
      createdAt: '2026-12-10T08:00:00.000Z',
    },
    {
      id: 'tx-4',
      type: 'expense',
      amount: 500,
      category: 'food',
      date: '2026-12-12',
      note: 'กาแฟ',
      createdAt: '2026-12-12T10:00:00.000Z',
    },
    {
      id: 'tx-other-month',
      type: 'expense',
      amount: 9999,
      category: 'shopping',
      date: '2026-11-28',
      note: 'เดือนก่อน',
      createdAt: '2026-11-28T10:00:00.000Z',
    },
  ];

  it('computes monthly income, expense, net balance, and savings rate accurately', () => {
    const summary = calculateMonthlyFinanceSummary(sampleTransactions, '2026-12');
    expect(summary.totalIncome).toBe(15000);
    expect(summary.totalExpense).toBe(5000);
    expect(summary.netBalance).toBe(10000);
    expect(summary.savingsRate).toBe(66.67);
    expect(summary.transactionCount).toBe(4);
  });

  it('ranks expense category breakdown with accurate totals and percentages', () => {
    const summary = calculateMonthlyFinanceSummary(sampleTransactions, '2026-12');
    expect(summary.expenseBreakdown).toHaveLength(2);
    expect(summary.expenseBreakdown[0]).toMatchObject({
      category: 'food',
      total: 3500,
      percent: 70,
      count: 2,
    });
    expect(summary.expenseBreakdown[1]).toMatchObject({
      category: 'transport',
      total: 1500,
      percent: 30,
      count: 1,
    });
  });

  it('handles empty months with null savingsRate', () => {
    const summary = calculateMonthlyFinanceSummary(sampleTransactions, '2026-01');
    expect(summary.totalIncome).toBe(0);
    expect(summary.totalExpense).toBe(0);
    expect(summary.netBalance).toBe(0);
    expect(summary.savingsRate).toBeNull();
    expect(summary.expenseBreakdown).toEqual([]);
  });

  it('generates end-of-month closing report with previous month comparison and highlights', () => {
    const report = calculateMonthlyClosingReport(sampleTransactions, 2026, 12, '2027-01-05');
    expect(report.isClosedMonth).toBe(true);
    expect(report.previousMonthKey).toBe('2026-11');
    expect(report.expenseDelta).toBe(-4999);
    expect(report.highestExpenseDay).toEqual({ date: '2026-12-05', total: 3000 });
    expect(report.topExpenseCategory?.category).toBe('food');

    const text = formatMonthlyReportText(report);
    expect(text).toContain('ธันวาคม 2569');
    expect(text).toContain('ปิดเดือนแล้ว');

    const allMonths = listMonthlyFinanceSummaries(sampleTransactions, '2026-12');
    expect(allMonths.map((m) => m.monthKey)).toEqual(['2026-12', '2026-11']);
  });
});
