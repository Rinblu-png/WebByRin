import { useEffect, useState } from 'react';
import {
  ArrowRight,
  Banknote,
  CalendarRange,
  CheckCircle2,
  Clock,
  Coffee,
  History,
  LogIn,
  LogOut,
  Play,
  ReceiptText,
  Timer,
  Wallet,
  X,
} from 'lucide-react';
import { usePayroll } from '../context/PayrollContext';
import {
  calculatePayFromMinutes,
  calculateShiftDurationsMs,
  formatCurrency,
  formatDurationHMS,
  formatHoursMinutes,
  formatThaiTime,
  formatThaiWeekdayDate,
} from '../lib/payroll';

function CurrentTimeLabel() {
  const [nowIso, setNowIso] = useState<string>(() => new Date().toISOString());

  useEffect(() => {
    const interval = window.setInterval(() => {
      setNowIso(new Date().toISOString());
    }, 15000);
    return () => window.clearInterval(interval);
  }, []);

  return (
    <span className="font-mono tabular-nums font-medium text-[#002d66]">
      {formatThaiTime(nowIso)}
    </span>
  );
}

export function TimeClockView() {
  const { state, actions, meta } = usePayroll();
  const activeShift = state.activeShift;
  const isShiftRunning = activeShift !== null;
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [idleNote, setIdleNote] = useState('');

  useEffect(() => {
    if (!isShiftRunning) return;
    setNowMs(Date.now());
    const interval = window.setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => window.clearInterval(interval);
  }, [isShiftRunning]);

  const nowIso = new Date(nowMs).toISOString();

  const liveDurations = activeShift
    ? calculateShiftDurationsMs(activeShift.clockIn, nowIso, activeShift.breaks)
    : { netWorkMs: 0, totalBreakMs: 0 };

  const liveNetMinutes = liveDurations.netWorkMs / 60000;
  const liveEarnings = activeShift
    ? calculatePayFromMinutes(liveNetMinutes, activeShift.hourlyRate)
    : 0;

  const activeBreak =
    activeShift?.status === 'on_break'
      ? activeShift.breaks[activeShift.breaks.length - 1]
      : null;

  const currentBreakMs = activeBreak
    ? Math.max(0, nowMs - new Date(activeBreak.start).getTime())
    : 0;

  const todayCompletedMinutes = meta.todayLogs.reduce((sum, l) => sum + l.netWorkMinutes, 0);
  const todayCompletedPay = meta.todayLogs.reduce((sum, l) => sum + l.dailyPay, 0);

  const handleClockIn = () => {
    actions.clockIn(idleNote.trim());
    setIdleNote('');
  };

  return (
    <div className="space-y-5">
      {/* Page Header */}
      <div className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#001f4d] heading-balance">
            ลงเวลาทำงาน
          </h1>
          <p className="mt-1 text-sm text-[#00509e]">
            {formatThaiWeekdayDate(meta.todayDateKey)} · เวลาปัจจุบัน <CurrentTimeLabel />
          </p>
        </div>

        <div className="inline-flex items-center gap-2 rounded-xl bg-white border border-[#b3d7ff] px-3.5 py-2 text-sm text-[#003d80] tabular-nums shadow-xs">
          <Banknote className="h-4 w-4 text-[#0066cc] shrink-0" aria-hidden="true" />
          <span>
            เรตค่าจ้างปัจจุบัน:{' '}
            <span className="font-semibold text-[#001f4d]">
              {formatCurrency(state.settings.hourlyRate)} / ชม.
            </span>
          </span>
        </div>
      </div>

      {/* Just Completed Shift Summary Banner */}
      {state.lastCompletedLog ? (
        <section
          aria-label="สรุปผลหลังออกงาน"
          className="rounded-2xl bg-white border-2 border-[#0066cc] p-5 shadow-sm"
        >
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-start gap-3">
              <div className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#e0f0ff] text-[#0066cc]">
                <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
              </div>
              <div>
                <h2 className="text-lg font-bold text-[#001f4d]">
                  สรุปการทำงานวันนี้เรียบร้อยแล้ว
                </h2>
                <p className="mt-0.5 text-sm text-[#00509e]">
                  เข้างาน {formatThaiTime(state.lastCompletedLog.clockIn)} – ออกงาน{' '}
                  {formatThaiTime(state.lastCompletedLog.clockOut)}
                  {state.lastCompletedLog.totalBreakMinutes > 0
                    ? ` (พักเบรค ${formatHoursMinutes(state.lastCompletedLog.totalBreakMinutes)})`
                    : ''}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={actions.clearLastCompletedLog}
              aria-label="ปิดสรุปวันนี้"
              className="rounded-lg p-1.5 text-[#00509e] hover:bg-[#e0f0ff] hover:text-[#001f4d] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0066cc] cursor-pointer"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <div className="mt-4 grid grid-cols-1 sm:grid-cols-3 gap-3 pt-4 border-t border-[#b3d7ff]">
            <div className="rounded-xl bg-[#e0f0ff]/60 px-4 py-3">
              <div className="flex items-center gap-1.5 text-xs font-medium text-[#00509e]">
                <Clock className="h-3.5 w-3.5 text-[#0066cc]" aria-hidden="true" />
                <span>เวลาทำงานสุทธิ</span>
              </div>
              <div className="mt-1 text-xl font-bold text-[#001f4d] tabular-nums">
                {formatHoursMinutes(state.lastCompletedLog.netWorkMinutes)}
              </div>
            </div>
            <div className="rounded-xl bg-[#e0f0ff]/60 px-4 py-3">
              <div className="flex items-center gap-1.5 text-xs font-medium text-[#00509e]">
                <Coffee className="h-3.5 w-3.5 text-[#0066cc]" aria-hidden="true" />
                <span>พักเบรครวม</span>
              </div>
              <div className="mt-1 text-xl font-bold text-[#003d80] tabular-nums">
                {formatHoursMinutes(state.lastCompletedLog.totalBreakMinutes)}
              </div>
            </div>
            <div className="rounded-xl bg-[#001f4d] px-4 py-3 text-white">
              <div className="flex items-center gap-1.5 text-xs font-medium text-[#b3d7ff]">
                <Wallet className="h-3.5 w-3.5 text-[#4da6ff]" aria-hidden="true" />
                <span>รายได้กะนี้</span>
              </div>
              <div className="mt-1 text-xl font-bold text-white tabular-nums">
                {formatCurrency(state.lastCompletedLog.dailyPay)}
              </div>
            </div>
          </div>
        </section>
      ) : null}

      {/* Main Time Clock Panel */}
      <section
        aria-label="นาฬิกาจับเวลาทำงาน"
        className="rounded-2xl bg-[#001f4d] text-white p-5 sm:p-6 shadow-md border border-[#003d80]"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex items-center gap-2 rounded-full bg-[#002d66] border border-[#00509e] px-3.5 py-1.5 text-xs font-medium text-[#e0f0ff]">
            <span
              className={`h-2 w-2 rounded-full ${
                !activeShift
                  ? 'bg-[#80bfff]'
                  : activeShift.status === 'working'
                    ? 'bg-[#4da6ff] animate-live-dot'
                    : 'bg-[#b3d7ff] animate-live-dot'
              }`}
              aria-hidden="true"
            />
            <span>
              {!activeShift
                ? 'สถานะ: ยังไม่ได้เข้างาน'
                : activeShift.status === 'working'
                  ? 'สถานะ: กำลังนับเวลาทำงาน'
                  : 'สถานะ: กำลังพักเบรค (หยุดนับเวลาชั่วคราว)'}
            </span>
          </div>

          {activeShift ? (
            <div className="text-xs text-[#b3d7ff] tabular-nums">
              เริ่มเข้างานเวลา {formatThaiTime(activeShift.clockIn)}
            </div>
          ) : null}
        </div>

        {/* Digital Timer & Live Earnings */}
        <div className="mt-6 grid grid-cols-1 md:grid-cols-12 gap-6 items-end">
          <div className="md:col-span-7">
            <div className="text-xs font-medium text-[#80bfff]">
              เวลาทำงานสะสมกะนี้ (ไม่รวมเวลาพักเบรค)
            </div>
            <div
              className="mt-1 font-mono text-5xl sm:text-6xl font-semibold tracking-tight tabular-nums text-white"
              aria-live="off"
            >
              {formatDurationHMS(liveDurations.netWorkMs)}
            </div>

            {activeShift?.status === 'on_break' ? (
              <div className="mt-3 inline-flex items-center gap-2 rounded-lg bg-[#003d80] px-3 py-1.5 text-sm text-[#e0f0ff]">
                <Coffee className="h-4 w-4 text-[#80bfff]" aria-hidden="true" />
                <span>
                  พักเบรครอบนี้แล้ว{' '}
                  <strong className="font-mono tabular-nums text-white">
                    {formatDurationHMS(currentBreakMs)}
                  </strong>
                </span>
              </div>
            ) : activeShift && liveDurations.totalBreakMs > 0 ? (
              <div className="mt-2 text-xs text-[#b3d7ff] tabular-nums">
                พักเบรคสะสมแล้ว {formatHoursMinutes(liveDurations.totalBreakMs / 60000)}
              </div>
            ) : null}
          </div>

          <div className="md:col-span-5 rounded-xl bg-[#002d66] border border-[#00509e] p-4">
            <div className="text-xs font-medium text-[#b3d7ff]">รายได้กะนี้ (คำนวณสด)</div>
            <div className="mt-1 text-3xl font-bold text-white tabular-nums">
              {formatCurrency(liveEarnings)}
            </div>
            <div className="mt-1 text-xs text-[#80bfff] tabular-nums">
              คิดที่ {formatCurrency(activeShift?.hourlyRate ?? state.settings.hourlyRate)} / ชม.
            </div>
          </div>
        </div>

        {/* Note Input */}
        <div className="mt-6">
          <label htmlFor="shift-note" className="block text-xs font-medium text-[#b3d7ff] mb-1.5">
            หมายเหตุกะนี้ (ไม่บังคับ)
          </label>
          <input
            id="shift-note"
            name="shiftNote"
            type="text"
            autoComplete="off"
            value={activeShift ? activeShift.note : idleNote}
            onChange={(e) =>
              activeShift ? actions.updateActiveNote(e.target.value) : setIdleNote(e.target.value)
            }
            placeholder="เช่น กะเช้า, ทำสต็อก, งานพิเศษ…"
            className="w-full rounded-xl bg-[#002d66] border border-[#00509e] px-4 py-2.5 text-sm text-white placeholder-[#80bfff]/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4da6ff]"
          />
        </div>

        {/* State-Driven Action Buttons */}
        <div className="mt-5 flex flex-wrap gap-3">
          {!activeShift ? (
            <button
              type="button"
              onClick={handleClockIn}
              className="flex-1 sm:flex-none min-h-[48px] inline-flex items-center justify-center gap-2.5 rounded-xl bg-[#0066cc] hover:bg-[#1a8cff] active:bg-[#00509e] border border-[#4da6ff]/40 px-7 py-3 text-base font-semibold text-white shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#b3d7ff] cursor-pointer"
            >
              <LogIn className="h-5 w-5" aria-hidden="true" />
              <span>กดเข้างาน</span>
            </button>
          ) : activeShift.status === 'working' ? (
            <>
              <button
                type="button"
                onClick={actions.startBreak}
                className="flex-1 sm:flex-none min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#00509e] hover:bg-[#0066cc] border border-[#4da6ff] px-6 py-3 text-base font-semibold text-white transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#b3d7ff] cursor-pointer"
              >
                <Coffee className="h-5 w-5" aria-hidden="true" />
                <span>เข้าเบรค</span>
              </button>
              <button
                type="button"
                onClick={actions.clockOut}
                className="flex-1 sm:flex-none min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#e0f0ff] hover:bg-[#b3d7ff] px-6 py-3 text-base font-semibold text-[#001f4d] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4da6ff] cursor-pointer"
              >
                <LogOut className="h-5 w-5" aria-hidden="true" />
                <span>ออกงาน &amp; สรุปยอด</span>
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={actions.endBreak}
                className="flex-1 sm:flex-none min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#0066cc] hover:bg-[#1a8cff] border border-[#4da6ff]/40 px-6 py-3 text-base font-semibold text-white transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#b3d7ff] cursor-pointer"
              >
                <Play className="h-5 w-5" aria-hidden="true" />
                <span>หมดเบรค — นับเวลาต่อ</span>
              </button>
              <button
                type="button"
                onClick={actions.clockOut}
                className="flex-1 sm:flex-none min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#e0f0ff] hover:bg-[#b3d7ff] px-6 py-3 text-base font-semibold text-[#001f4d] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4da6ff] cursor-pointer"
              >
                <LogOut className="h-5 w-5" aria-hidden="true" />
                <span>ออกงานเลย</span>
              </button>
            </>
          )}
        </div>
      </section>

      {/* Secondary Row: Today's Activity & Current Cycle Overview */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Today's Timeline */}
        <section
          aria-label="บันทึกเวลาวันนี้"
          className="lg:col-span-7 rounded-2xl bg-white border border-[#b3d7ff] p-5 sm:p-6 shadow-xs"
        >
          <div className="flex items-center justify-between gap-2">
            <h2 className="inline-flex items-center gap-2 text-base font-bold text-[#001f4d]">
              <History className="h-4 w-4 text-[#0066cc]" aria-hidden="true" />
              <span>กิจกรรมวันนี้</span>
            </h2>
            <span className="text-xs font-medium text-[#00509e] tabular-nums">
              สะสมที่จบกะแล้ว: {formatHoursMinutes(todayCompletedMinutes)} ({formatCurrency(todayCompletedPay)})
            </span>
          </div>

          {activeShift ? (
            <div className="mt-4 space-y-2.5 text-sm">
              <div className="flex items-center justify-between rounded-xl bg-[#e0f0ff]/60 px-4 py-2.5">
                <span className="font-medium text-[#002d66]">เข้างานกะปัจจุบัน</span>
                <span className="font-mono tabular-nums text-[#001f4d] font-medium">
                  {formatThaiTime(activeShift.clockIn)}
                </span>
              </div>
              {activeShift.breaks.map((brk, idx) => (
                <div
                  key={brk.start}
                  className="flex items-center justify-between rounded-xl bg-[#eef6ff] border border-[#b3d7ff] px-4 py-2.5"
                >
                  <span className="text-[#00509e]">พักเบรครอบที่ {idx + 1}</span>
                  <span className="font-mono tabular-nums text-[#002d66]">
                    {formatThaiTime(brk.start)} – {brk.end ? formatThaiTime(brk.end) : 'กำลังพัก…'}
                  </span>
                </div>
              ))}
            </div>
          ) : null}

          {meta.todayLogs.length > 0 ? (
            <ul className="mt-4 divide-y divide-[#e0f0ff]">
              {meta.todayLogs.map((log) => (
                <li key={log.id} className="py-3 flex items-center justify-between gap-4 text-sm">
                  <div className="min-w-0">
                    <div className="font-medium text-[#001f4d] tabular-nums">
                      {formatThaiTime(log.clockIn)} – {formatThaiTime(log.clockOut)}
                    </div>
                    <div className="text-xs text-[#00509e] truncate">
                      ทำงาน {formatHoursMinutes(log.netWorkMinutes)}
                      {log.totalBreakMinutes > 0
                        ? ` · เบรค ${formatHoursMinutes(log.totalBreakMinutes)}`
                        : ''}
                      {log.note ? ` · ${log.note}` : ''}
                    </div>
                  </div>
                  <div className="shrink-0 font-semibold text-[#0066cc] tabular-nums">
                    {formatCurrency(log.dailyPay)}
                  </div>
                </li>
              ))}
            </ul>
          ) : !activeShift ? (
            <div className="mt-5 rounded-xl bg-[#e0f0ff]/50 border border-dashed border-[#80bfff] p-6 text-center">
              <Timer className="mx-auto h-7 w-7 text-[#0066cc]" aria-hidden="true" />
              <p className="mt-2 text-sm font-medium text-[#002d66]">ยังไม่มีการลงเวลาในวันนี้</p>
              <p className="mt-1 text-xs text-[#00509e]">
                กดปุ่ม “กดเข้างาน” ด้านบนเพื่อเริ่มนับเวลาทำงานได้เลย
              </p>
            </div>
          ) : null}
        </section>

        {/* Current Payroll Cycle Summary Snapshot */}
        <section
          aria-label="สรุปรอบเงินเดือนปัจจุบัน"
          className="lg:col-span-5 rounded-2xl bg-white border border-[#b3d7ff] p-5 sm:p-6 shadow-xs flex flex-col justify-between"
        >
          <div>
            <h2 className="inline-flex items-center gap-2 text-base font-bold text-[#001f4d]">
              <CalendarRange className="h-4 w-4 text-[#0066cc]" aria-hidden="true" />
              <span>รอบเงินเดือนปัจจุบัน</span>
            </h2>
            <p className="mt-1 text-xs font-medium text-[#00509e]">{meta.currentCycle.label}</p>

            <dl className="mt-5 space-y-3 text-sm">
              <div className="flex items-center justify-between">
                <dt className="text-[#00509e]">วันทำงาน / ชั่วโมงรวม</dt>
                <dd className="font-semibold text-[#001f4d] tabular-nums">
                  {meta.currentSummary.workDays} วัน · {formatHoursMinutes(meta.currentSummary.totalWorkMinutes)}
                </dd>
              </div>
              <div className="flex items-center justify-between">
                <dt className="text-[#00509e]">รายได้รวม (ก่อนหัก)</dt>
                <dd className="font-semibold text-[#002d66] tabular-nums">
                  {formatCurrency(meta.currentSummary.grossPay)}
                </dd>
              </div>
              <div className="flex items-center justify-between">
                <dt className="text-[#00509e]">หักประกันสังคม &amp; ภาษี</dt>
                <dd className="font-medium text-[#003d80] tabular-nums">
                  −{formatCurrency(meta.currentSummary.totalDeductions)}
                </dd>
              </div>
              <div className="pt-3 border-t border-[#b3d7ff] flex items-center justify-between">
                <dt className="font-semibold text-[#001f4d]">ยอดสุทธิสะสม</dt>
                <dd className="text-xl font-bold text-[#0066cc] tabular-nums">
                  {formatCurrency(meta.currentSummary.netPay)}
                </dd>
              </div>
            </dl>
          </div>

          <a
            href="?tab=payroll"
            onClick={(e) => {
              if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey && e.button === 0) {
                e.preventDefault();
                actions.setActiveTab('payroll');
              }
            }}
            className="mt-6 inline-flex items-center justify-center gap-2 rounded-xl bg-[#e0f0ff] hover:bg-[#b3d7ff] px-4 py-2.5 text-sm font-semibold text-[#002d66] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0066cc]"
          >
            <ReceiptText className="h-4 w-4" aria-hidden="true" />
            <span>ดูสลิปสรุปรอบเงินเดือนเต็ม</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </a>
        </section>
      </div>
    </div>
  );
}
