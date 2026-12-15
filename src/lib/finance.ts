import { formatCurrency, formatThaiDate, round2, toLocalDateKey } from './payroll';
import { formatMonthKey, formatThaiMonthYear, shiftMonth } from './thaiHolidays';
import {
  CATEGORY_MAP,
  type CategoryBreakdownItem,
  type FinanceCategory,
  type FinanceTransaction,
  type MonthlyFinanceSummary,
  type PersistedFinanceState,
} from '../types/finance';

const STORAGE_KEY = 'webbyrin:finance:v1';

let memoryCache: PersistedFinanceState | null = null;

export function createInitialFinanceState(): PersistedFinanceState {
  return {
    version: 1,
    transactions: [],
  };
}

function cleanDateKey(raw: string): string {
  const str = raw.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(str)) return str;
  const parsed = new Date(str);
  return Number.isNaN(parsed.getTime()) ? str : toLocalDateKey(parsed);
}

export function loadFinanceState(): PersistedFinanceState {
  if (memoryCache) return memoryCache;
  if (typeof window === 'undefined') return createInitialFinanceState();

  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      memoryCache = createInitialFinanceState();
      return memoryCache;
    }
    const parsed = JSON.parse(raw) as Partial<PersistedFinanceState>;
    const transactions: FinanceTransaction[] = Array.isArray(parsed.transactions)
      ? parsed.transactions
          .filter(
            (item): item is FinanceTransaction =>
              Boolean(item) &&
              typeof item.id === 'string' &&
              (item.type === 'income' || item.type === 'expense') &&
              typeof item.amount === 'number' &&
              Number.isFinite(item.amount) &&
              item.amount > 0 &&
              typeof item.date === 'string',
          )
          .map((item) => ({ ...item, date: cleanDateKey(item.date) }))
      : [];

    const state: PersistedFinanceState = {
      version: 1,
      transactions,
    };
    memoryCache = state;
    return state;
  } catch {
    memoryCache = createInitialFinanceState();
    return memoryCache;
  }
}

export function saveFinanceState(state: PersistedFinanceState): void {
  memoryCache = state;
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota or private-mode errors
  }
}

export function calculateMonthlyFinanceSummary(
  transactions: ReadonlyArray<FinanceTransaction>,
  monthKey: string,
): MonthlyFinanceSummary {
  const prefix = `${monthKey}-`;
  let totalIncome = 0;
  let totalExpense = 0;
  let transactionCount = 0;

  const expenseTotals = new Map<FinanceCategory, { total: number; count: number }>();

  for (const tx of transactions) {
    if (!tx.date.startsWith(prefix)) continue;
    transactionCount += 1;

    if (tx.type === 'income') {
      totalIncome += tx.amount;
    } else {
      totalExpense += tx.amount;
      const existing = expenseTotals.get(tx.category);
      if (existing) {
        existing.total += tx.amount;
        existing.count += 1;
      } else {
        expenseTotals.set(tx.category, { total: tx.amount, count: 1 });
      }
    }
  }

  totalIncome = round2(totalIncome);
  totalExpense = round2(totalExpense);
  const netBalance = round2(totalIncome - totalExpense);
  const savingsRate =
    totalIncome > 0 ? round2((netBalance / totalIncome) * 100) : null;

  const expenseBreakdown: CategoryBreakdownItem[] = [];
  for (const [category, info] of expenseTotals.entries()) {
    const roundedTotal = round2(info.total);
    expenseBreakdown.push({
      category,
      label: CATEGORY_MAP[category]?.label ?? category,
      total: roundedTotal,
      percent: totalExpense > 0 ? round2((roundedTotal / totalExpense) * 100) : 0,
      count: info.count,
    });
  }

  expenseBreakdown.sort((a, b) => b.total - a.total);

  return {
    monthKey,
    totalIncome,
    totalExpense,
    netBalance,
    savingsRate,
    transactionCount,
    expenseBreakdown,
  };
}

export interface MonthlyClosingReport {
  monthKey: string;
  monthLabel: string;
  isClosedMonth: boolean;
  summary: MonthlyFinanceSummary;
  previousMonthKey: string;
  previousSummary: MonthlyFinanceSummary;
  incomeDelta: number;
  expenseDelta: number;
  balanceDelta: number;
  avgDailyExpense: number;
  highestExpenseDay: { date: string; total: number } | null;
  topExpenseCategory: CategoryBreakdownItem | null;
}

