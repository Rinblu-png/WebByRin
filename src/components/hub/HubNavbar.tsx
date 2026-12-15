import { useEffect, useState } from 'react';
import { ArrowUpRight, Compass, Database, Home, Menu, X } from 'lucide-react';
import { APP_CATEGORY_LABELS, WEB_APPS, type WebAppEntry } from '../../config/apps';
import { AppLink, useRouter } from '../../context/RouterContext';
import { formatDurationHMS } from '../../lib/payroll';
import type { ActiveShift } from '../../types/payroll';
import { AppIcon } from './AppIcon';

interface HubNavbarProps {
  todayLabel: string;
  activeShift: ActiveShift | null;
  activeWorkMs: number;
  onPreloadApp: (app: WebAppEntry) => void;
  onPreloadTimeApp: () => void;
  onPreloadSettingsApp: () => void;
}

export function HubNavbar({
  todayLabel,
  activeShift,
  activeWorkMs,
  onPreloadApp,
  onPreloadTimeApp,
  onPreloadSettingsApp,
}: HubNavbarProps) {
  const { state } = useRouter();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const isWorking = activeShift?.status === 'working';

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMobileMenuOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mobileMenuOpen]);

  // Close mobile menu when route changes
  useEffect(() => {
    setMobileMenuOpen(false);
  }, [state.pathname]);

  return (
    <header className="sticky top-0 z-40 bg-[#001f4d] text-white border-b border-[#003d80]">
      <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
        {/* Brand */}
        <AppLink
          href="/"
          className="flex items-center gap-2.5 min-w-0 rounded-lg py-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4da6ff]"
        >
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#0066cc] text-white shadow-sm">
            <Compass className="h-5 w-5" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <div translate="no" className="text-base font-bold tracking-tight text-white truncate">
              WebByRin
            </div>
            <p className="text-[11px] text-[#80bfff] truncate">{todayLabel}</p>
          </div>
        </AppLink>

        {/* Desktop Navbar Links */}
        <nav aria-label="เมนูหลัก" className="hidden md:flex items-center gap-1">
          <AppLink
            href="/"
            aria-current={state.pathname === '/' ? 'page' : undefined}
            className={`inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4da6ff] ${
              state.pathname === '/'
                ? 'bg-[#0066cc] text-white shadow-xs'
                : 'text-[#b3d7ff] hover:bg-[#002d66] hover:text-white'
            }`}
          >
            <Home className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>หน้าหลัก</span>
          </AppLink>

          {WEB_APPS.map((app) => {
            const isCurrent = !app.external && state.pathname === app.href;
            return (
              <AppLink
                key={app.id}
                href={app.href}
                external={app.external}
                onPreload={() => onPreloadApp(app)}
                aria-current={isCurrent ? 'page' : undefined}
                className={`inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4da6ff] ${
                  isCurrent
                    ? 'bg-[#0066cc] text-white shadow-xs'
                    : 'text-[#b3d7ff] hover:bg-[#002d66] hover:text-white'
                }`}
              >
                <AppIcon name={app.icon} className="h-4 w-4 shrink-0" />
                <span className="whitespace-nowrap">{app.shortName}</span>
                {app.external ? (
                  <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-[#80bfff]" aria-hidden="true" />
                ) : null}
              </AppLink>
            );
          })}
        </nav>

        {/* Right Side: Live Status + Settings + Mobile Burger Button */}
        <div className="flex items-center gap-2 shrink-0">
          {activeShift ? (
            <AppLink
              href="/time?tab=clock"
              onPreload={onPreloadTimeApp}
              className="inline-flex items-center gap-2 rounded-full bg-[#002d66] hover:bg-[#003d80] border border-[#00509e] px-3 py-1.5 text-xs font-medium text-white transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4da6ff]"
            >
              <span
                className={`h-2 w-2 rounded-full animate-live-dot ${
                  isWorking ? 'bg-[#4da6ff]' : 'bg-[#b3d7ff]'
                }`}
                aria-hidden="true"
              />
              <span className="hidden sm:inline">{isWorking ? 'กำลังทำงาน' : 'พักเบรค'}</span>
              <span className="font-mono tabular-nums text-[#b3d7ff]">
                {formatDurationHMS(activeWorkMs)}
              </span>
            </AppLink>
          ) : null}

          <AppLink
            href="/settings"
            onPreload={onPreloadSettingsApp}
            aria-label="ตั้งค่าระบบและฐานข้อมูล"
            title="ตั้งค่าระบบ & ฐานข้อมูล"
            className="hidden md:inline-flex h-9 w-9 items-center justify-center rounded-xl bg-[#002d66] hover:bg-[#003d80] text-[#b3d7ff] hover:text-white border border-[#003d80] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4da6ff]"
          >
            <Database className="h-4 w-4" aria-hidden="true" />
          </AppLink>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((open) => !open)}
            aria-label={mobileMenuOpen ? 'ปิดเมนูนำทาง' : 'เปิดเมนูนำทาง'}
            aria-expanded={mobileMenuOpen}
            aria-controls="mobile-nav-drawer"
            className="md:hidden inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[#002d66] hover:bg-[#003d80] text-white border border-[#003d80] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4da6ff]"
          >
            {mobileMenuOpen ? (
              <X className="h-5 w-5" aria-hidden="true" />
            ) : (
              <Menu className="h-5 w-5" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {/* Mobile Burger Drawer */}
      {mobileMenuOpen ? (
        <>
          <div
            aria-hidden="true"
            onClick={() => setMobileMenuOpen(false)}
            className="md:hidden fixed inset-x-0 top-16 bottom-0 z-30 bg-[#001f4d]/45"
          />
          <nav
            id="mobile-nav-drawer"
            aria-label="เมนูหลักมือถือ"
            className="md:hidden fixed inset-x-0 top-16 z-40 max-h-[calc(100dvh-4rem)] overflow-y-auto overscroll-contain bg-[#001f4d] border-b border-[#003d80] shadow-xl px-4 py-4 space-y-1.5"
          >
            <AppLink
              href="/"
              onClick={() => setMobileMenuOpen(false)}
              aria-current={state.pathname === '/' ? 'page' : undefined}
              className={`flex items-center gap-3 rounded-xl px-4 py-3 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4da6ff] ${
                state.pathname === '/'
                  ? 'bg-[#0066cc] text-white'
                  : 'text-[#b3d7ff] hover:bg-[#002d66] hover:text-white'
              }`}
            >
              <Home className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>หน้าหลัก WebByRin</span>
            </AppLink>

            <div className="pt-2 pb-1 px-2 text-[11px] font-semibold text-[#80bfff]">
              เว็บแอปทั้งหมด ({WEB_APPS.length})
            </div>

            {WEB_APPS.map((app) => {
              const isCurrent = !app.external && state.pathname === app.href;
              return (
                <AppLink
                  key={app.id}
                  href={app.href}
                  external={app.external}
                  onPreload={() => onPreloadApp(app)}
                  onClick={() => setMobileMenuOpen(false)}
                  aria-current={isCurrent ? 'page' : undefined}
                  className={`flex items-center gap-3 rounded-xl px-4 py-3 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4da6ff] ${
                    isCurrent
                      ? 'bg-[#0066cc] text-white'
                      : 'text-[#e0f0ff] hover:bg-[#002d66]'
                  }`}
                >
                  <div
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${
                      isCurrent ? 'bg-[#00509e] text-white' : 'bg-[#002d66] text-[#80bfff]'
                    }`}
                  >
                    <AppIcon name={app.icon} className="h-4 w-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-semibold truncate">{app.name}</div>
                    <div className="text-xs text-[#80bfff] truncate">
                      {APP_CATEGORY_LABELS[app.category]} ·{' '}
                      <span className="font-mono">{app.href}</span>
                    </div>
                  </div>
                  {app.external ? (
                    <ArrowUpRight className="h-4 w-4 shrink-0 text-[#80bfff]" aria-hidden="true" />
                  ) : null}
                </AppLink>
              );
            })}

            <div className="pt-2 border-t border-[#002d66]">
              <AppLink
                href="/settings"
                onPreload={onPreloadSettingsApp}
                onClick={() => setMobileMenuOpen(false)}
                aria-current={state.pathname === '/settings' ? 'page' : undefined}
                className="flex items-center gap-3 rounded-xl px-4 py-3 text-sm font-medium text-[#b3d7ff] hover:bg-[#002d66] hover:text-white transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4da6ff]"
              >
                <Database className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>ตั้งค่าระบบ &amp; ฐานข้อมูล</span>
              </AppLink>
            </div>
          </nav>
        </>
      ) : null}
    </header>
  );
}
