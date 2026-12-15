import { useMemo, useRef, useState, type FormEvent } from 'react';
import {
  ArrowDownLeft,
  ArrowLeft,
  ArrowUpRight,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Copy,
  Database,
  FileSpreadsheet,
  FileText,
  Plus,
  Search,
  Trash2,
  Wallet,
} from 'lucide-react';
import { FinanceProvider, useFinance } from '../context/FinanceContext';
import { AppLink } from '../context/RouterContext';
import {
  formatMonthlyReportText,
  triggerMonthlyFinanceExcelDownload,
} from '../lib/finance';
import { formatCurrency, formatThaiDate, formatThaiWeekdayDate } from '../lib/payroll';
import { formatThaiMonthYear, parseMonthKey } from '../lib/thaiHolidays';
import {
  CATEGORY_MAP,
  EXPENSE_CATEGORIES,
  INCOME_CATEGORIES,
  type FinanceCategory,
  type FinanceTransaction,
  type TransactionType,
} from '../types/finance';

type TypeFilter = 'all' | TransactionType;

function FinanceWorkspace() {
  const { state, actions, meta } = useFinance();

  // Add transaction form state
  const [txType, setTxType] = useState<TransactionType>('expense');
  const [amountRaw, setAmountRaw] = useState('');
  const [category, setCategory] = useState<FinanceCategory>('food');
  const [date, setDate] = useState<string>(meta.todayKey);
  const [note, setNote] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const amountInputRef = useRef<HTMLInputElement | null>(null);

  // Filter state
  const [typeFilter, setTypeFilter] = useState<TypeFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [copiedReport, setCopiedReport] = useState(false);
  const [exportingMonthExcel, setExportingMonthExcel] = useState(false);

  const monthTitle = formatThaiMonthYear(state.year, state.month);
  const activeCategories = txType === 'expense' ? EXPENSE_CATEGORIES : INCOME_CATEGORIES;

  const handleSwitchType = (nextType: TransactionType) => {
    setTxType(nextType);
    setCategory(nextType === 'expense' ? 'food' : 'salary');
    setFormError(null);
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const parsed = Number.parseFloat(amountRaw);
    if (!Number.isFinite(parsed) || parsed <= 0) {
      setFormError('กรุณากรอกจำนวนเงินที่มากกว่า 0 บาท');
      amountInputRef.current?.focus();
      return;
    }

    actions.addTransaction({
      type: txType,
      amount: parsed,
      category,
      date: date || meta.todayKey,
      note,
    });

    setAmountRaw('');
    setNote('');
    setFormError(null);
  };

  const filteredTransactions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return meta.monthTransactions.filter((tx) => {
      if (typeFilter !== 'all' && tx.type !== typeFilter) return false;
      if (!q) return true;
      const catLabel = CATEGORY_MAP[tx.category]?.label.toLowerCase() ?? '';
      return tx.note.toLowerCase().includes(q) || catLabel.includes(q);
    });
  }, [meta.monthTransactions, typeFilter, searchQuery]);

  const groupedByDate = useMemo(() => {
    const groups: Array<{ dateKey: string; items: FinanceTransaction[] }> = [];
    const byDate = new Map<string, FinanceTransaction[]>();

    for (const tx of filteredTransactions) {
      const list = byDate.get(tx.date);
      if (list) {
        list.push(tx);
      } else {
        const created = [tx];
        byDate.set(tx.date, created);
        groups.push({ dateKey: tx.date, items: created });
      }
    }

    return groups;
  }, [filteredTransactions]);

  const { summary, closingReport, allMonthlySummaries, payrollRef } = meta;

  const handleCopyReport = async () => {
    try {
      await navigator.clipboard.writeText(formatMonthlyReportText(closingReport));
      setCopiedReport(true);
      window.setTimeout(() => setCopiedReport(false), 2500);
    } catch {
      // Ignore clipboard permission errors
    }
  };

  const handleExportMonthExcel = async () => {
    setExportingMonthExcel(true);
    try {
      await triggerMonthlyFinanceExcelDownload(closingReport, meta.monthTransactions);
    } finally {
      setExportingMonthExcel(false);
    }
  };

  const formatDelta = (delta: number) => {
    if (delta === 0) return 'เท่าเดือนก่อน';
    const prefix = delta > 0 ? '+' : '-';
    return `${prefix}${formatCurrency(Math.abs(delta))} จากเดือนก่อน`;
  };

  return (
    <div className="min-h-dvh bg-[#e0f0ff] text-[#001f4d] flex flex-col">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-lg focus:bg-[#001f4d] focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:text-white focus:ring-2 focus:ring-[#4da6ff]"
      >
        ข้ามไปยังเนื้อหาหลัก
      </a>

      {/* Top Bar */}
      <header className="sticky top-0 z-30 bg-[#001f4d] text-white border-b border-[#003d80]">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <AppLink
              href="/"
              className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 -ml-2 text-xs font-medium text-[#b3d7ff] hover:bg-[#002d66] hover:text-white transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4da6ff]"
            >
              <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span className="hidden sm:inline">หน้าหลัก</span>
            </AppLink>

            <span className="h-5 w-px bg-[#003d80]" aria-hidden="true" />

            <div className="flex items-center gap-2.5 min-w-0">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#0066cc] text-white">
                <Wallet className="h-4 w-4" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <div className="text-sm sm:text-base font-bold leading-tight truncate">
                  บันทึกรายรับ-รายจ่าย
                </div>
                <p className="text-[11px] text-[#80bfff] truncate">
                  สรุปการเงินรายเดือนส่วนตัว
                </p>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <span className="hidden sm:inline-flex items-center rounded-full bg-[#002d66] border border-[#003d80] px-3 py-1 text-xs font-medium text-[#b3d7ff] tabular-nums">
              {summary.transactionCount} รายการในเดือนนี้
            </span>
            <AppLink
              href="/settings"
              aria-label="ตั้งค่าระบบและฐานข้อมูล"
              title="ตั้งค่าระบบ & ฐานข้อมูล"
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#002d66] hover:bg-[#003d80] border border-[#003d80] px-3 py-1.5 text-xs font-medium text-[#b3d7ff] hover:text-white transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4da6ff]"
            >
              <Database className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span className="hidden sm:inline">ฐานข้อมูล</span>
            </AppLink>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main id="main-content" className="flex-1 px-4 py-6 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-6xl space-y-6">
          {/* Month Switcher Row */}
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-3">
              <div className="inline-flex items-center rounded-xl bg-white border border-[#b3d7ff] p-1 shadow-xs">
                <button
                  type="button"
                  onClick={actions.goToPrevMonth}
                  aria-label="เดือนก่อนหน้า"
                  className="flex h-8 w-8 items-center justify-center rounded-lg text-[#003d80] hover:bg-[#e0f0ff] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0066cc]"
                >
                  <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={actions.goToCurrentMonth}
                  className="px-3 py-1 text-xs font-semibold text-[#001f4d] hover:bg-[#e0f0ff] rounded-lg transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0066cc]"
                >
                  เดือนนี้
                </button>
                <button
                  type="button"
                  onClick={actions.goToNextMonth}
                  aria-label="เดือนถัดไป"
                  className="flex h-8 w-8 items-center justify-center rounded-lg text-[#003d80] hover:bg-[#e0f0ff] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0066cc]"
                >
                  <ChevronRight className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>

              <h1 className="heading-balance text-xl sm:text-2xl font-bold tracking-tight text-[#001f4d]">
                {monthTitle}
              </h1>
            </div>
          </div>

          {/* 12-Col Asymmetric Workspace */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Left (5 cols): Quick Add Form + Payroll Reference */}
            <div className="lg:col-span-5 space-y-5">
              <section
                aria-labelledby="add-tx-heading"
                className="rounded-2xl bg-white border border-[#b3d7ff] shadow-[0_8px_24px_-12px_rgba(0,31,77,0.14)] overflow-hidden"
              >
                <div className="px-5 py-4 border-b border-[#e0f0ff] flex items-center justify-between gap-2">
                  <h2 id="add-tx-heading" className="text-base font-bold text-[#001f4d]">
                    บันทึกรายการใหม่
                  </h2>

                  <div
                    role="group"
                    aria-label="ประเภทรายการ"
                    className="inline-flex rounded-xl bg-[#eef6ff] p-1 border border-[#b3d7ff]"
                  >
                    <button
                      type="button"
                      onClick={() => handleSwitchType('expense')}
                      aria-pressed={txType === 'expense'}
                      className={`inline-flex items-center gap-1 rounded-lg px-3 py-1 text-xs font-semibold transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0066cc] ${
                        txType === 'expense'
                          ? 'bg-[#991b1b] text-white shadow-xs'
                          : 'text-[#003d80] hover:text-[#001f4d]'
                      }`}
                    >
                      <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>รายจ่าย</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSwitchType('income')}
                      aria-pressed={txType === 'income'}
                      className={`inline-flex items-center gap-1 rounded-lg px-3 py-1 text-xs font-semibold transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0066cc] ${
                        txType === 'income'
                          ? 'bg-[#0f766e] text-white shadow-xs'
                          : 'text-[#003d80] hover:text-[#001f4d]'
                      }`}
                    >
                      <ArrowDownLeft className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>รายรับ</span>
                    </button>
                  </div>
                </div>

                <form onSubmit={handleSubmit} className="p-5 space-y-4">
                  {/* Amount + Date */}
                  <div className="grid grid-cols-1 sm:grid-cols-5 gap-3">
                    <div className="sm:col-span-3">
                      <label
                        htmlFor="finance-amount"
                        className="block text-xs font-semibold text-[#003d80] mb-1.5"
                      >
                        จำนวนเงิน (บาท)
                      </label>
                      <div className="relative">
                        <span
                          aria-hidden="true"
                          className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 font-mono text-sm font-semibold text-[#00509e]"
                        >
                          ฿
                        </span>
                        <input
                          ref={amountInputRef}
                          id="finance-amount"
                          name="amount"
                          type="number"
                          inputMode="decimal"
                          step="0.01"
                          min="0"
                          autoComplete="off"
                          aria-invalid={Boolean(formError)}
                          aria-describedby={formError ? 'finance-amount-error' : undefined}
                          value={amountRaw}
                          onChange={(e) => {
                            setAmountRaw(e.target.value);
                            if (formError) setFormError(null);
                          }}
                          placeholder="0.00"
                          className="w-full rounded-xl border border-[#b3d7ff] bg-white pl-8 pr-3.5 py-2.5 font-mono text-base font-semibold text-[#001f4d] tabular-nums placeholder:text-[#00509e]/45 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0066cc]"
                        />
                      </div>
                    </div>

                    <div className="sm:col-span-2">
                      <label
                        htmlFor="finance-date"
                        className="block text-xs font-semibold text-[#003d80] mb-1.5"
                      >
                        วันที่
                      </label>
                      <input
                        id="finance-date"
                        name="date"
                        type="date"
                        value={date}
                        onChange={(e) => setDate(e.target.value)}
                        className="w-full rounded-xl border border-[#b3d7ff] bg-white px-3 py-2.5 text-sm font-mono text-[#001f4d] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0066cc]"
                      />
                    </div>
                  </div>

                  {/* Category Pills */}
                  <div>
                    <span className="block text-xs font-semibold text-[#003d80] mb-2">
                      หมวดหมู่
                    </span>
                    <div className="flex flex-wrap gap-1.5" role="group" aria-label="เลือกหมวดหมู่">
                      {activeCategories.map((item) => (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => setCategory(item.id)}
                          aria-pressed={category === item.id}
                          className={`rounded-xl px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0066cc] ${
                            category === item.id
                              ? 'bg-[#001f4d] text-white'
                              : 'bg-[#eef6ff] text-[#003d80] border border-[#b3d7ff] hover:bg-[#e0f0ff]'
                          }`}
                        >
                          {item.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Note */}
                  <div>
                    <label
                      htmlFor="finance-note"
                      className="block text-xs font-semibold text-[#003d80] mb-1.5"
                    >
                      รายละเอียด (ไม่บังคับ)
                    </label>
                    <input
                      id="finance-note"
                      name="note"
                      type="text"
                      autoComplete="off"
                      value={note}
                      onChange={(e) => setNote(e.target.value)}
                      placeholder={
                        txType === 'expense'
                          ? 'เช่น ข้าวกลางวัน, ค่ารถไฟฟ้า, ค่าเน็ต…'
                          : 'เช่น เงินเดือนงวดนี้, ค่าจ้างออกแบบ…'
                      }
                      className="w-full rounded-xl border border-[#b3d7ff] bg-white px-3.5 py-2.5 text-sm text-[#001f4d] placeholder:text-[#00509e]/55 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0066cc]"
                    />
                  </div>

                  {formError ? (
                    <p id="finance-amount-error" role="alert" className="text-xs font-medium text-[#991b1b]">
                      {formError}
                    </p>
                  ) : null}

                  <button
                    type="submit"
                    className={`w-full inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold text-white transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 ${
                      txType === 'expense'
                        ? 'bg-[#0066cc] hover:bg-[#00509e] focus-visible:ring-[#0066cc]'
                        : 'bg-[#0f766e] hover:bg-[#115e59] focus-visible:ring-[#0f766e]'
                    }`}
                  >
                    <Plus className="h-4 w-4" aria-hidden="true" />
                    <span>{txType === 'expense' ? 'บันทึกรายจ่าย' : 'บันทึกรายรับ'}</span>
                  </button>
                </form>
              </section>

              {/* Payroll Link Card */}
              <section
                aria-labelledby="payroll-link-heading"
                className="rounded-2xl bg-white border border-[#b3d7ff] shadow-[0_8px_24px_-12px_rgba(0,31,77,0.1)] p-5"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-2.5 min-w-0">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#e0f0ff] text-[#0066cc]">
                      <Clock className="h-4 w-4" aria-hidden="true" />
                    </div>
                    <div className="min-w-0">
                      <h2 id="payroll-link-heading" className="text-sm font-bold text-[#001f4d]">
                        เชื่อมข้อมูลจากลงเวลาทำงาน
                      </h2>
                      <p className="mt-0.5 text-xs text-[#003d80]">
                        รอบ {payrollRef.cycleLabel} ({payrollRef.workDays} วันทำงาน)
                      </p>
                    </div>
                  </div>
                  <span className="font-mono text-sm font-bold text-[#001f4d] tabular-nums shrink-0">
                    {formatCurrency(payrollRef.netPay)}
                  </span>
                </div>

                <div className="mt-4 flex flex-wrap items-center gap-2">
                  {payrollRef.netPay > 0 ? (
                    <button
                      type="button"
                      onClick={actions.importCurrentPayrollAsIncome}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#e6f7f5] hover:bg-[#d1f2ee] border border-[#99dcd4] px-3.5 py-2 text-xs font-semibold text-[#115e59] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0f766e]"
                    >
                      <ArrowDownLeft className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>ดึงยอดนี้บันทึกเป็นรายรับ</span>
                    </button>
                  ) : null}
                  <AppLink
                    href="/time?tab=payroll"
                    className="inline-flex items-center gap-1 rounded-xl border border-[#b3d7ff] bg-[#eef6ff] hover:bg-[#e0f0ff] px-3.5 py-2 text-xs font-medium text-[#003d80] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0066cc]"
                  >
                    <span>ดูสรุปเงินเดือนใน /time</span>
                  </AppLink>
                </div>
              </section>
            </div>

            {/* Right (7 cols): Monthly Summary, Breakdown, and History */}
            <div className="lg:col-span-7 space-y-5">
              {/* Hairline-divided 3-metric Summary */}
              <section
                aria-label="สรุปรายรับรายจ่ายประจำเดือน"
                className="rounded-2xl bg-white border border-[#b3d7ff] shadow-[0_8px_24px_-12px_rgba(0,31,77,0.14)] overflow-hidden"
              >
                <dl className="grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-[#e0f0ff]">
                  <div className="px-5 py-4 min-w-0">
                    <dt className="text-xs font-medium text-[#00509e]">รายรับเดือนนี้</dt>
                    <dd className="mt-1 text-xl font-bold text-[#0f766e] tabular-nums truncate">
                      {formatCurrency(summary.totalIncome)}
                    </dd>
                  </div>
                  <div className="px-5 py-4 min-w-0">
                    <dt className="text-xs font-medium text-[#00509e]">รายจ่ายเดือนนี้</dt>
                    <dd className="mt-1 text-xl font-bold text-[#991b1b] tabular-nums truncate">
                      {formatCurrency(summary.totalExpense)}
                    </dd>
                  </div>
                  <div className="px-5 py-4 min-w-0 bg-[#eef6ff]/50">
                    <dt className="text-xs font-medium text-[#00509e]">คงเหลือสุทธิ</dt>
                    <dd
                      className={`mt-1 text-xl font-bold tabular-nums truncate ${
                        summary.netBalance < 0 ? 'text-[#991b1b]' : 'text-[#001f4d]'
                      }`}
                    >
                      {formatCurrency(summary.netBalance)}
                    </dd>
                    {summary.savingsRate !== null ? (
                      <p className="mt-0.5 text-[11px] text-[#003d80] tabular-nums">
                        ออมได้ {summary.savingsRate}% ของรายรับ
                      </p>
                    ) : null}
                  </div>
                </dl>

                {/* Expense Category Breakdown */}
                {summary.expenseBreakdown.length > 0 ? (
                  <div className="px-5 py-4 border-t border-[#e0f0ff] space-y-3">
                    <h2 className="text-xs font-semibold text-[#00509e]">
                      สัดส่วนรายจ่ายตามหมวดหมู่
                    </h2>
                    <ul className="space-y-2.5">
                      {summary.expenseBreakdown.map((item) => {
                        const metaCat = CATEGORY_MAP[item.category];
                        return (
                          <li key={item.category} className="space-y-1">
                            <div className="flex items-center justify-between gap-2 text-xs">
                              <span className="font-medium text-[#001f4d] truncate">
                                {item.label}{' '}
                                <span className="text-[#00509e] font-normal">
                                  ({item.count} รายการ)
                                </span>
                              </span>
                              <span className="font-mono font-semibold text-[#001f4d] tabular-nums shrink-0">
                                {formatCurrency(item.total)} · {item.percent}%
                              </span>
                            </div>
                            <div
                              role="progressbar"
                              aria-label={item.label}
                              aria-valuenow={Math.round(item.percent)}
                              aria-valuemin={0}
                              aria-valuemax={100}
                              className="h-2 w-full rounded-full bg-[#e0f0ff] overflow-hidden"
                            >
                              <div
                                className={`h-full rounded-full ${metaCat?.barClass ?? 'bg-[#0066cc]'}`}
                                style={{ width: `${Math.min(100, Math.max(2, item.percent))}%` }}
                              />
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                ) : null}
              </section>

              {/* End-of-Month Closing Recap */}
              <section
                aria-labelledby="monthly-recap-heading"
                className="rounded-2xl bg-white border border-[#b3d7ff] shadow-[0_8px_24px_-12px_rgba(0,31,77,0.12)] overflow-hidden"
              >
                <div className="px-5 py-4 border-b border-[#e0f0ff] flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex items-center gap-2 min-w-0">
                    <FileText className="h-4 w-4 text-[#0066cc] shrink-0" aria-hidden="true" />
                    <h2 id="monthly-recap-heading" className="text-base font-bold text-[#001f4d] truncate">
                      สรุปปิดเดือน {closingReport.monthLabel}
                    </h2>
                    <span
                      className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                        closingReport.isClosedMonth
                          ? 'bg-[#e6f7f5] text-[#115e59]'
                          : 'bg-[#e0f0ff] text-[#003d80]'
                      }`}
                    >
                      {closingReport.isClosedMonth ? 'ปิดเดือนแล้ว' : 'สรุป ณ ปัจจุบัน'}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => void handleCopyReport()}
                      className="inline-flex min-h-9 items-center gap-1.5 rounded-xl border border-[#b3d7ff] bg-[#eef6ff] hover:bg-[#e0f0ff] px-3 py-1.5 text-xs font-semibold text-[#001f4d] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0066cc]"
                    >
                      {copiedReport ? (
                        <Check className="h-3.5 w-3.5 text-[#0f766e]" aria-hidden="true" />
                      ) : (
                        <Copy className="h-3.5 w-3.5 text-[#00509e]" aria-hidden="true" />
                      )}
                      <span>{copiedReport ? 'คัดลอกสรุปแล้ว' : 'คัดลอกสรุป'}</span>
                    </button>

                    <button
                      type="button"
                      disabled={exportingMonthExcel}
                      onClick={() => void handleExportMonthExcel()}
                      className="inline-flex min-h-9 items-center gap-1.5 rounded-xl bg-[#001f4d] hover:bg-[#003d80] disabled:opacity-60 px-3 py-1.5 text-xs font-semibold text-white transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0066cc]"
                    >
                      <FileSpreadsheet className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{exportingMonthExcel ? 'กำลังส่งออก…' : 'ส่งออก .xlsx'}</span>
                    </button>
                  </div>
                </div>

                {/* Highlights & Comparison */}
                <dl className="grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-[#e0f0ff] bg-[#eef6ff]/40">
                  <div className="px-5 py-3.5 min-w-0">
                    <dt className="text-xs font-medium text-[#00509e]">เทียบเดือนก่อน (รายจ่าย)</dt>
                    <dd
                      className={`mt-1 text-sm font-bold tabular-nums ${
                        closingReport.expenseDelta > 0
                          ? 'text-[#991b1b]'
                          : closingReport.expenseDelta < 0
                            ? 'text-[#0f766e]'
                            : 'text-[#001f4d]'
                      }`}
                    >
                      {formatDelta(closingReport.expenseDelta)}
                    </dd>
                    <p className="mt-0.5 text-[11px] text-[#003d80] tabular-nums">
                      รายรับ {formatDelta(closingReport.incomeDelta)}
                    </p>
                  </div>

                  <div className="px-5 py-3.5 min-w-0">
                    <dt className="text-xs font-medium text-[#00509e]">เฉลี่ยรายจ่ายต่อวัน</dt>
                    <dd className="mt-1 text-sm font-bold text-[#001f4d] tabular-nums">
                      {formatCurrency(closingReport.avgDailyExpense)}
                    </dd>
                    <p className="mt-0.5 text-[11px] text-[#003d80] truncate">
                      {closingReport.topExpenseCategory
                        ? `หมวดสูงสุด: ${closingReport.topExpenseCategory.label}`
                        : 'ยังไม่มีรายจ่าย'}
                    </p>
                  </div>

                  <div className="px-5 py-3.5 min-w-0">
                    <dt className="text-xs font-medium text-[#00509e]">วันที่ใช้จ่ายสูงสุด</dt>
                    <dd className="mt-1 text-sm font-bold text-[#001f4d] tabular-nums">
                      {closingReport.highestExpenseDay
                        ? formatCurrency(closingReport.highestExpenseDay.total)
                        : '—'}
                    </dd>
                    <p className="mt-0.5 text-[11px] text-[#003d80] truncate">
                      {closingReport.highestExpenseDay
                        ? formatThaiDate(closingReport.highestExpenseDay.date)
                        : 'ยังไม่มีข้อมูล'}
                    </p>
                  </div>
                </dl>

                {/* Monthly History Comparison Table */}
                {allMonthlySummaries.length > 1 ? (
                  <div className="border-t border-[#e0f0ff] overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="bg-[#eef6ff]/70 text-[11px] font-semibold text-[#00509e] border-b border-[#e0f0ff]">
                          <th scope="col" className="px-5 py-2.5">เดือน</th>
                          <th scope="col" className="px-3 py-2.5 text-right">รายรับ</th>
                          <th scope="col" className="px-3 py-2.5 text-right">รายจ่าย</th>
                          <th scope="col" className="px-5 py-2.5 text-right">คงเหลือ</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#e0f0ff] text-xs">
                        {allMonthlySummaries.map((item) => {
                          const parsed = parseMonthKey(item.monthKey);
                          const label = parsed
                            ? formatThaiMonthYear(parsed.year, parsed.month)
                            : item.monthKey;
                          const isCurrentView = item.monthKey === meta.monthKey;
                          return (
                            <tr
                              key={item.monthKey}
                              className={isCurrentView ? 'bg-[#e0f0ff]/45 font-semibold' : 'hover:bg-[#eef6ff]/50'}
                            >
                              <td className="px-5 py-2.5">
                                <button
                                  type="button"
                                  onClick={() => actions.goToMonthKey(item.monthKey)}
                                  className="text-left text-[#001f4d] hover:text-[#0066cc] hover:underline cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0066cc] rounded"
                                >
                                  {label}
                                </button>
                              </td>
                              <td className="px-3 py-2.5 text-right font-mono text-[#0f766e] tabular-nums">
                                {formatCurrency(item.totalIncome)}
                              </td>
                              <td className="px-3 py-2.5 text-right font-mono text-[#991b1b] tabular-nums">
                                {formatCurrency(item.totalExpense)}
                              </td>
                              <td
                                className={`px-5 py-2.5 text-right font-mono tabular-nums ${
                                  item.netBalance < 0 ? 'text-[#991b1b]' : 'text-[#001f4d]'
                                }`}
                              >
                                {formatCurrency(item.netBalance)}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                ) : null}
              </section>

              {/* Transaction History */}
              <section
                aria-labelledby="tx-history-heading"
                className="rounded-2xl bg-white border border-[#b3d7ff] shadow-[0_8px_24px_-12px_rgba(0,31,77,0.12)] overflow-hidden"
              >
                <div className="px-5 py-4 border-b border-[#e0f0ff] flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <h2 id="tx-history-heading" className="text-base font-bold text-[#001f4d]">
                    รายการเดือนนี้
                  </h2>

                  <div className="flex flex-wrap items-center gap-2">
                    <div className="relative flex-1 sm:flex-initial">
                      <label htmlFor="finance-search" className="sr-only">
                        ค้นหารายการรายรับรายจ่าย
                      </label>
                      <Search
                        className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-[#00509e]"
                        aria-hidden="true"
                      />
                      <input
                        id="finance-search"
                        name="finance-search"
                        type="search"
                        autoComplete="off"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="ค้นหารายการ…"
                        className="w-full sm:w-44 rounded-xl border border-[#b3d7ff] bg-[#eef6ff]/50 pl-8 pr-3 py-1.5 text-xs text-[#001f4d] placeholder:text-[#00509e]/65 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0066cc]"
                      />
                    </div>

                    <div
                      role="group"
                      aria-label="กรองประเภทรายการ"
                      className="inline-flex rounded-xl bg-[#eef6ff] p-0.5 border border-[#b3d7ff]"
                    >
                      {(
                        [
                          { id: 'all', label: 'ทั้งหมด' },
                          { id: 'expense', label: 'รายจ่าย' },
                          { id: 'income', label: 'รายรับ' },
                        ] as const
                      ).map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setTypeFilter(opt.id)}
                          aria-pressed={typeFilter === opt.id}
                          className={`rounded-lg px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0066cc] ${
                            typeFilter === opt.id
                              ? 'bg-[#001f4d] text-white'
                              : 'text-[#003d80] hover:text-[#001f4d]'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {groupedByDate.length > 0 ? (
                  <div className="divide-y divide-[#e0f0ff]">
                    {groupedByDate.map((group) => (
                      <div key={group.dateKey}>
                        <div className="px-5 py-2 bg-[#eef6ff]/60 text-xs font-semibold text-[#003d80]">
                          {formatThaiWeekdayDate(group.dateKey)}
                        </div>
                        <ul className="divide-y divide-[#e0f0ff]">
                          {group.items.map((tx) => {
                            const cat = CATEGORY_MAP[tx.category];
                            return (
                              <li
                                key={tx.id}
                                className="px-5 py-3 flex items-center justify-between gap-3 hover:bg-[#eef6ff]/35 transition-colors"
                              >
                                <div className="min-w-0 flex-1">
                                  <div className="flex items-center gap-2 min-w-0">
                                    <span
                                      className={`shrink-0 rounded-md border px-2 py-0.5 text-[11px] font-medium ${cat?.badgeClass ?? 'bg-[#eef6ff] text-[#003d80] border-[#b3d7ff]'}`}
                                    >
                                      {cat?.label ?? tx.category}
                                    </span>
                                    <span className="text-sm font-medium text-[#001f4d] truncate">
                                      {tx.note || cat?.label || 'รายการ'}
                                    </span>
                                  </div>
                                </div>

                                <div className="flex items-center gap-2 shrink-0">
                                  <span
                                    className={`font-mono text-sm font-bold tabular-nums ${
                                      tx.type === 'income' ? 'text-[#0f766e]' : 'text-[#991b1b]'
                                    }`}
                                  >
                                    {tx.type === 'income' ? '+' : '-'}
                                    {formatCurrency(tx.amount)}
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => actions.deleteTransaction(tx.id)}
                                    aria-label={`ลบรายการ: ${tx.note || cat?.label || tx.amount}`}
                                    className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-[#00509e] hover:bg-[#feeceb] hover:text-[#991b1b] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0066cc]"
                                  >
                                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                                  </button>
                                </div>
                              </li>
                            );
                          })}
                        </ul>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="px-5 py-10 text-center text-sm text-[#00509e]">
                    {meta.monthTransactions.length === 0
                      ? 'ยังไม่มีรายการรายรับ-รายจ่ายในเดือนนี้ — เริ่มบันทึกจากฟอร์มด้านซ้ายได้เลย'
                      : 'ไม่พบรายการที่ตรงกับเงื่อนไขการค้นหา'}
                  </div>
                )}
              </section>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}

export function FinanceApp() {
  return (
    <FinanceProvider>
      <FinanceWorkspace />
    </FinanceProvider>
  );
}

export default FinanceApp;
