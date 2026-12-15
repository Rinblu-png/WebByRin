import { useEffect, useMemo, useState, type MouseEvent, type ReactNode } from 'react';
import {
  CalendarDays,
  Clock,
  Cloud,
  CloudOff,
  FileSpreadsheet,
  RefreshCw,
  SlidersHorizontal,
  Wallet,
  X,
} from 'lucide-react';
import { usePayroll } from '../context/PayrollContext';
import {
  calculateShiftDurationsMs,
  formatThaiTime,
  formatThaiWeekdayDate,
  toLocalDateKey,
} from '../lib/payroll';
import type { AppTab } from '../types/payroll';
import { HubNavbar } from './hub/HubNavbar';

interface NavItem {
  id: AppTab;
  label: string;
  shortLabel: string;
  icon: typeof Clock;
}

const NAV_ITEMS: ReadonlyArray<NavItem> = [
  { id: 'clock', label: 'ลงเวลาทำงาน', shortLabel: 'ลงเวลา', icon: Clock },
  { id: 'history', label: 'ประวัติการทำงาน', shortLabel: 'ประวัติ', icon: CalendarDays },
  { id: 'payroll', label: 'สรุปรอบเงินเดือน', shortLabel: 'เงินเดือน', icon: Wallet },
  { id: 'settings', label: 'ตั้งค่าเงินเดือน', shortLabel: 'ตั้งค่า', icon: SlidersHorizontal },
];

