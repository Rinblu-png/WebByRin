import { lazy, Suspense } from 'react';
import { ArrowLeft, Compass } from 'lucide-react';
import { HubPage } from './components/hub/HubPage';
import { PwaProvider } from './context/PwaContext';
import { AppLink, RouterProvider, useRouter } from './context/RouterContext';

const loadTimePayrollApp = () => import('./apps/TimePayrollApp');
const LazyTimePayrollApp = lazy(loadTimePayrollApp);

const loadCalendarApp = () => import('./apps/CalendarApp');
const LazyCalendarApp = lazy(loadCalendarApp);

const loadFinanceApp = () => import('./apps/FinanceApp');
const LazyFinanceApp = lazy(loadFinanceApp);

const loadSettingsApp = () => import('./apps/SystemSettingsApp');
const LazySettingsApp = lazy(loadSettingsApp);

let preloadedTimeApp = false;
function preloadTimePayrollApp(): void {
  if (preloadedTimeApp) return;
  preloadedTimeApp = true;
  void loadTimePayrollApp();
}

let preloadedCalendarApp = false;
function preloadCalendarApp(): void {
  if (preloadedCalendarApp) return;
  preloadedCalendarApp = true;
  void loadCalendarApp();
}

let preloadedFinanceApp = false;
function preloadFinanceApp(): void {
  if (preloadedFinanceApp) return;
  preloadedFinanceApp = true;
  void loadFinanceApp();
}

let preloadedSettingsApp = false;
function preloadSettingsApp(): void {
  if (preloadedSettingsApp) return;
  preloadedSettingsApp = true;
  void loadSettingsApp();
}

const loadingFallback = (
  <div className="min-h-dvh bg-[#e0f0ff] text-[#001f4d] flex items-center justify-center px-4">
    <div
      role="status"
      aria-live="polite"
      className="flex items-center gap-3 rounded-2xl bg-white border border-[#b3d7ff] px-5 py-3.5 text-sm font-medium text-[#001f4d] shadow-sm"
    >
      <span
        className="h-4 w-4 rounded-full border-2 border-[#b3d7ff] border-t-[#0066cc] animate-spin"
        aria-hidden="true"
      />
      <span>กำลังเปิดหน้าเว็บ…</span>
    </div>
  </div>
);

function NotFoundView() {
  const { state } = useRouter();

  return (
    <div className="min-h-dvh bg-[#e0f0ff] text-[#001f4d] flex items-center justify-center px-4">
      <main className="w-full max-w-md rounded-2xl bg-white border border-[#b3d7ff] p-6 sm:p-8 shadow-[0_8px_24px_-12px_rgba(0,31,77,0.14)] text-center">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-[#001f4d] text-white">
          <Compass className="h-6 w-6" aria-hidden="true" />
        </div>
        <h1 className="mt-4 heading-balance text-xl font-bold text-[#001f4d]">
          ไม่พบหน้าที่คุณต้องการ
        </h1>
        <p className="mt-2 text-sm text-[#003d80]">
          ไม่พบเส้นทาง{' '}
          <code className="font-mono rounded bg-[#e0f0ff] px-1.5 py-0.5 text-[#001f4d]">
            {state.pathname}
          </code>{' '}
          ใน <span translate="no">WebByRin</span>
        </p>
        <div className="mt-6">
          <AppLink
            href="/"
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#0066cc] hover:bg-[#00509e] px-5 py-2.5 text-sm font-semibold text-white transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0066cc] focus-visible:ring-offset-2"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>กลับหน้าหลัก WebByRin</span>
          </AppLink>
        </div>
      </main>
    </div>
  );
}

function AppRoutes() {
  const { meta } = useRouter();

  if (meta.isHub) {
    return (
      <HubPage
        onPreloadTimeApp={preloadTimePayrollApp}
        onPreloadCalendarApp={preloadCalendarApp}
        onPreloadFinanceApp={preloadFinanceApp}
        onPreloadSettingsApp={preloadSettingsApp}
      />
    );
  }

  if (meta.isTimeApp) {
    return (
      <Suspense fallback={loadingFallback}>
        <LazyTimePayrollApp />
      </Suspense>
    );
  }

  if (meta.isCalendarApp) {
    return (
      <Suspense fallback={loadingFallback}>
        <LazyCalendarApp />
      </Suspense>
    );
  }

  if (meta.isFinanceApp) {
    return (
      <Suspense fallback={loadingFallback}>
        <LazyFinanceApp />
      </Suspense>
    );
  }

  if (meta.isSettingsApp) {
    return (
      <Suspense fallback={loadingFallback}>
        <LazySettingsApp />
      </Suspense>
    );
  }

  return <NotFoundView />;
}

export function App() {
  return (
    <PwaProvider>
      <RouterProvider>
        <AppRoutes />
      </RouterProvider>
    </PwaProvider>
  );
}

export default App;
