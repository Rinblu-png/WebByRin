import {
  createContext,
  use,
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

interface PwaContextValue {
  state: {
    isStandalone: boolean;
    canPromptInstall: boolean;
    isIosSafari: boolean;
    showIosGuide: boolean;
  };
  actions: {
    triggerInstall: () => Promise<void>;
    closeIosGuide: () => void;
  };
}

const PwaContext = createContext<PwaContextValue | null>(null);

function detectStandalone(): boolean {
  if (typeof window === 'undefined') return false;
  const mediaStandalone = window.matchMedia?.('(display-mode: standalone)').matches ?? false;
  const navStandalone = Boolean((window.navigator as { standalone?: boolean }).standalone);
  return mediaStandalone || navStandalone;
}

function detectIosSafari(): boolean {
  if (typeof window === 'undefined') return false;
  const ua = window.navigator.userAgent;
  const isIos = /iPad|iPhone|iPod/.test(ua);
  const isSafari = /Safari/.test(ua) && !/CriOS|FxiOS|EdgiOS/.test(ua);
  return isIos && isSafari;
}

export function PwaProvider({ children }: { children: ReactNode }) {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isStandalone, setIsStandalone] = useState<boolean>(() => detectStandalone());
  const [isIosSafari] = useState<boolean>(() => detectIosSafari());
  const [showIosGuide, setShowIosGuide] = useState(false);

  useEffect(() => {
    const onBeforeInstallPrompt = (event: Event) => {
      event.preventDefault();
      setDeferredPrompt(event as BeforeInstallPromptEvent);
    };

    const onAppInstalled = () => {
      setDeferredPrompt(null);
      setIsStandalone(true);
    };

    window.addEventListener('beforeinstallprompt', onBeforeInstallPrompt);
    window.addEventListener('appinstalled', onAppInstalled);

    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstallPrompt);
      window.removeEventListener('appinstalled', onAppInstalled);
    };
  }, []);

  const triggerInstall = useCallback(async () => {
    if (deferredPrompt) {
      await deferredPrompt.prompt();
      const choice = await deferredPrompt.userChoice;
      if (choice.outcome === 'accepted') {
        setDeferredPrompt(null);
      }
      return;
    }

    if (isIosSafari) {
      setShowIosGuide(true);
    }
  }, [deferredPrompt, isIosSafari]);

  const closeIosGuide = useCallback(() => {
    setShowIosGuide(false);
  }, []);

  const value = useMemo<PwaContextValue>(
    () => ({
      state: {
        isStandalone,
        canPromptInstall: deferredPrompt !== null,
        isIosSafari,
        showIosGuide,
      },
      actions: {
        triggerInstall,
        closeIosGuide,
      },
    }),
    [isStandalone, deferredPrompt, isIosSafari, showIosGuide, triggerInstall, closeIosGuide],
  );

  return <PwaContext value={value}>{children}</PwaContext>;
}

export function usePwa(): PwaContextValue {
  const ctx = use(PwaContext);
  if (!ctx) {
    throw new Error('usePwa must be used inside PwaProvider');
  }
  return ctx;
}
