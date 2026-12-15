import type { MouseEvent, ReactNode } from 'react';
import {
  ArrowLeft,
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
import { AppLink } from '../context/RouterContext';
import type { AppTab } from '../types/payroll';
import { formatThaiTime } from '../lib/payroll';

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
  { id: 'settings', label: 'ตั้งค่า & ฐานข้อมูล', shortLabel: 'ตั้งค่า', icon: SlidersHorizontal },
];

export function AppShell({ children }: { children: ReactNode }) {
  const { state, actions } = usePayroll();

  const handleNavClick = (event: MouseEvent<HTMLAnchorElement>, tab: AppTab) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) {
      return;
    }
    event.preventDefault();
    actions.setActiveTab(tab);
  };

  return (
    <div className="min-h-dvh bg-[#e0f0ff] text-[#001f4d] flex flex-col lg:flex-row">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-lg focus:bg-[#001f4d] focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:text-white focus:ring-2 focus:ring-[#4da6ff]"
      >
        ข้ามไปยังเนื้อหาหลัก
      </a>

      {/* Desktop Sidebar */}
      <aside
        aria-label="เมนูหลัก"
        className="hidden lg:flex lg:sticky lg:top-0 lg:h-dvh lg:w-68 lg:shrink-0 lg:flex-col bg-[#001f4d] text-[#e0f0ff] border-r border-[#003d80]"
      >
        <div className="px-6 py-5 border-b border-[#002d66]">
          <AppLink
            href="/"
            className="mb-4 inline-flex items-center gap-1.5 rounded-lg px-2 py-1 -ml-2 text-xs font-medium text-[#80bfff] hover:bg-[#002d66] hover:text-white transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4da6ff]"
          >
            <ArrowLeft className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>กลับหน้าหลัก</span>
          </AppLink>

          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#0066cc] text-white shadow-sm">
              <Clock className="h-5 w-5" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <div translate="no" className="text-lg font-bold tracking-tight text-white">
                WebByRin
              </div>
              <p className="text-xs text-[#80bfff]">ลงเวลา &amp; เงินเดือนส่วนตัว</p>
            </div>
          </div>

          {state.activeShift ? (
            <div className="mt-4 flex items-center gap-2 rounded-lg bg-[#002d66] border border-[#00509e] px-3 py-2 text-xs">
              <span
                className={`h-2 w-2 rounded-full animate-live-dot ${
                  state.activeShift.status === 'working' ? 'bg-[#4da6ff]' : 'bg-[#b3d7ff]'
                }`}
                aria-hidden="true"
              />
              <span className="font-medium text-white">
                {state.activeShift.status === 'working' ? 'กำลังทำงานอยู่' : 'กำลังพักเบรค'}
              </span>
            </div>
          ) : null}
        </div>

        <nav className="flex-1 px-3 py-5 space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = state.activeTab === item.id;
            return (
              <a
                key={item.id}
                href={`/time?tab=${item.id}`}
                onClick={(e) => handleNavClick(e, item.id)}
                aria-current={isActive ? 'page' : undefined}
                className={`flex items-center gap-3 rounded-xl px-4 py-3 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4da6ff] ${
                  isActive
                    ? 'bg-[#0066cc] text-white shadow-sm'
                    : 'text-[#b3d7ff] hover:bg-[#002d66] hover:text-white'
                }`}
              >
                <Icon className="h-5 w-5 shrink-0" aria-hidden="true" />
                <span>{item.label}</span>
              </a>
            );
          })}
        </nav>

        <div className="p-4 border-t border-[#002d66] bg-[#002d66]/60 space-y-2.5">
          <div className="flex items-center justify-between text-xs text-[#b3d7ff]">
            <span className="inline-flex items-center gap-1.5">
              {state.sheetsConfig.webAppUrl ? (
                <Cloud className="h-3.5 w-3.5 text-[#4da6ff]" aria-hidden="true" />
              ) : (
                <CloudOff className="h-3.5 w-3.5 text-[#80bfff]" aria-hidden="true" />
              )}
              <span>{state.sheetsConfig.webAppUrl ? 'Google Sheets' : 'ฐานข้อมูลในเครื่อง'}</span>
            </span>
            <span className="tabular-nums font-medium text-[#80bfff]">
              {state.logs.length} รายการ
            </span>
          </div>

          {state.sheetsConfig.webAppUrl ? (
            <button
              type="button"
              disabled={state.syncStatus === 'syncing'}
              onClick={() => void actions.syncPushToSheets()}
              className="w-full flex items-center justify-center gap-2 rounded-xl bg-[#0066cc] hover:bg-[#1a8cff] disabled:opacity-60 px-4 py-2 text-xs font-semibold text-white transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#80bfff] cursor-pointer"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 shrink-0 ${state.syncStatus === 'syncing' ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
              <span>
                {state.syncStatus === 'syncing'
                  ? 'กำลังซิงก์ Google Sheets…'
                  : 'ซิงก์ Google Sheets ตอนนี้'}
              </span>
            </button>
          ) : null}

          <button
            type="button"
            onClick={() => void actions.exportExcel()}
            className="w-full flex items-center justify-center gap-2 rounded-xl bg-[#00509e] hover:bg-[#0066cc] active:bg-[#003d80] px-4 py-2 text-xs font-medium text-white transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#80bfff] cursor-pointer"
          >
            <FileSpreadsheet className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>สำรองไฟล์ Excel (.xlsx)</span>
          </button>

          <p className="text-center text-[11px] text-[#80bfff]">
            {state.sheetsConfig.webAppUrl
              ? state.syncStatus === 'error'
                ? 'ซิงก์ไม่สำเร็จ — ตรวจสอบหน้าตั้งค่า'
                : state.sheetsConfig.lastSyncedAt
                  ? `ซิงก์ล่าสุด ${formatThaiTime(state.sheetsConfig.lastSyncedAt)}`
                  : 'พร้อมซิงก์กับ Google Sheets'
              : state.lastExportedAt
                ? `ส่งออกล่าสุด ${formatThaiTime(state.lastExportedAt)}`
                : 'บันทึกอัตโนมัติในเบราว์เซอร์แล้ว'}
          </p>
        </div>
      </aside>

      {/* Mobile Top Header */}
      <header className="lg:hidden sticky top-0 z-30 flex items-center justify-between bg-[#001f4d] px-4 py-3 text-white border-b border-[#003d80]">
        <div className="flex items-center gap-2 min-w-0">
          <AppLink
            href="/"
            aria-label="กลับหน้าหลัก WebByRin"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-[#b3d7ff] hover:bg-[#002d66] hover:text-white transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4da6ff]"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          </AppLink>
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#0066cc]">
            <Clock className="h-4 w-4" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <div translate="no" className="text-base font-bold leading-tight truncate">
              WebByRin
            </div>
            {state.activeShift ? (
              <div className="flex items-center gap-1.5 text-[11px] text-[#80bfff]">
                <span className="h-1.5 w-1.5 rounded-full bg-[#4da6ff] animate-live-dot" aria-hidden="true" />
                <span>
                  {state.activeShift.status === 'working' ? 'กำลังทำงาน' : 'กำลังพักเบรค'}
                </span>
              </div>
            ) : (
              <div className="text-[11px] text-[#80bfff]">ลงเวลา &amp; เงินเดือน</div>
            )}
          </div>
        </div>

        <button
          type="button"
          onClick={actions.exportExcel}
          aria-label="บันทึกไฟล์ Excel"
          className="flex items-center gap-1.5 rounded-lg bg-[#00509e] hover:bg-[#0066cc] px-3 py-2 text-xs font-medium text-white transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#80bfff] cursor-pointer"
        >
          <FileSpreadsheet className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>Export .xlsx</span>
        </button>
      </header>

      {/* Main Content */}
      <main
        id="main-content"
        className="flex-1 min-w-0 px-4 py-5 sm:px-6 lg:px-8 lg:py-6 pb-24 lg:pb-8"
      >
        <div className="mx-auto max-w-5xl">{children}</div>
      </main>

      {/* Mobile Bottom Navigation */}
      <nav
        aria-label="เมนูหลักมือถือ"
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
        className="pointer-events-none fixed top-16 right-4 lg:top-6 lg:right-6 z-50 flex flex-col gap-2 max-w-sm"
      >
        {state.toast ? (
          <div
            role="status"
            className={`pointer-events-auto flex items-center justify-between gap-3 rounded-xl px-4 py-3 text-sm font-medium shadow-lg border ${
              state.toast.tone === 'error'
                ? 'bg-[#001f4d] text-white border-[#4da6ff]'
                : state.toast.tone === 'info'
                  ? 'bg-[#003d80] text-white border-[#80bfff]'
                  : 'bg-[#002d66] text-white border-[#4da6ff]'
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