export function AppShell({ children }: { children: ReactNode }) {
  const { state, actions } = usePayroll();
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  const hasActiveShift = state.activeShift !== null;

  useEffect(() => {
    if (!hasActiveShift) return;
    setNowMs(Date.now());
    const interval = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(interval);
  }, [hasActiveShift]);

  const activeWorkMs = useMemo(() => {
    if (!state.activeShift) return 0;
    return calculateShiftDurationsMs(
      state.activeShift.clockIn,
      new Date(nowMs).toISOString(),
      state.activeShift.breaks,
    ).netWorkMs;
  }, [state.activeShift, nowMs]);

  const todayLabel = useMemo(() => formatThaiWeekdayDate(toLocalDateKey(new Date())), []);

  const handleNavClick = (event: MouseEvent<HTMLAnchorElement>, tab: AppTab) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) {
      return;
    }
    event.preventDefault();
    actions.setActiveTab(tab);
  };

  return (
    <div className="min-h-dvh bg-[#e0f0ff] text-[#001f4d] flex flex-col">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-lg focus:bg-[#001f4d] focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:text-white focus:ring-2 focus:ring-[#4da6ff]"
      >
        ข้ามไปยังเนื้อหาหลัก
      </a>

      {/* Unified WebByRin Top Navbar (Desktop Links + Mobile Burger Menu) */}
      <HubNavbar
        todayLabel={todayLabel}
        activeShift={state.activeShift}
        activeWorkMs={activeWorkMs}
      />

      {/* Time & Payroll Sub-Navigation & Utility Bar */}
      <div className="sticky top-16 z-20 bg-white/95 backdrop-blur-xs border-b border-[#b3d7ff]">
        <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8 py-2.5 flex flex-wrap items-center justify-between gap-3">
          {/* Desktop Sub-Tabs */}
          <nav aria-label="เมนูย่อยลงเวลาทำงาน" className="hidden lg:flex items-center gap-1">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = state.activeTab === item.id;
              return (
                <a
                  key={item.id}
                  href={`/time?tab=${item.id}`}
                  onClick={(e) => handleNavClick(e, item.id)}
                  aria-current={isActive ? 'page' : undefined}
                  className={`inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0066cc] ${
                    isActive
                      ? 'bg-[#e0f0ff] text-[#001f4d] font-semibold'
                      : 'text-[#00509e] hover:bg-[#eef6ff] hover:text-[#001f4d]'
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{item.label}</span>
                </a>
              );
            })}
          </nav>

          {/* Mobile Compact Status */}
          <div className="lg:hidden flex items-center gap-2 text-xs text-[#003d80] min-w-0">
            {state.sheetsConfig.webAppUrl ? (
              <Cloud className="h-3.5 w-3.5 text-[#0066cc] shrink-0" aria-hidden="true" />
            ) : (
              <CloudOff className="h-3.5 w-3.5 text-[#00509e] shrink-0" aria-hidden="true" />
            )}
            <span className="truncate font-medium">
              {state.sheetsConfig.webAppUrl
                ? state.sheetsConfig.lastSyncedAt
                  ? `ซิงก์ ${formatThaiTime(state.sheetsConfig.lastSyncedAt)}`
                  : 'Google Sheets'
                : `${state.logs.length} รายการในเครื่อง`}
            </span>
          </div>

          {/* Right Quick Actions: Sync + Export Excel */}
          <div className="flex items-center gap-2 shrink-0">
            {state.sheetsConfig.webAppUrl ? (
              <button
                type="button"
                disabled={state.syncStatus === 'syncing'}
                onClick={() => void actions.syncPushToSheets()}
                className="inline-flex min-h-9 items-center gap-1.5 rounded-xl bg-[#0066cc] hover:bg-[#00509e] disabled:opacity-60 px-3 py-1.5 text-xs font-semibold text-white transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0066cc]"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 shrink-0 ${state.syncStatus === 'syncing' ? 'animate-spin' : ''}`}
                  aria-hidden="true"
                />
                <span>{state.syncStatus === 'syncing' ? 'กำลังซิงก์…' : 'ซิงก์ Sheets'}</span>
              </button>
            ) : null}

            <button
              type="button"
              onClick={() => void actions.exportExcel()}
              aria-label="สำรองไฟล์ Excel"
              className="inline-flex min-h-9 items-center gap-1.5 rounded-xl border border-[#b3d7ff] bg-[#eef6ff] hover:bg-[#e0f0ff] px-3 py-1.5 text-xs font-semibold text-[#001f4d] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0066cc]"
            >
              <FileSpreadsheet className="h-3.5 w-3.5 shrink-0 text-[#0066cc]" aria-hidden="true" />
              <span>Export .xlsx</span>
            </button>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <main
        id="main-content"
        className="flex-1 min-w-0 px-4 py-6 sm:px-6 lg:px-8 pb-24 lg:pb-10"
      >
        <div className="mx-auto max-w-5xl">{children}</div>
      </main>

      {/* Mobile Bottom Navigation */}
      <nav
        aria-label="เมนูย่อยลงเวลาทำงานมือถือ"
        className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-[#001f4d] border-t border-[#003d80] pb-[env(safe-area-inset-bottom)]"
      >
        <div className="grid grid-cols-4">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = state.activeTab === item.id;
            return (
              <a
                key={item.id}
                href={`/time?tab=${item.id}`}
                onClick={(e) => handleNavClick(e, item.id)}
                aria-current={isActive ? 'page' : undefined}
                className={`flex min-h-[56px] flex-col items-center justify-center gap-1 px-2 py-2 text-[11px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#4da6ff] ${
                  isActive ? 'bg-[#002d66] text-white' : 'text-[#80bfff] hover:text-white'
                }`}
              >
                <Icon className="h-5 w-5 shrink-0" aria-hidden="true" />
                <span className="truncate">{item.shortLabel}</span>
              </a>
            );
          })}
        </div>
      </nav>

      {/* Live Toast Notification */}
      <div
        aria-live="polite"
        aria-atomic="true"
        className="pointer-events-none fixed top-20 right-4 lg:right-6 z-50 flex flex-col gap-2 max-w-sm"
      >
        {state.toast ? (
          <div
            role="status"
            className={`pointer-events-auto flex items-center justify-between gap-3 rounded-xl px-4 py-3 text-sm font-medium shadow-lg border ${
              state.toast.tone === 'error'
                ? 'bg-[#991b1b] text-white border-[#f5b5b2]'
                : state.toast.tone === 'info'
                  ? 'bg-[#003d80] text-white border-[#80bfff]'
                  : 'bg-[#001f4d] text-white border-[#4da6ff]'
            }`}
          >
            <span>{state.toast.text}</span>
            <button
              type="button"
              onClick={actions.dismissToast}
              aria-label="ปิดการแจ้งเตือน"
              className="rounded-lg p-1 text-[#b3d7ff] hover:bg-[#00509e] hover:text-white transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#80bfff] cursor-pointer"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        ) : null}
      </div>
    </div>
  );
}
