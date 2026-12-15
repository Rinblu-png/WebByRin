import { useMemo } from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  CalendarHeart,
  Check,
  Cloud,
  CloudOff,
} from 'lucide-react';
import { APP_CATEGORY_LABELS, WEB_APPS, type WebAppEntry } from '../../config/apps';
import { AppLink } from '../../context/RouterContext';
import { useTimeAppSnapshot } from '../../lib/hubSnapshot';
import {
  formatCurrency,
  formatDurationHMS,
  formatHoursMinutes,
  formatThaiDate,
  formatThaiTime,
  formatThaiWeekdayDate,
  toLocalDateKey,
} from '../../lib/payroll';
import { ENTRY_CATEGORY_META } from '../../types/calendar';
import { AppIcon } from './AppIcon';
import { HubNavbar } from './HubNavbar';
import { WorkspacePanel } from './WorkspacePanel';

interface HubPageProps {
  onPreloadTimeApp: () => void;
  onPreloadCalendarApp: () => void;
  onPreloadFinanceApp: () => void;
  onPreloadSettingsApp: () => void;
}

export function HubPage({
  onPreloadTimeApp,
  onPreloadCalendarApp,
  onPreloadFinanceApp,
  onPreloadSettingsApp,
}: HubPageProps) {
  const snapshot = useTimeAppSnapshot();

  const todayLabel = useMemo(() => formatThaiWeekdayDate(toLocalDateKey(new Date())), []);

  const timeApp = useMemo(() => WEB_APPS.find((app) => app.id === 'time-payroll'), []);
  const calendarApp = useMemo(() => WEB_APPS.find((app) => app.id === 'monthly-calendar'), []);
  const financeApp = useMemo(() => WEB_APPS.find((app) => app.id === 'finance'), []);
  const extraApps = useMemo(
    () =>
      WEB_APPS.filter(
        (app) =>
          app.id !== 'time-payroll' && app.id !== 'monthly-calendar' && app.id !== 'finance',
      ),
    [],
  );

  const handlePreloadFor = (app: WebAppEntry) => {
    if (app.id === 'time-payroll') {
      onPreloadTimeApp();
    } else if (app.id === 'monthly-calendar') {
      onPreloadCalendarApp();
    } else if (app.id === 'finance') {
      onPreloadFinanceApp();
    }
  };

  const isWorking = snapshot.activeShift?.status === 'working';
  const isOnBreak = snapshot.activeShift?.status === 'on_break';

  const todayDisplayValue = snapshot.activeShift
    ? formatDurationHMS(snapshot.activeWorkMs)
    : snapshot.todayCompletedMinutes > 0
      ? formatHoursMinutes(snapshot.todayCompletedMinutes)
      : 'ยังไม่มีบันทึก';

  const todayDetailText = snapshot.activeShift
    ? isWorking
      ? `เข้างาน ${formatThaiTime(snapshot.activeShift.clockIn)}`
      : `กำลังพักเบรค (${formatDurationHMS(snapshot.activeBreakMs)})`
    : snapshot.todayLogCount > 0
      ? `${snapshot.todayLogCount} รายการ · ${formatCurrency(snapshot.todayCompletedPay)}`
      : 'กดลงเวลาเข้างานเพื่อเริ่มนับชั่วโมง';

  const syncValue = snapshot.sheetsConfig.webAppUrl ? 'Google Sheets' : 'ในเครื่อง';
  const syncDetail = snapshot.sheetsConfig.webAppUrl
    ? snapshot.sheetsConfig.lastSyncedAt
      ? `ซิงก์ล่าสุด ${formatThaiTime(snapshot.sheetsConfig.lastSyncedAt)}`
      : `พร้อมซิงก์ · ${snapshot.totalLogCount} รายการ`
    : `${snapshot.totalLogCount} รายการที่บันทึกไว้`;

  const upcomingHoliday = snapshot.calendar.upcomingHoliday;
  const holidayCountdown = upcomingHoliday
    ? upcomingHoliday.daysUntil === 0
      ? 'วันนี้'
      : `อีก ${upcomingHoliday.daysUntil} วัน`
    : 'ไม่มีข้อมูล';

  return (
    <div className="min-h-dvh bg-[#e0f0ff] text-[#001f4d] flex flex-col">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-lg focus:bg-[#001f4d] focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:text-white focus:ring-2 focus:ring-[#4da6ff]"
      >
        ข้ามไปยังเนื้อหาหลัก
      </a>

      {/* Top Navbar (Desktop) + Burger Menu (Mobile) */}
      <HubNavbar
        todayLabel={todayLabel}
        activeShift={snapshot.activeShift}
        activeWorkMs={snapshot.activeWorkMs}
        onPreloadApp={handlePreloadFor}
        onPreloadTimeApp={onPreloadTimeApp}
        onPreloadSettingsApp={onPreloadSettingsApp}
      />

      {/* Main Hub Content */}
      <main id="main-content" className="flex-1 px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
        <div className="mx-auto max-w-5xl space-y-6 hub-enter">
          {/* Page Heading */}
          <div>
            <h1 className="heading-balance text-2xl sm:text-3xl font-bold tracking-tight text-[#001f4d]">
              ศูนย์รวมเว็บของ <span translate="no">WebByRin</span>
            </h1>
            <p className="mt-1.5 text-sm sm:text-base text-[#003d80] max-w-2xl">
              ภาพรวมงานและเวลาวันนี้ พร้อมเปิดใช้งานแต่ละเครื่องมือได้จากแถบเมนูด้านบนหรือด้านล่างนี้
            </p>
          </div>

          {/* 1. Time & Payroll Live Workspace */}
          {timeApp ? (
            <section aria-labelledby="time-app-heading">
              <WorkspacePanel.Root>
                <WorkspacePanel.Header>
                  <div className="flex items-start gap-3.5 min-w-0">
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[#001f4d] text-white shadow-sm">
                      <AppIcon name={timeApp.icon} className="h-6 w-6" />
                    </div>
                    <div className="min-w-0">
                      <h2
                        id="time-app-heading"
                        className="heading-balance text-xl font-bold tracking-tight text-[#001f4d]"
                      >
                        {timeApp.name}
                      </h2>
                      <p className="mt-1 text-sm text-[#003d80] leading-relaxed">
                        {timeApp.description}
                      </p>
                    </div>
                  </div>

                  <div className="shrink-0">
                    {snapshot.activeShift ? (
                      <span className="inline-flex items-center gap-2 rounded-full bg-[#e0f0ff] border border-[#80bfff] px-3 py-1 text-xs font-semibold text-[#001f4d]">
                        <span
                          className={`h-2 w-2 rounded-full animate-live-dot ${
                            isWorking ? 'bg-[#0066cc]' : 'bg-[#4da6ff]'
                          }`}
                          aria-hidden="true"
                        />
                        <span>
                          {isWorking
                            ? 'กำลังทำงานอยู่'
                            : isOnBreak
                              ? 'กำลังพักเบรค'
                              : 'พร้อมใช้งาน'}
                        </span>
                      </span>
                    ) : (
                      <span className="inline-flex items-center rounded-full bg-[#eef6ff] border border-[#b3d7ff] px-3 py-1 text-xs font-semibold text-[#00509e]">
                        พร้อมลงเวลา
                      </span>
                    )}
                  </div>
                </WorkspacePanel.Header>

                <WorkspacePanel.TelemetryRow>
                  <WorkspacePanel.TelemetryItem
                    label="สถานะวันนี้"
                    value={
                      <span className={snapshot.activeShift ? 'font-mono' : undefined}>
                        {todayDisplayValue}
                      </span>
                    }
                    detail={todayDetailText}
                  />
                  <WorkspacePanel.TelemetryItem
                    label={`รอบ ${snapshot.currentCycle.label}`}
                    value={formatCurrency(snapshot.currentSummary.netPay)}
                    detail={`${formatHoursMinutes(snapshot.currentSummary.totalWorkMinutes)} · ${snapshot.currentSummary.workDays} วันทำงาน`}
                  />
                  <WorkspacePanel.TelemetryItem
                    label="การจัดเก็บข้อมูล"
                    value={
                      <span className="inline-flex items-center gap-1.5">
                        {snapshot.sheetsConfig.webAppUrl ? (
                          <Cloud className="h-4 w-4 text-[#0066cc] shrink-0" aria-hidden="true" />
                        ) : (
                          <CloudOff className="h-4 w-4 text-[#00509e] shrink-0" aria-hidden="true" />
                        )}
                        <span>{syncValue}</span>
                      </span>
                    }
                    detail={syncDetail}
                  />
                </WorkspacePanel.TelemetryRow>

                {timeApp.shortcuts && timeApp.shortcuts.length > 0 ? (
                  <WorkspacePanel.Body>
                    <h3 className="text-xs font-semibold text-[#00509e] mb-3">ทางลัดเข้าหน้าย่อย</h3>
                    <nav
                      aria-label="ทางลัดเว็บลงเวลาทำงาน"
                      className="grid grid-cols-2 sm:grid-cols-4 gap-2.5"
                    >
                      {timeApp.shortcuts.map((shortcut) => (
                        <AppLink
                          key={shortcut.href}
                          href={shortcut.href}
                          onPreload={onPreloadTimeApp}
                          className="group flex items-center justify-between gap-2 rounded-xl border border-[#b3d7ff] bg-[#eef6ff]/60 hover:bg-[#e0f0ff] hover:border-[#4da6ff] px-3.5 py-2.5 text-sm font-medium text-[#001f4d] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0066cc]"
                        >
                          <span className="truncate">{shortcut.label}</span>
                          <ArrowRight
                            className="h-3.5 w-3.5 shrink-0 text-[#00509e] transition-transform duration-200 group-hover:translate-x-0.5"
                            aria-hidden="true"
                          />
                        </AppLink>
                      ))}
                    </nav>
                  </WorkspacePanel.Body>
                ) : null}

                <WorkspacePanel.Footer>
                  <span className="font-mono text-xs text-[#00509e]">เส้นทาง: {timeApp.href}</span>
                  <AppLink
                    href={timeApp.href}
                    onPreload={onPreloadTimeApp}
                    className="group inline-flex items-center justify-center gap-2 rounded-xl bg-[#0066cc] hover:bg-[#00509e] active:bg-[#003d80] px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0066cc] focus-visible:ring-offset-2"
                  >
                    <span>เปิดเว็บลงเวลาทำงาน</span>
                    <ArrowRight
                      className="h-4 w-4 shrink-0 transition-transform duration-200 group-hover:translate-x-0.5"
                      aria-hidden="true"
                    />
                  </AppLink>
                </WorkspacePanel.Footer>
              </WorkspacePanel.Root>
            </section>
          ) : null}

          {/* 2. Monthly Calendar & Thai Holidays Live Workspace */}
          {calendarApp ? (
            <section aria-labelledby="calendar-app-heading">
              <WorkspacePanel.Root>
                <WorkspacePanel.Header>
                  <div className="flex items-start gap-3.5 min-w-0">
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[#00509e] text-white shadow-sm">
                      <AppIcon name={calendarApp.icon} className="h-6 w-6" />
                    </div>
                    <div className="min-w-0">
                      <h2
                        id="calendar-app-heading"
                        className="heading-balance text-xl font-bold tracking-tight text-[#001f4d]"
                      >
                        {calendarApp.name}
                      </h2>
                      <p className="mt-1 text-sm text-[#003d80] leading-relaxed">
                        {calendarApp.description}
                      </p>
                    </div>
                  </div>

                  <span className="shrink-0 inline-flex items-center rounded-full bg-[#eef6ff] border border-[#b3d7ff] px-3 py-1 text-xs font-semibold text-[#00509e]">
                    ปฏิทินเดือนปัจจุบัน
                  </span>
                </WorkspacePanel.Header>

                <WorkspacePanel.TelemetryRow>
                  <WorkspacePanel.TelemetryItem
                    label="งานวันนี้"
                    value={`${snapshot.calendar.todayEntries.length} รายการ`}
                    detail={
                      snapshot.calendar.todayEntries.length > 0
                        ? `เสร็จแล้ว ${snapshot.calendar.todayEntries.filter((e) => e.done).length} รายการ`
                        : 'ยังไม่มีงานที่บันทึกไว้สำหรับวันนี้'
                    }
                  />
                  <WorkspacePanel.TelemetryItem
                    label="งานทั้งเดือนนี้"
                    value={`${snapshot.calendar.monthEntryCount} รายการ`}
                    detail={`ทำเสร็จแล้ว ${snapshot.calendar.monthDoneCount} รายการ`}
                  />
                  <WorkspacePanel.TelemetryItem
                    label="วันหยุด / เทศกาลถัดไป"
                    value={
                      <span className="inline-flex items-center gap-1.5">
                        <CalendarHeart className="h-4 w-4 text-[#991b1b] shrink-0" aria-hidden="true" />
                        <span className="truncate">
                          {upcomingHoliday ? upcomingHoliday.holiday.name : '—'}
                        </span>
                      </span>
                    }
                    detail={
                      upcomingHoliday
                        ? `${formatThaiDate(upcomingHoliday.holiday.date)} · ${holidayCountdown}`
                        : 'เปิดปฏิทินเพื่อดูวันหยุดตลอดปี'
                    }
                  />
                </WorkspacePanel.TelemetryRow>

                {snapshot.calendar.todayEntries.length > 0 ? (
                  <WorkspacePanel.Body>
                    <h3 className="text-xs font-semibold text-[#00509e] mb-2.5">รายการงานวันนี้</h3>
                    <ul className="divide-y divide-[#e0f0ff] rounded-xl border border-[#e0f0ff] bg-[#eef6ff]/40">
                      {snapshot.calendar.todayEntries.slice(0, 3).map((entry) => (
                        <li key={entry.id} className="flex items-center gap-2.5 px-3.5 py-2.5 text-sm">
                          <span
                            className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border ${
                              entry.done
                                ? 'bg-[#0066cc] border-[#0066cc] text-white'
                                : 'bg-white border-[#80bfff]'
                            }`}
                            aria-hidden="true"
                          >
                            {entry.done ? <Check className="h-3 w-3" /> : null}
                          </span>
                          {entry.time ? (
                            <span className="font-mono text-xs text-[#00509e] tabular-nums shrink-0">
                              {entry.time}
                            </span>
                          ) : null}
                          <span
                            className={`min-w-0 flex-1 truncate ${
                              entry.done ? 'line-through text-[#00509e]/65' : 'text-[#001f4d] font-medium'
                            }`}
                          >
                            {entry.text}
                          </span>
                          <span
                            className={`shrink-0 rounded border px-1.5 py-0.5 text-[10px] font-medium ${ENTRY_CATEGORY_META[entry.category].badgeClass}`}
                          >
                            {ENTRY_CATEGORY_META[entry.category].label}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </WorkspacePanel.Body>
                ) : null}

                <WorkspacePanel.Footer>
                  <span className="font-mono text-xs text-[#00509e]">เส้นทาง: {calendarApp.href}</span>
                  <AppLink
                    href={calendarApp.href}
                    onPreload={onPreloadCalendarApp}
                    className="group inline-flex items-center justify-center gap-2 rounded-xl bg-[#0066cc] hover:bg-[#00509e] active:bg-[#003d80] px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0066cc] focus-visible:ring-offset-2"
                  >
                    <span>เปิดปฏิทินตารางงาน</span>
                    <ArrowRight
                      className="h-4 w-4 shrink-0 transition-transform duration-200 group-hover:translate-x-0.5"
                      aria-hidden="true"
                    />
                  </AppLink>
                </WorkspacePanel.Footer>
              </WorkspacePanel.Root>
            </section>
          ) : null}

          {/* 3. Personal Finance Live Workspace */}
          {financeApp ? (
            <section aria-labelledby="finance-app-heading">
              <WorkspacePanel.Root>
                <WorkspacePanel.Header>
                  <div className="flex items-start gap-3.5 min-w-0">
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[#0f766e] text-white shadow-sm">
                      <AppIcon name={financeApp.icon} className="h-6 w-6" />
                    </div>
                    <div className="min-w-0">
                      <h2
                        id="finance-app-heading"
                        className="heading-balance text-xl font-bold tracking-tight text-[#001f4d]"
                      >
                        {financeApp.name}
                      </h2>
                      <p className="mt-1 text-sm text-[#003d80] leading-relaxed">
                        {financeApp.description}
                      </p>
                    </div>
                  </div>

                  <span className="shrink-0 inline-flex items-center rounded-full bg-[#eef6ff] border border-[#b3d7ff] px-3 py-1 text-xs font-semibold text-[#00509e] tabular-nums">
                    {snapshot.finance.transactionCount} รายการเดือนนี้
                  </span>
                </WorkspacePanel.Header>

                <WorkspacePanel.TelemetryRow>
                  <WorkspacePanel.TelemetryItem
                    label="รายรับเดือนนี้"
                    value={
                      <span className="text-[#0f766e]">
                        {formatCurrency(snapshot.finance.totalIncome)}
                      </span>
                    }
                    detail="รวมเงินเดือนและรายรับทั้งหมด"
                  />
                  <WorkspacePanel.TelemetryItem
                    label="รายจ่ายเดือนนี้"
                    value={
                      <span className="text-[#991b1b]">
                        {formatCurrency(snapshot.finance.totalExpense)}
                      </span>
                    }
                    detail={
                      snapshot.finance.expenseBreakdown[0]
                        ? `สูงสุด: ${snapshot.finance.expenseBreakdown[0].label} (${snapshot.finance.expenseBreakdown[0].percent}%)`
                        : 'ยังไม่มีรายจ่ายในเดือนนี้'
                    }
                  />
                  <WorkspacePanel.TelemetryItem
                    label="คงเหลือสุทธิ"
                    value={
                      <span
                        className={
                          snapshot.finance.netBalance < 0 ? 'text-[#991b1b]' : 'text-[#001f4d]'
                        }
                      >
                        {formatCurrency(snapshot.finance.netBalance)}
                      </span>
                    }
                    detail={
                      snapshot.finance.savingsRate !== null
                        ? `ออมได้ ${snapshot.finance.savingsRate}% ของรายรับ`
                        : 'ดึงยอดเงินเดือนจาก /time ได้ทันที'
                    }
                  />
                </WorkspacePanel.TelemetryRow>

                <WorkspacePanel.Footer>
                  <span className="font-mono text-xs text-[#00509e]">เส้นทาง: {financeApp.href}</span>
                  <AppLink
                    href={financeApp.href}
                    onPreload={onPreloadFinanceApp}
                    className="group inline-flex items-center justify-center gap-2 rounded-xl bg-[#0066cc] hover:bg-[#00509e] active:bg-[#003d80] px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0066cc] focus-visible:ring-offset-2"
                  >
                    <span>เปิดบันทึกรายรับ-รายจ่าย</span>
                    <ArrowRight
                      className="h-4 w-4 shrink-0 transition-transform duration-200 group-hover:translate-x-0.5"
                      aria-hidden="true"
                    />
                  </AppLink>
                </WorkspacePanel.Footer>
              </WorkspacePanel.Root>
            </section>
          ) : null}

          {/* Extra Registered Apps (renders automatically when 3+ apps exist in src/config/apps.ts) */}
          {extraApps.length > 0 ? (
            <section
              aria-labelledby="extra-apps-heading"
              className="rounded-2xl bg-white border border-[#b3d7ff] shadow-[0_8px_24px_-12px_rgba(0,31,77,0.12)] overflow-hidden"
            >
              <div className="px-5 py-4 border-b border-[#e0f0ff]">
                <h2 id="extra-apps-heading" className="text-base font-bold text-[#001f4d]">
                  เครื่องมือเพิ่มเติม
                </h2>
              </div>
              <ul className="divide-y divide-[#e0f0ff]">
                {extraApps.map((app) => (
                  <li key={app.id}>
                    <AppLink
                      href={app.href}
                      external={app.external}
                      onPreload={() => handlePreloadFor(app)}
                      className="group flex items-center gap-3 px-5 py-3.5 hover:bg-[#eef6ff] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#0066cc]"
                    >
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#e0f0ff] text-[#00509e] group-hover:bg-[#0066cc] group-hover:text-white transition-colors">
                        <AppIcon name={app.icon} className="h-4 w-4" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="text-sm font-semibold text-[#001f4d] truncate">
                          {app.name}
                        </div>
                        <div className="text-xs text-[#00509e] truncate">
                          {APP_CATEGORY_LABELS[app.category]} ·{' '}
                          <span className="font-mono">{app.href}</span>
                        </div>
                      </div>
                      {app.external ? (
                        <ArrowUpRight className="h-4 w-4 shrink-0 text-[#00509e]" aria-hidden="true" />
                      ) : (
                        <ArrowRight className="h-4 w-4 shrink-0 text-[#00509e]" aria-hidden="true" />
                      )}
                    </AppLink>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
        </div>
      </main>

      {/* Minimal Footer */}
      <footer className="border-t border-[#b3d7ff] bg-[#eef6ff]/60">
        <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8 py-4 flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between text-xs text-[#00509e]">
          <span translate="no" className="font-semibold text-[#001f4d]">
            WebByRin
          </span>
          <span>ศูนย์รวมเว็บแอปส่วนตัว · เพิ่มเว็บใหม่ได้ที่ src/config/apps.ts</span>
        </div>
      </footer>
    </div>
  );
}
