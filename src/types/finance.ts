export type TransactionType = 'expense' | 'income';

export type ExpenseCategory =
  | 'food'
  | 'transport'
  | 'housing'
  | 'shopping'
  | 'health'
  | 'other_expense';

export type IncomeCategory = 'salary' | 'freelance' | 'bonus' | 'other_income';

export type FinanceCategory = ExpenseCategory | IncomeCategory;

export interface FinanceTransaction {
  id: string;
  type: TransactionType;
  amount: number;
  category: FinanceCategory;
  date: string; // YYYY-MM-DD
  note: string;
  createdAt: string;
}

export interface PersistedFinanceState {
  version: 1;
  transactions: FinanceTransaction[];
}

export interface CategoryBreakdownItem {
  category: FinanceCategory;
  label: string;
  total: number;
  percent: number;
  count: number;
}

export interface MonthlyFinanceSummary {
  monthKey: string; // YYYY-MM
  totalIncome: number;
  totalExpense: number;
  netBalance: number;
  savingsRate: number | null; // percentage 0..100 when totalIncome > 0
  transactionCount: number;
  expenseBreakdown: CategoryBreakdownItem[];
}

export interface CategoryMeta {
  id: FinanceCategory;
  type: TransactionType;
  label: string;
  barClass: string;
  badgeClass: string;
}

export const EXPENSE_CATEGORIES: ReadonlyArray<CategoryMeta> = [
  {
    id: 'food',
    type: 'expense',
    label: 'อาหาร & เครื่องดื่ม',
    barClass: 'bg-[#0066cc]',
    badgeClass: 'bg-[#e0f0ff] text-[#003d80] border-[#80bfff]',
  },
  {
    id: 'transport',
    type: 'expense',
    label: 'เดินทาง',
    barClass: 'bg-[#00509e]',
    badgeClass: 'bg-[#eef6ff] text-[#003d80] border-[#b3d7ff]',
  },
  {
    id: 'housing',
    type: 'expense',
    label: 'ที่พัก & บิล',
    barClass: 'bg-[#003d80]',
    badgeClass: 'bg-[#e0f0ff] text-[#001f4d] border-[#80bfff]',
  },
  {
    id: 'shopping',
    type: 'expense',
    label: 'ช้อปปิ้ง',
    barClass: 'bg-[#92400e]',
    badgeClass: 'bg-[#fef3c7] text-[#92400e] border-[#f5d08a]',
  },
  {
    id: 'health',
    type: 'expense',
    label: 'สุขภาพ',
    barClass: 'bg-[#0f766e]',
    badgeClass: 'bg-[#e6f7f5] text-[#115e59] border-[#99dcd4]',
  },
  {
    id: 'other_expense',
    type: 'expense',
    label: 'อื่นๆ',
    barClass: 'bg-[#4da6ff]',
    badgeClass: 'bg-[#eef6ff] text-[#00509e] border-[#b3d7ff]',
  },
];

export const INCOME_CATEGORIES: ReadonlyArray<CategoryMeta> = [
  {
    id: 'salary',
    type: 'income',
    label: 'เงินเดือน',
    barClass: 'bg-[#0f766e]',
    badgeClass: 'bg-[#e6f7f5] text-[#115e59] border-[#99dcd4]',
  },
  {
    id: 'freelance',
    type: 'income',
    label: 'งานเสริม',
    barClass: 'bg-[#0066cc]',
    badgeClass: 'bg-[#e0f0ff] text-[#003d80] border-[#80bfff]',
  },
  {
    id: 'bonus',
    type: 'income',
    label: 'โบนัส',
    barClass: 'bg-[#003d80]',
    badgeClass: 'bg-[#eef6ff] text-[#001f4d] border-[#80bfff]',
  },
  {
    id: 'other_income',
    type: 'income',
    label: 'รายรับอื่นๆ',
    barClass: 'bg-[#00509e]',
    badgeClass: 'bg-[#eef6ff] text-[#00509e] border-[#b3d7ff]',
  },
];

export const CATEGORY_MAP: Record<FinanceCategory, CategoryMeta> = Object.fromEntries(
  [...EXPENSE_CATEGORIES, ...INCOME_CATEGORIES].map((item) => [item.id, item]),
) as Record<FinanceCategory, CategoryMeta>;
