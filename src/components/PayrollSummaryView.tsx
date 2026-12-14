import { useMemo } from 'react';
import {
  BarChart3,
  CalendarRange,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  FileSpreadsheet,
  Landmark,
  MinusCircle,
  ReceiptText,
  ShieldCheck,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import { usePayroll } from '../context/PayrollContext';
import {
  formatCurrency,
  formatDecimal,
  formatHoursMinutes,
  formatThaiDate,
  formatThaiTime,
  getAdjacentCycle,
} from '../lib/payroll';

export function PayrollSummaryView() {
  const { state, actions, meta } = usePayroll();
  const summary = meta.selectedSummary;

  const dailyBars = useMemo(() => {
    const byDate = new Map<string, { date: string; minutes: number; pay: number }>();
    for (const log of summary.logs) {
      const existing = byDate.get(log.date);
      if (existing) {
        existing.minutes += log.netWorkMinutes;
        existing.pay += log.dailyPay;
      } else {
        byDate.set(log.date, {
          date: log.date,
          minutes: log.netWorkMinutes,
          pay: log.dailyPay,
        });
      }
    }
    return Array.from(byDate.values()).toSorted((a, b) => a.date.localeCompare(b.date));
  }, [summary.logs]);

  const maxDailyPay = dailyBars.reduce((max, d) => Math.max(max, d.pay), 0) || 1;

  const handleStepCycle = (offset: number) => {
    const target = getAdjacentCycle(meta.selectedCycle, offset, state.settings.cycleStartDay);
    actions.setSelectedCycleKey(target.key);
  };

  const ssoFormula = !state.settings.socialSecurity.enabled
    ? 'ปิดการใช้งาน'
    : state.settings.socialSecurity.mode === 'fixed'
      ? `ยอดคงที่ ${formatCurrency(state.settings.socialSecurity.value)}`
      : `${state.settings.socialSecurity.value}%${
          state.settings.socialSecurity.cap
            ? ` (สูงสุด ${formatCurrency(state.settings.socialSecurity.cap)})`
            : ''
        }`;

  const taxFormula = !state.settings.tax.enabled
    ? 'ปิดการใช้งาน'
    : state.settings.tax.mode === 'fixed'
      ? `ยอดคงที่ ${formatCurrency(state.settings.tax.value)}`
      : `${state.settings.tax.value}% ของรายได้รวม`;

  return (
    <div className="space-y-6">
      {/* Header & Cycle Switcher */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#001f4d] heading-balance">
            สรุปรอบเงินเดือน
          </h1>
          <p className="mt-1 text-sm text-[#00509e]">
            คำนวณรายได้รวม หักประกันสังคมและภาษี ตามรอบตัดเงินเดือนที่ตั้งไว้
          </p>
        </div>

        <button
          type="button"
          onClick={actions.exportExcel}
          className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[#0066cc] hover:bg-[#00509e] px-5 py-2.5 text-sm font-semibold text-white shadow-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4da6ff] cursor-pointer"
        >
          <FileSpreadsheet className="h-4 w-4" aria-hidden="true" />
          <span>ส่งออกสรุปเป็น Excel (.xlsx)</span>
        </button>
      </div>

      {/* Cycle Navigation Strip */}
      <div className="rounded-2xl bg-white border border-[#b3d7ff] p-3.5 shadow-xs flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => handleStepCycle(-1)}
          aria-label="รอบเงินเดือนก่อนหน้า"
          className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#e0f0ff] hover:bg-[#b3d7ff] text-[#001f4d] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0066cc] cursor-pointer"
        >
          <ChevronLeft className="h-5 w-5" aria-hidden="true" />
        </button>

        <div className="text-center min-w-0">
          <div className="inline-flex items-center justify-center gap-1.5 text-xs font-medium text-[#00509e]">
            <CalendarRange className="h-3.5 w-3.5 text-[#0066cc]" aria-hidden="true" />
            <span>รอบตัดเงินเดือนที่เลือก</span>
          </div>
          <div className="text-base sm:text-lg font-bold text-[#001f4d] truncate">
            {summary.cycle.label}
          </div>
        </div>

        <button
          type="button"
          onClick={() => handleStepCycle(1)}
          aria-label="รอบเงินเดือนถัดไป"
          className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#e0f0ff] hover:bg-[#b3d7ff] text-[#001f4d] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0066cc] cursor-pointer"
        >
          <ChevronRight className="h-5 w-5" aria-hidden="true" />
        </button>
      </div>

      {/* Payslip + Daily Chart Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Payslip Ledger */}
        <section
          aria-label="สลิปสรุปเงินเดือน"
          className="lg:col-span-7 rounded-2xl bg-white border border-[#b3d7ff] shadow-xs overflow-hidden"
        >
          <div className="bg-[#001f4d] px-6 py-5 text-white flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="inline-flex items-center gap-2 text-base font-bold text-white">
                <ReceiptText className="h-4 w-4 text-[#4da6ff]" aria-hidden="true" />
                <span>สลิปคำนวณเงินเดือนสุทธิ</span>
              </h2>
              <p className="mt-0.5 text-xs text-[#b3d7ff] tabular-nums">
                ทำงาน {summary.workDays} วัน ({summary.shiftCount} กะ) · รวม{' '}
                {formatHoursMinutes(summary.totalWorkMinutes)} ({formatDecimal(summary.totalHours)} ชม.)
              </p>
            </div>
            <div className="text-right">
              <div className="text-xs text-[#80bfff]">เงินเดือนสุทธิที่จะได้รับ</div>
              <div className="text-3xl font-bold text-white tabular-nums">
                {formatCurrency(summary.netPay)}
              </div>
            </div>
          </div>

          <dl className="divide-y divide-[#e0f0ff] px-6 py-2 text-sm">
            <div className="py-3.5 flex items-center justify-between gap-4">
              <div className="flex items-start gap-2.5">
                <TrendingUp className="mt-0.5 h-4 w-4 text-[#0066cc] shrink-0" aria-hidden="true" />
                <div>
                  <dt className="font-medium text-[#001f4d]">รายได้รวมก่อนหัก (Gross Pay)</dt>
                  <dd className="text-xs text-[#00509e] tabular-nums">
                    จากชั่วโมงทำงานสุทธิ {formatDecimal(summary.totalHours)} ชม.
                  </dd>
                </div>
              </div>
              <dd className="font-semibold text-[#001f4d] tabular-nums">
                {formatCurrency(summary.grossPay)}
              </dd>
            </div>

            <div className="py-3.5 flex items-center justify-between gap-4">
              <div className="flex items-start gap-2.5">
                <ShieldCheck className="mt-0.5 h-4 w-4 text-[#00509e] shrink-0" aria-hidden="true" />
                <div>
                  <dt className="font-medium text-[#002d66]">หักประกันสังคม</dt>
                  <dd className="text-xs text-[#00509e]">{ssoFormula}</dd>
                </div>
              </div>
              <dd className="font-medium text-[#003d80] tabular-nums">
                −{formatCurrency(summary.socialSecurityDeduction)}
              </dd>
            </div>

            <div className="py-3.5 flex items-center justify-between gap-4">
              <div className="flex items-start gap-2.5">
                <Landmark className="mt-0.5 h-4 w-4 text-[#00509e] shrink-0" aria-hidden="true" />
                <div>
                  <dt className="font-medium text-[#002d66]">หักภาษี</dt>
                  <dd className="text-xs text-[#00509e]">{taxFormula}</dd>
                </div>
              </div>
              <dd className="font-medium text-[#003d80] tabular-nums">
                −{formatCurrency(summary.taxDeduction)}
              </dd>
            </div>

            <div className="py-3.5 flex items-center justify-between gap-4">
              <dt className="inline-flex items-center gap-2.5 font-medium text-[#002d66]">
                <MinusCircle className="h-4 w-4 text-[#00509e] shrink-0" aria-hidden="true" />
                <span>รวมรายการหักทั้งหมด</span>
              </dt>
              <dd className="font-semibold text-[#003d80] tabular-nums">
                −{formatCurrency(summary.totalDeductions)}
              </dd>
            </div>

            <div className="py-4 flex items-center justify-between gap-4">
              <dt className="inline-flex items-center gap-2.5 text-base font-bold text-[#001f4d]">
                <Wallet className="h-5 w-5 text-[#0066cc] shrink-0" aria-hidden="true" />
                <span>ยอดรับสุทธิ (Net Pay)</span>
              </dt>
              <dd className="text-2xl font-bold text-[#0066cc] tabular-nums">
                {formatCurrency(summary.netPay)}
              </dd>
            </div>
          </dl>
        </section>

        {/* Daily Earnings Breakdown Chart */}
        <section
          aria-label="กราฟรายได้รายวันในรอบนี้"
          className="lg:col-span-5 rounded-2xl bg-white border border-[#b3d7ff] p-6 shadow-xs flex flex-col"
        >
          <h2 className="inline-flex items-center gap-2 text-base font-bold text-[#001f4d]">
            <BarChart3 className="h-4 w-4 text-[#0066cc]" aria-hidden="true" />
            <span>รายได้แต่ละวันในรอบนี้</span>
          </h2>
          <p className="mt-1 text-xs text-[#00509e]">
            เปรียบเทียบชั่วโมงและรายได้รายวัน
          </p>

          {dailyBars.length === 0 ? (
            <div className="mt-6 flex-1 flex items-center justify-center rounded-xl bg-[#e0f0ff]/50 border border-dashed border-[#80bfff] p-6 text-center text-sm text-[#00509e]">
              ยังไม่มีข้อมูลการทำงานในรอบนี้
            </div>
          ) : (
            <div className="mt-5 space-y-3 overflow-y-auto max-h-[340px] pr-1">
              {dailyBars.map((day) => {
                const widthPct = Math.max(8, Math.round((day.pay / maxDailyPay) * 100));
                return (
                  <div key={day.date} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-[#002d66]">{formatThaiDate(day.date)}</span>
                      <span className="tabular-nums text-[#001f4d] font-semibold">
                        {formatCurrency(day.pay)}{' '}
                        <span className="font-normal text-[#00509e]">
                          ({formatHoursMinutes(day.minutes)})
                        </span>
                      </span>
                    </div>
                    <div className="h-3 w-full rounded-full bg-[#e0f0ff] overflow-hidden">
                      <div
                        className="h-full rounded-full bg-[#0066cc] transition-[width] duration-300"
                        style={{ width: `${widthPct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>

      {/* Detailed Shifts in This Cycle */}
      <section
        aria-label="รายการกะในรอบเงินเดือนนี้"
        className="rounded-2xl bg-white border border-[#b3d7ff] shadow-xs overflow-hidden"
      >
        <div className="px-6 py-4 border-b border-[#e0f0ff] flex items-center justify-between">
          <h2 className="inline-flex items-center gap-2 text-base font-bold text-[#001f4d]">
            <ClipboardList className="h-4 w-4 text-[#0066cc]" aria-hidden="true" />
            <span>รายละเอียดวันทำงานในรอบนี้</span>
          </h2>
          <span className="text-xs font-medium text-[#00509e] tabular-nums">
            {summary.logs.length} กะ
          </span>
        </div>

        {summary.logs.length === 0 ? (
          <div className="p-8 text-center text-sm text-[#00509e]">
            ไม่มีบันทึกเวลาในช่วง {summary.cycle.label}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm border-collapse">
              <thead>
                <tr className="bg-[#e0f0ff]/70 border-b border-[#b3d7ff] text-xs font-semibold text-[#002d66]">
                  <th scope="col" className="px-4 py-3">วันที่</th>
                  <th scope="col" className="px-4 py-3">เข้า – ออก</th>
                  <th scope="col" className="px-4 py-3">ทำงานสุทธิ</th>
                  <th scope="col" className="px-4 py-3 text-right">เรต/ชม.</th>
                  <th scope="col" className="px-4 py-3 text-right">รายได้</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#e0f0ff]">
                {summary.logs.map((log) => (
                  <tr key={log.id} className="hover:bg-[#e0f0ff]/40 transition-colors">
                    <td className="px-4 py-3 whitespace-nowrap font-medium text-[#001f4d]">
                      {formatThaiDate(log.date)}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap font-mono text-xs text-[#002d66] tabular-nums">
                      {formatThaiTime(log.clockIn)} – {formatThaiTime(log.clockOut)}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap text-[#001f4d] tabular-nums">
                      {formatHoursMinutes(log.netWorkMinutes)}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap text-right text-[#00509e] tabular-nums">
                      {formatCurrency(log.hourlyRate)}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap text-right font-semibold text-[#0066cc] tabular-nums">
                      {formatCurrency(log.dailyPay)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
