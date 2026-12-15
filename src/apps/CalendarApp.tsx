import { useCallback } from 'react';
import {
  ArrowLeft,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Database,
  Sparkles,
} from 'lucide-react';
import { CalendarDayCell } from '../components/calendar/CalendarDayCell';
import { DayDetailPanel } from '../components/calendar/DayDetailPanel';
import { CalendarProvider, useCalendar } from '../context/CalendarContext';
import { AppLink } from '../context/RouterContext';
import { formatThaiMonthYear } from '../lib/thaiHolidays';

const WEEKDAY_HEADERS: ReadonlyArray<{ short: string; full: string; isWeekend: boolean }> = [
  { short: 'อา.', full: 'อาทิตย์', isWeekend: true },
  { short: 'จ.', full: 'จันทร์', isWeekend: false },
  { short: 'อ.', full: 'อังคาร', isWeekend: false },
  { short: 'พ.', full: 'พุธ', isWeekend: false },
  { short: 'พฤ.', full: 'พฤหัสบดี', isWeekend: false },
  { short: 'ศ.', full: 'ศุกร์', isWeekend: false },
  { short: 'ส.', full: 'เสาร์', isWeekend: true },
];

const EMPTY_ENTRIES: ReadonlyArray<never> = [];

function CalendarWorkspace() {
  const { state, actions, meta } = useCalendar();

  const handleQuickAdd = useCallback(
    (dateKey: string, text: string) => {
      actions.addEntry({ date: dateKey, text, category: 'work' });
    },
    [actions],
  );

  const monthTitle = formatThaiMonthYear(state.year, state.month);

  return (
    <div className="min-h-dvh bg-[#e0f0ff] text-[#001f4d] flex flex-col">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-lg focus:bg-[#001f4d] focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:text-white focus:ring-2 focus:ring-[#4da6ff]"
      >
        ข้ามไปยังเนื้อหาหลัก
      </a>

      {/* Top Navigation Bar */}
      <header className="sticky top-0 z-30 bg-[#001f4d] text-white border-b border-[#003d80]">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-3">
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
                <CalendarDays className="h-4 w-4" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <div className="text-sm sm:text-base font-bold leading-tight truncate">
                  ตารางงานรายเดือน
                </div>
                <p className="text-[11px] text-[#80bfff] truncate">
                  ปฏิทินไทย &amp; บันทึกงาน
                </p>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={actions.toggleShowFestivals}
              aria-pressed={state.showFestivals}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4da6ff] ${
                state.showFestivals
                  ? 'bg-[#0066cc] border-[#4da6ff] text-white'
                  : 'bg-[#002d66] border-[#003d80] text-[#b3d7ff] hover:text-white'
              }`}
            >
              <Sparkles className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{state.showFestivals ? 'แสดงเทศกาลอยู่' : 'ซ่อนเทศกาล'}</span>
            </button>

            <AppLink
              href="/settings"
              aria-label="ตั้งค่าระบบและฐานข้อมูล"
              title="ตั้งค่าระบบ & ฐานข้อมูล"
              className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-[#002d66] hover:bg-[#003d80] text-[#b3d7ff] hover:text-white border border-[#003d80] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4da6ff]"
            >
              <Database className="h-4 w-4" aria-hidden="true" />
            </AppLink>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main id="main-content" className="flex-1 px-3 py-5 sm:px-6 lg:px-8 lg:py-6">
        <div className="mx-auto max-w-7xl space-y-5">
          {/* Month Controls & Summary Bar */}
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-2 sm:gap-3">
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
                  onClick={actions.goToToday}
                  className="px-3 py-1 text-xs font-semibold text-[#001f4d] hover:bg-[#e0f0ff] rounded-lg transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0066cc]"
                >
                  วันนี้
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

            <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-[#003d80]">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white border border-[#b3d7ff] px-3 py-1 tabular-nums">
                <span>งานเดือนนี้</span>
                <strong className="text-[#001f4d]">{meta.monthEntryCount}</strong>
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white border border-[#b3d7ff] px-3 py-1 tabular-nums">
                <span>เสร็จแล้ว</span>
                <strong className="text-[#0066cc]">{meta.monthDoneCount}</strong>
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#feeceb] border border-[#f5b5b2] px-3 py-1 text-[#991b1b] tabular-nums">
                <span>วันหยุด &amp; เทศกาล</span>
                <strong>{meta.monthHolidays.length}</strong>
              </span>
            </div>
          </div>

          {/* Calendar Grid + Day Detail Panel */}
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
            {/* Full Month Calendar Grid */}
            <section
              aria-label={`ปฏิทินเดือน ${monthTitle}`}
              className="xl:col-span-9 rounded-2xl bg-white border border-[#b3d7ff] shadow-[0_8px_24px_-12px_rgba(0,31,77,0.14)] overflow-hidden"
            >
              {/* Weekday Header Row */}
              <div className="grid grid-cols-7 border-b border-[#b3d7ff] bg-[#eef6ff]">
                {WEEKDAY_HEADERS.map((day) => (
                  <div
                    key={day.short}
                    className={`py-2.5 text-center text-xs font-bold ${
                      day.isWeekend ? 'text-[#991b1b]' : 'text-[#003d80]'
                    }`}
                  >
                    <span className="sm:hidden">{day.short}</span>
                    <span className="hidden sm:inline">{day.full}</span>
                  </div>
                ))}
              </div>

              {/* Day Cells Grid */}
              <div className="grid grid-cols-7 gap-px bg-[#b3d7ff]">
                {meta.days.map((cell) => (
                  <CalendarDayCell
                    key={cell.dateKey}
                    cell={cell}
                    entries={meta.entriesByDate.get(cell.dateKey) ?? EMPTY_ENTRIES}
                    isSelected={state.selectedDateKey === cell.dateKey}
                    onSelect={actions.selectDate}
                    onQuickAdd={handleQuickAdd}
                    onToggleDone={actions.toggleEntryDone}
                  />
                ))}
              </div>

              {/* Legend Footer */}
              <div className="px-4 py-2.5 border-t border-[#e0f0ff] bg-[#eef6ff]/50 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#00509e]">
                <div className="flex flex-wrap items-center gap-3">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-sm bg-[#feeceb] border border-[#f5b5b2]" aria-hidden="true" />
                    <span>วันหยุดราชการ / ชดเชย</span>
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-sm bg-[#fef3c7] border border-[#f5d08a]" aria-hidden="true" />
                    <span>เทศกาล / วันสำคัญ</span>
                  </span>
                </div>
                <span className="hidden sm:inline">
                  คลิกในช่องวันที่แล้วพิมพ์ + กด Enter เพื่อบันทึกงานทันที
                </span>
              </div>
            </section>

            {/* Right / Bottom Day Detail Panel */}
            <div className="xl:col-span-3">
              <DayDetailPanel />
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}

export function CalendarApp() {
  return (
    <CalendarProvider>
      <CalendarWorkspace />
    </CalendarProvider>
  );
}

export default CalendarApp;
