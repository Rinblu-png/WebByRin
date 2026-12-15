import {
  createContext,
  use,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import {
  calculateMonthlyClosingReport,
  calculateMonthlyFinanceSummary,
  listMonthlyFinanceSummaries,
  loadFinanceState,
  saveFinanceState,
  type MonthlyClosingReport,
} from '../lib/finance';
import {
  loadSheetsConfig,
  pullFromGoogleSheets,
  pushFinanceToGoogleSheets,
  saveSheetsConfig,
} from '../lib/sheets';
import {
  calculatePayrollSummary,
  getCycleForDate,
  round2,
  toLocalDateKey,
} from '../lib/payroll';
import { loadPersistedState } from '../lib/storage';
import { formatMonthKey, parseMonthKey, shiftMonth } from '../lib/thaiHolidays';
import type {
  FinanceCategory,
  FinanceTransaction,
  MonthlyFinanceSummary,
  PersistedFinanceState,
  TransactionType,
} from '../types/finance';

export interface AddTransactionInput {
  type: TransactionType;
  amount: number;
  category: FinanceCategory;
  date: string;
  note: string;
}

interface PayrollReference {
  cycleLabel: string;
  netPay: number;
  workDays: number;
}

interface FinanceContextValue {
  state: {
    year: number;
    month: number;
    transactions: FinanceTransaction[];
  };
  actions: {
    goToPrevMonth: () => void;
    goToNextMonth: () => void;
    goToCurrentMonth: () => void;
    goToMonthKey: (monthKey: string) => void;
    addTransaction: (input: AddTransactionInput) => void;
    deleteTransaction: (id: string) => void;
    importCurrentPayrollAsIncome: () => void;
  };
  meta: {
    todayKey: string;
    monthKey: string;
    monthTransactions: FinanceTransaction[];
    summary: MonthlyFinanceSummary;
    closingReport: MonthlyClosingReport;
    allMonthlySummaries: MonthlyFinanceSummary[];
    payrollRef: PayrollReference;
  };
}

const FinanceContext = createContext<FinanceContextValue | null>(null);

function createTxId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `tx-${crypto.randomUUID().slice(0, 8)}`;
  }
  return `tx-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
}

function readInitialMonth(): { year: number; month: number } {
  const now = new Date();
  if (typeof window !== 'undefined') {
    const param = new URLSearchParams(window.location.search).get('month');
    const parsed = parseMonthKey(param);
    if (parsed) return parsed;
  }
  return { year: now.getFullYear(), month: now.getMonth() + 1 };
}

function syncMonthUrl(year: number, month: number): void {
  if (typeof window === 'undefined') return;
  const url = new URL(window.location.href);
  url.pathname = '/finance';
  url.searchParams.set('month', formatMonthKey(year, month));
  window.history.replaceState({}, '', url);
}

export function FinanceProvider({ children }: { children: ReactNode }) {
  const [todayKey] = useState<string>(() => toLocalDateKey(new Date()));
  const [viewMonth, setViewMonth] = useState<{ year: number; month: number }>(() =>
    readInitialMonth(),
  );
  const [persisted, setPersisted] = useState<PersistedFinanceState>(() => loadFinanceState());
  const [mutationVersion, setMutationVersion] = useState(0);
  const hasPulledRef = useRef(false);

  useEffect(() => {
    saveFinanceState(persisted);
  }, [persisted]);

  // Initial pull from Google Sheets if configured
  useEffect(() => {
    if (hasPulledRef.current) return;
    const cfg = loadSheetsConfig();
    if (!cfg.webAppUrl.trim()) return;
    hasPulledRef.current = true;

    let cancelled = false;
    pullFromGoogleSheets(cfg)
      .then((res) => {
        if (cancelled || !res.hasFinanceData) return;
        setPersisted({
          version: 1,
          transactions: res.financeTransactions,
        });
        saveSheetsConfig({ ...cfg, lastSyncedAt: res.syncedAt });
      })
      .catch(() => {
        // Keep local cache silently if offline
      });

    return () => {
      cancelled = true;
    };
  }, []);

  // Debounced auto-push to Google Sheets on mutations
  useEffect(() => {
    if (mutationVersion === 0) return;
    const cfg = loadSheetsConfig();
    if (!cfg.webAppUrl.trim() || !cfg.autoSync) return;

    const timer = window.setTimeout(() => {
      const summaries = listMonthlyFinanceSummaries(persisted.transactions, todayKey.slice(0, 7));
      pushFinanceToGoogleSheets(cfg, persisted, summaries)
        .then((res) => {
          saveSheetsConfig({ ...cfg, lastSyncedAt: res.syncedAt });
        })
        .catch(() => {
          // Local cache remains intact
        });
    }, 1200);

    return () => window.clearTimeout(timer);
  }, [mutationVersion, persisted, todayKey]);

  const payrollRef = useMemo<PayrollReference>(() => {
    const payrollState = loadPersistedState();
    const cycle = getCycleForDate(todayKey, payrollState.settings.cycleStartDay);
    const summary = calculatePayrollSummary(payrollState.logs, cycle, payrollState.settings);
    return {
      cycleLabel: cycle.label,
      netPay: summary.netPay,
      workDays: summary.workDays,
    };
  }, [todayKey]);

  const goToPrevMonth = useCallback(() => {
    setViewMonth((prev) => {
      const next = shiftMonth(prev.year, prev.month, -1);
      syncMonthUrl(next.year, next.month);
      return next;
    });
  }, []);

  const goToNextMonth = useCallback(() => {
    setViewMonth((prev) => {
      const next = shiftMonth(prev.year, prev.month, 1);
      syncMonthUrl(next.year, next.month);
      return next;
    });
  }, []);

  const goToCurrentMonth = useCallback(() => {
    const now = new Date();
    const next = { year: now.getFullYear(), month: now.getMonth() + 1 };
    setViewMonth(next);
    syncMonthUrl(next.year, next.month);
  }, []);

  const goToMonthKey = useCallback((key: string) => {
    const parsed = parseMonthKey(key);
    if (!parsed) return;
    setViewMonth(parsed);
    syncMonthUrl(parsed.year, parsed.month);
  }, []);

  const addTransaction = useCallback((input: AddTransactionInput) => {
    const amount = round2(input.amount);
    if (!Number.isFinite(amount) || amount <= 0) return;

    const nextTx: FinanceTransaction = {
      id: createTxId(),
      type: input.type,
      amount,
      category: input.category,
      date: input.date,
      note: input.note.trim(),
      createdAt: new Date().toISOString(),
    };

    setPersisted((prev) => ({
      ...prev,
      transactions: [nextTx, ...prev.transactions],
    }));
    setMutationVersion((v) => v + 1);

    // Navigate to the month of the added transaction if different
    const [y, m] = input.date.split('-').map(Number);
    if (Number.isFinite(y) && Number.isFinite(m)) {
      setViewMonth((prev) => {
        if (prev.year === y && prev.month === m) return prev;
        syncMonthUrl(y, m);
        return { year: y, month: m };
      });
    }
  }, []);

  const deleteTransaction = useCallback((id: string) => {
    setPersisted((prev) => ({
      ...prev,
      transactions: prev.transactions.filter((tx) => tx.id !== id),
    }));
    setMutationVersion((v) => v + 1);
  }, []);

  const importCurrentPayrollAsIncome = useCallback(() => {
    if (payrollRef.netPay <= 0) return;
    addTransaction({
      type: 'income',
      amount: payrollRef.netPay,
      category: 'salary',
      date: todayKey,
      note: `เงินเดือนรอบ ${payrollRef.cycleLabel} (ดึงจากลงเวลาทำงาน)`,
    });
  }, [payrollRef, todayKey, addTransaction]);

  const monthKey = formatMonthKey(viewMonth.year, viewMonth.month);

  const monthTransactions = useMemo(() => {
    const prefix = `${monthKey}-`;
    return persisted.transactions
      .filter((tx) => tx.date.startsWith(prefix))
      .toSorted((a, b) => {
        const byDate = b.date.localeCompare(a.date);
        if (byDate !== 0) return byDate;
        return b.createdAt.localeCompare(a.createdAt);
      });
  }, [persisted.transactions, monthKey]);

  const summary = useMemo(
    () => calculateMonthlyFinanceSummary(persisted.transactions, monthKey),
    [persisted.transactions, monthKey],
  );

  const closingReport = useMemo(
    () =>
      calculateMonthlyClosingReport(
        persisted.transactions,
        viewMonth.year,
        viewMonth.month,
        todayKey,
      ),
    [persisted.transactions, viewMonth.year, viewMonth.month, todayKey],
  );

  const allMonthlySummaries = useMemo(
    () => listMonthlyFinanceSummaries(persisted.transactions, monthKey),
    [persisted.transactions, monthKey],
  );

  const value = useMemo<FinanceContextValue>(
    () => ({
      state: {
        year: viewMonth.year,
        month: viewMonth.month,
        transactions: persisted.transactions,
      },
      actions: {
        goToPrevMonth,
        goToNextMonth,
        goToCurrentMonth,
        goToMonthKey,
        addTransaction,
        deleteTransaction,
        importCurrentPayrollAsIncome,
      },
      meta: {
        todayKey,
        monthKey,
        monthTransactions,
        summary,
        closingReport,
        allMonthlySummaries,
        payrollRef,
      },
    }),
    [
      viewMonth.year,
      viewMonth.month,
      persisted.transactions,
      goToPrevMonth,
      goToNextMonth,
      goToCurrentMonth,
      goToMonthKey,
      addTransaction,
      deleteTransaction,
      importCurrentPayrollAsIncome,
      todayKey,
      monthKey,
      monthTransactions,
      summary,
      closingReport,
      allMonthlySummaries,
      payrollRef,
    ],
  );

  return <FinanceContext value={value}>{children}</FinanceContext>;
}

export function useFinance(): FinanceContextValue {
  const ctx = use(FinanceContext);
  if (!ctx) {
    throw new Error('useFinance must be used inside FinanceProvider');
  }
  return ctx;
}
