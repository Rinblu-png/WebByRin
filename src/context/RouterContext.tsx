import {
  createContext,
  use,
  useCallback,
  useEffect,
  useMemo,
  useState,
  type AnchorHTMLAttributes,
  type MouseEvent,
  type ReactNode,
} from 'react';

interface LocationState {
  pathname: string;
  search: string;
}

interface RouterContextValue {
  state: LocationState;
  actions: {
    navigate: (to: string, options?: { replace?: boolean }) => void;
  };
  meta: {
    isHub: boolean;
    isTimeApp: boolean;
    isCalendarApp: boolean;
    isFinanceApp: boolean;
    isSettingsApp: boolean;
  };
}

const RouterContext = createContext<RouterContextValue | null>(null);

const LEGACY_TIME_TABS = new Set(['clock', 'history', 'payroll', 'settings']);

function normalizePathname(raw: string): string {
  if (!raw || raw === '/') return '/';
  return raw.endsWith('/') ? raw.slice(0, -1) : raw;
}

function readLocation(): LocationState {
  if (typeof window === 'undefined') {
    return { pathname: '/', search: '' };
  }

  const pathname = normalizePathname(window.location.pathname);
  const search = window.location.search;

  // Backward compatibility: redirect old /?tab=... bookmarks to /time?tab=...
  if (pathname === '/' && search) {
    const tab = new URLSearchParams(search).get('tab');
    if (tab && LEGACY_TIME_TABS.has(tab)) {
      const nextUrl = `/time${search}`;
      window.history.replaceState({}, '', nextUrl);
      return { pathname: '/time', search };
    }
  }

  return { pathname, search };
}

export function RouterProvider({ children }: { children: ReactNode }) {
  const [location, setLocation] = useState<LocationState>(() => readLocation());

  useEffect(() => {
    const onPopState = () => {
      setLocation(readLocation());
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const navigate = useCallback((to: string, options?: { replace?: boolean }) => {
    if (typeof window === 'undefined') return;
    const prevPathname = normalizePathname(window.location.pathname);
    const targetUrl = new URL(to, window.location.origin);
    const nextPathname = normalizePathname(targetUrl.pathname);
    const nextSearch = targetUrl.search;
    const nextFull = `${nextPathname}${nextSearch}${targetUrl.hash}`;

    if (options?.replace) {
      window.history.replaceState({}, '', nextFull);
    } else {
      window.history.pushState({}, '', nextFull);
    }

    setLocation({ pathname: nextPathname, search: nextSearch });

    if (nextPathname !== prevPathname) {
      window.scrollTo({ top: 0, behavior: 'auto' });
    }
  }, []);

  const isHub = location.pathname === '/';
  const isTimeApp = location.pathname === '/time';
  const isCalendarApp = location.pathname === '/calendar';
  const isFinanceApp = location.pathname === '/finance';
  const isSettingsApp = location.pathname === '/settings';

  useEffect(() => {
    if (isHub) {
      document.title = 'WebByRin — ศูนย์รวมเว็บแอปส่วนตัว';
    } else if (isTimeApp) {
      document.title = 'ลงเวลาทำงาน & เงินเดือน — WebByRin';
    } else if (isCalendarApp) {
      document.title = 'ตารางงานรายเดือน & ปฏิทินไทย — WebByRin';
    } else if (isFinanceApp) {
      document.title = 'บันทึกรายรับ-รายจ่าย — WebByRin';
    } else if (isSettingsApp) {
      document.title = 'ตั้งค่าระบบ & ฐานข้อมูล — WebByRin';
    } else {
      document.title = 'ไม่พบหน้านี้ — WebByRin';
    }
  }, [isHub, isTimeApp, isCalendarApp, isFinanceApp, isSettingsApp]);

  const value = useMemo<RouterContextValue>(
    () => ({
      state: location,
      actions: { navigate },
      meta: { isHub, isTimeApp, isCalendarApp, isFinanceApp, isSettingsApp },
    }),
    [location, navigate, isHub, isTimeApp, isCalendarApp, isFinanceApp, isSettingsApp],
  );

  return <RouterContext value={value}>{children}</RouterContext>;
}

export function useRouter(): RouterContextValue {
  const ctx = use(RouterContext);
  if (!ctx) {
    throw new Error('useRouter must be used inside RouterProvider');
  }
  return ctx;
}

export interface AppLinkProps extends Omit<AnchorHTMLAttributes<HTMLAnchorElement>, 'href'> {
  href: string;
  external?: boolean;
  onPreload?: () => void;
}

export function AppLink({
  href,
  external,
  onPreload,
  onClick,
  onMouseEnter,
  onFocus,
  children,
  ...rest
}: AppLinkProps) {
  const { actions } = useRouter();
  const isExternal = external ?? /^https?:\/\//i.test(href);

  const handleClick = (event: MouseEvent<HTMLAnchorElement>) => {
    onClick?.(event);
    if (
      event.defaultPrevented ||
      isExternal ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey ||
      event.button !== 0
    ) {
      return;
    }
    event.preventDefault();
    actions.navigate(href);
  };

  return (
    <a
      href={href}
      target={isExternal ? '_blank' : undefined}
      rel={isExternal ? 'noopener noreferrer' : undefined}
      onClick={handleClick}
      onMouseEnter={(e) => {
        onPreload?.();
        onMouseEnter?.(e);
      }}
      onFocus={(e) => {
        onPreload?.();
        onFocus?.(e);
      }}
      {...rest}
    >
      {children}
    </a>
  );
}