export function calculateMonthlyClosingReport(
  transactions: ReadonlyArray<FinanceTransaction>,
  year: number,
  month: number,
  todayKey: string,
): MonthlyClosingReport {
  const monthKey = formatMonthKey(year, month);
  const prev = shiftMonth(year, month, -1);
  const previousMonthKey = formatMonthKey(prev.year, prev.month);

  const summary = calculateMonthlyFinanceSummary(transactions, monthKey);
  const previousSummary = calculateMonthlyFinanceSummary(transactions, previousMonthKey);

  const currentMonthKey = todayKey.slice(0, 7);
  const isClosedMonth = monthKey < currentMonthKey;

  const daysInMonth = new Date(year, month, 0).getDate();
  const elapsedDays =
    monthKey === currentMonthKey
      ? Math.max(1, Number(todayKey.slice(8, 10)) || 1)
      : daysInMonth;

  const avgDailyExpense =
    summary.totalExpense > 0 ? round2(summary.totalExpense / elapsedDays) : 0;

  const prefix = `${monthKey}-`;
  const dailyExpenseTotals = new Map<string, number>();
  for (const tx of transactions) {
    if (tx.type !== 'expense' || !tx.date.startsWith(prefix)) continue;
    dailyExpenseTotals.set(tx.date, round2((dailyExpenseTotals.get(tx.date) ?? 0) + tx.amount));
  }

  let highestExpenseDay: { date: string; total: number } | null = null;
  for (const [date, total] of dailyExpenseTotals.entries()) {
    if (!highestExpenseDay || total > highestExpenseDay.total) {
      highestExpenseDay = { date, total };
    }
  }

  return {
    monthKey,
    monthLabel: formatThaiMonthYear(year, month),
    isClosedMonth,
    summary,
    previousMonthKey,
    previousSummary,
    incomeDelta: round2(summary.totalIncome - previousSummary.totalIncome),
    expenseDelta: round2(summary.totalExpense - previousSummary.totalExpense),
    balanceDelta: round2(summary.netBalance - previousSummary.netBalance),
    avgDailyExpense,
    highestExpenseDay,
    topExpenseCategory: summary.expenseBreakdown[0] ?? null,
  };
}

export function listMonthlyFinanceSummaries(
  transactions: ReadonlyArray<FinanceTransaction>,
  activeMonthKey: string,
): MonthlyFinanceSummary[] {
  const keys = new Set<string>([activeMonthKey]);
  for (const tx of transactions) {
    if (tx.date.length >= 7) {
      keys.add(tx.date.slice(0, 7));
    }
  }

  return Array.from(keys)
    .toSorted((a, b) => b.localeCompare(a))
    .map((key) => calculateMonthlyFinanceSummary(transactions, key));
}

export function formatMonthlyReportText(report: MonthlyClosingReport): string {
  const lines: string[] = [
    `สรุปรายรับ-รายจ่าย ประจำเดือน ${report.monthLabel} (WebByRin)`,
    `สถานะ: ${report.isClosedMonth ? 'ปิดเดือนแล้ว' : 'สรุป ณ ปัจจุบัน'}`,
    `--------------------------------`,
    `รายรับรวม: ${formatCurrency(report.summary.totalIncome)}`,
    `รายจ่ายรวม: ${formatCurrency(report.summary.totalExpense)}`,
    `คงเหลือสุทธิ: ${formatCurrency(report.summary.netBalance)}`,
  ];

  if (report.summary.savingsRate !== null) {
    lines.push(`อัตราการออม: ${report.summary.savingsRate}%`);
  }

  if (report.avgDailyExpense > 0) {
    lines.push(`เฉลี่ยรายจ่าย/วัน: ${formatCurrency(report.avgDailyExpense)}`);
  }

  if (report.topExpenseCategory) {
    lines.push(
      `หมวดรายจ่ายสูงสุด: ${report.topExpenseCategory.label} (${formatCurrency(report.topExpenseCategory.total)} · ${report.topExpenseCategory.percent}%)`,
    );
  }

  if (report.highestExpenseDay) {
    lines.push(
      `วันที่ใช้จ่ายสูงสุด: ${formatThaiDate(report.highestExpenseDay.date)} (${formatCurrency(report.highestExpenseDay.total)})`,
    );
  }

  return lines.join('\n');
}

export async function triggerMonthlyFinanceExcelDownload(
  report: MonthlyClosingReport,
  monthTransactions: ReadonlyArray<FinanceTransaction>,
): Promise<string> {
  const XLSX = await import('xlsx');
  const workbook = XLSX.utils.book_new();

  const summaryRows = [
    { หัวข้อ: 'เดือน', ค่า: report.monthLabel },
    { หัวข้อ: 'รายรับรวม (บาท)', ค่า: report.summary.totalIncome },
    { หัวข้อ: 'รายจ่ายรวม (บาท)', ค่า: report.summary.totalExpense },
    { หัวข้อ: 'คงเหลือสุทธิ (บาท)', ค่า: report.summary.netBalance },
    {
      หัวข้อ: 'อัตราการออม (%)',
      ค่า: report.summary.savingsRate !== null ? report.summary.savingsRate : '-',
    },
    { หัวข้อ: 'เฉลี่ยรายจ่ายต่อวัน (บาท)', ค่า: report.avgDailyExpense },
    { หัวข้อ: 'จำนวนรายการทั้งหมด', ค่า: report.summary.transactionCount },
  ];
  const summarySheet = XLSX.utils.json_to_sheet(summaryRows);
  XLSX.utils.book_append_sheet(workbook, summarySheet, 'MonthlySummary');

  const txRows = monthTransactions.map((tx) => ({
    วันที่: tx.date,
    ประเภท: tx.type === 'income' ? 'รายรับ' : 'รายจ่าย',
    หมวดหมู่: CATEGORY_MAP[tx.category]?.label ?? tx.category,
    จำนวนเงิน: tx.amount,
    รายละเอียด: tx.note,
  }));
  const txSheet = XLSX.utils.json_to_sheet(txRows);
  XLSX.utils.book_append_sheet(workbook, txSheet, 'Transactions');

  const filename = `WebByRin-Finance-${report.monthKey}.xlsx`;
  XLSX.writeFile(workbook, filename);
  return filename;
}
