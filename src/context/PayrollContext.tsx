import {
  createContext,
  use,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import type {
  ActiveShift,
  AppTab,
  PayrollCycle,
  PayrollSettings,
  PayrollSummary,
  PersistedAppState,
  WorkLog,
} from '../types/payroll';
import {
  calculatePayrollSummary,
  createCompletedWorkLog,
  getCycleForDate,
  listRelevantCycles,
  recalculateWorkLog,
  toLocalDateKey,
} from '../lib/payroll';
import { parseExcelBuffer, triggerExcelDownload } from '../lib/excel';
import {
  loadSheetsConfig,
  pullFromGoogleSheets,
  pushToGoogleSheets,
  saveSheetsConfig,
  type SheetsSyncConfig,
} from '../lib/sheets';
import {
  createInitialState,
  createSampleWorkLogs,
  loadPersistedState,
  savePersistedState,
} from '../lib/storage';

export interface ToastMessage {
  id: number;
  tone: 'success' | 'info' | 'error';
  text: string;
}

export type SyncStatus = 'idle' | 'syncing' | 'synced' | 'error';

interface PayrollContextValue {
  state: {
    settings: PayrollSettings;
    activeShift: ActiveShift | null;
    logs: WorkLog[];
    lastExportedAt: string | null;
    activeTab: AppTab;
    selectedCycleKey: string;
    toast: ToastMessage | null;
    lastCompletedLog: WorkLog | null;
    sheetsConfig: SheetsSyncConfig;
    syncStatus: SyncStatus;
    syncError: string | null;
  };
  actions: {
    clockIn: (note?: string) => void;
    startBreak: () => void;
    endBreak: () => void;
    clockOut: () => void;
    updateActiveNote: (note: string) => void;
    addLog: (input: Omit<WorkLog, 'id' | 'date' | 'totalBreakMinutes' | 'netWorkMinutes' | 'dailyPay'>) => void;
    updateLog: (id: string, input: Omit<WorkLog, 'id' | 'date' | 'totalBreakMinutes' | 'netWorkMinutes' | 'dailyPay'>) => void;
    deleteLog: (id: string) => void;
    updateSettings: (next: PayrollSettings) => void;
    exportExcel: () => Promise<void>;
    importExcel: (file: File) => Promise<void>;
    updateSheetsConfig: (next: Pick<SheetsSyncConfig, 'webAppUrl' | 'token' | 'autoSync'>) => void;
    syncPullFromSheets: (overrideConfig?: SheetsSyncConfig) => Promise<void>;
    syncPushToSheets: (overrideConfig?: SheetsSyncConfig) => Promise<void>;
    loadSampleData: () => void;
    resetAllData: () => void;
    setActiveTab: (tab: AppTab) => void;
    setSelectedCycleKey: (key: string) => void;
    dismissToast: () => void;
    clearLastCompletedLog: () => void;
  };
  meta: {
    todayDateKey: string;
    cycles: PayrollCycle[];
    currentCycle: PayrollCycle;
    selectedCycle: PayrollCycle;
    selectedSummary: PayrollSummary;
    currentSummary: PayrollSummary;
    allSummaries: PayrollSummary[];
    todayLogs: WorkLog[];
  };
}

const PayrollContext = createContext<PayrollContextValue | null>(null);

const VALID_TABS: ReadonlySet<string> = new Set(['clock', 'history', 'payroll', 'settings']);

function readTabFromUrl(): AppTab {
  if (typeof window === 'undefined') return 'clock';
  const param = new URLSearchParams(window.location.search).get('tab');
  return param && VALID_TABS.has(param) ? (param as AppTab) : 'clock';
}

function createId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
}

export function PayrollProvider({ children }: { children: ReactNode }) {
  const [persisted, setPersisted] = useState<PersistedAppState>(() => loadPersistedState());
  const [sheetsConfig, setSheetsConfig] = useState<SheetsSyncConfig>(() => loadSheetsConfig());
  const [syncStatus, setSyncStatus] = useState<SyncStatus>('idle');
  const [syncError, setSyncError] = useState<string | null>(null);
  const [mutationVersion, setMutationVersion] = useState(0);

  const [activeTab, setActiveTabState] = useState<AppTab>(() => readTabFromUrl());
  const [todayDateKey] = useState<string>(() => toLocalDateKey(new Date()));
  const [selectedCycleKey, setSelectedCycleKey] = useState<string>(() => {
    const initial = loadPersistedState();
    return getCycleForDate(toLocalDateKey(new Date()), initial.settings.cycleStartDay).key;
  });
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const [lastCompletedLog, setLastCompletedLog] = useState<WorkLog | null>(null);

  const hasInitialPulledRef = useRef(false);

  const showToast = useCallback((text: string, tone: ToastMessage['tone'] = 'success') => {
    setToast({ id: Date.now(), tone, text });
  }, []);

  useEffect(() => {
    savePersistedState(persisted);
  }, [persisted]);

  useEffect(() => {
    saveSheetsConfig(sheetsConfig);
  }, [sheetsConfig]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 4000);
    return () => window.clearTimeout(timer);
  }, [toast]);

  useEffect(() => {
    const onPopState = () => {
      setActiveTabState(readTabFromUrl());
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const setActiveTab = useCallback((tab: AppTab) => {
    setActiveTabState(tab);
    const url = new URL(window.location.href);
    url.pathname = '/time';
    url.searchParams.set('tab', tab);
    window.history.pushState({}, '', url);
  }, []);

  const currentCycle = useMemo(
    () => getCycleForDate(todayDateKey, persisted.settings.cycleStartDay),
    [todayDateKey, persisted.settings.cycleStartDay],
  );

  const cycles = useMemo(
    () => listRelevantCycles(persisted.logs, persisted.settings.cycleStartDay, todayDateKey),
    [persisted.logs, persisted.settings.cycleStartDay, todayDateKey],
  );

  const selectedCycle = useMemo(
    () => cycles.find((c) => c.key === selectedCycleKey) ?? currentCycle,
    [cycles, selectedCycleKey, currentCycle],
  );

  const allSummaries = useMemo(
    () => cycles.map((c) => calculatePayrollSummary(persisted.logs, c, persisted.settings)),
    [cycles, persisted.logs, persisted.settings],
  );

  const selectedSummary = useMemo(
    () =>
      allSummaries.find((s) => s.cycle.key === selectedCycle.key) ??
      calculatePayrollSummary(persisted.logs, selectedCycle, persisted.settings),
    [allSummaries, persisted.logs, selectedCycle, persisted.settings],
  );

  const currentSummary = useMemo(
    () =>
      allSummaries.find((s) => s.cycle.key === currentCycle.key) ??
      calculatePayrollSummary(persisted.logs, currentCycle, persisted.settings),
    [allSummaries, persisted.logs, currentCycle, persisted.settings],
  );

  const todayLogs = useMemo(
    () =>
      persisted.logs
        .filter((log) => log.date === todayDateKey)
        .toSorted((a, b) => b.clockIn.localeCompare(a.clockIn)),
    [persisted.logs, todayDateKey],
  );

  const markMutated = useCallback(() => {
    setMutationVersion((v) => v + 1);
  }, []);

  // Pull from Google Sheets once on initial load if configured
  useEffect(() => {
    if (hasInitialPulledRef.current) return;
    if (!sheetsConfig.webAppUrl.trim()) return;
    hasInitialPulledRef.current = true;

    let cancelled = false;
    setSyncStatus('syncing');
    setSyncError(null);

    pullFromGoogleSheets(sheetsConfig)
      .then((res) => {
        if (cancelled) return;
        if (res.hasData) {
          setPersisted((prev) => ({
            ...prev,
            settings: res.settings,
            activeShift: res.activeShift,
            logs: res.logs,
          }));
          const nextCycle = getCycleForDate(todayDateKey, res.settings.cycleStartDay);
          setSelectedCycleKey(nextCycle.key);
        }
        setSheetsConfig((prev) => ({ ...prev, lastSyncedAt: res.syncedAt }));
        setSyncStatus('synced');
      })
      .catch((err) => {
        if (cancelled) return;
        setSyncStatus('error');
        setSyncError(err instanceof Error ? err.message : 'ดึงข้อมูลจาก Google Sheets ไม่สำเร็จ');
      });

    return () => {
      cancelled = true;
    };
  }, [sheetsConfig, todayDateKey]);

  // Auto-push to Google Sheets after local mutations
  useEffect(() => {
    if (mutationVersion === 0) return;
    if (!sheetsConfig.webAppUrl.trim() || !sheetsConfig.autoSync) return;

    const timer = window.setTimeout(() => {
      setSyncStatus('syncing');
      setSyncError(null);
      pushToGoogleSheets(sheetsConfig, {
        settings: persisted.settings,
        activeShift: persisted.activeShift,
        logs: persisted.logs,
        summaries: allSummaries,
      })
        .then((res) => {
          setSheetsConfig((prev) => ({ ...prev, lastSyncedAt: res.syncedAt }));
          setSyncStatus('synced');
        })
        .catch((err) => {
          setSyncStatus('error');
          setSyncError(err instanceof Error ? err.message : 'ซิงก์ขึ้น Google Sheets ไม่สำเร็จ');
        });
    }, 600);

    return () => window.clearTimeout(timer);
  }, [
    mutationVersion,
    sheetsConfig.webAppUrl,
    sheetsConfig.token,
    sheetsConfig.autoSync,
    persisted.settings,
    persisted.activeShift,
    persisted.logs,
    allSummaries,
  ]);

  const clockIn = useCallback(
    (note = '') => {
      const nowIso = new Date().toISOString();
      setPersisted((prev) => {
        if (prev.activeShift) return prev;
        return {
          ...prev,
          activeShift: {
            id: createId('shift'),
            clockIn: nowIso,
            breaks: [],
            status: 'working',
            hourlyRate: prev.settings.hourlyRate,
            note,
          },
        };
      });
      setLastCompletedLog(null);
      markMutated();
      showToast('ลงเวลาเข้างานเรียบร้อย กำลังนับเวลาทำงาน', 'success');
    },
    [markMutated, showToast],
  );

  const startBreak = useCallback(() => {
    const nowIso = new Date().toISOString();
    setPersisted((prev) => {
      if (!prev.activeShift || prev.activeShift.status !== 'working') return prev;
      return {
        ...prev,
        activeShift: {
          ...prev.activeShift,
          status: 'on_break',
          breaks: [...prev.activeShift.breaks, { start: nowIso, end: null }],
        },
      };
    });
    markMutated();
    showToast('เริ่มพักเบรคแล้ว หยุดนับเวลาทำงานชั่วคราว', 'info');
  }, [markMutated, showToast]);

  const endBreak = useCallback(() => {
    const nowIso = new Date().toISOString();
    setPersisted((prev) => {
      if (!prev.activeShift || prev.activeShift.status !== 'on_break') return prev;
      const updatedBreaks = prev.activeShift.breaks.map((brk, index) =>
        index === prev.activeShift!.breaks.length - 1 && brk.end === null
          ? { ...brk, end: nowIso }
          : brk,
      );
      return {
        ...prev,
        activeShift: {
          ...prev.activeShift,
          status: 'working',
          breaks: updatedBreaks,
        },
      };
    });
    markMutated();
    showToast('หมดเวลาพักเบรค กลับมานับเวลาทำงานต่อแล้ว', 'success');
  }, [markMutated, showToast]);

  const clockOut = useCallback(() => {
    const nowIso = new Date().toISOString();
    let completed: WorkLog | null = null;
    setPersisted((prev) => {
      if (!prev.activeShift) return prev;
      completed = createCompletedWorkLog(prev.activeShift, nowIso);
      return {
        ...prev,
        activeShift: null,
        logs: [completed, ...prev.logs],
      };
    });
    if (completed) {
      setLastCompletedLog(completed);
      markMutated();
      showToast('ลงเวลาออกงานสำเร็จ สรุปยอดวันนี้พร้อมแล้ว', 'success');
    }
  }, [markMutated, showToast]);

  const updateActiveNote = useCallback(
    (note: string) => {
      setPersisted((prev) => {
        if (!prev.activeShift) return prev;
        return {
          ...prev,
          activeShift: { ...prev.activeShift, note },
        };
      });
      markMutated();
    },
    [markMutated],
  );

  const addLog = useCallback(
    (input: Omit<WorkLog, 'id' | 'date' | 'totalBreakMinutes' | 'netWorkMinutes' | 'dailyPay'>) => {
      const log = recalculateWorkLog({ ...input, id: createId('log') });
      setPersisted((prev) => ({
        ...prev,
        logs: [log, ...prev.logs],
      }));
      markMutated();
      showToast('เพิ่มบันทึกเวลาทำงานเรียบร้อย', 'success');
    },
    [markMutated, showToast],
  );

  const updateLog = useCallback(
    (
      id: string,
      input: Omit<WorkLog, 'id' | 'date' | 'totalBreakMinutes' | 'netWorkMinutes' | 'dailyPay'>,
    ) => {
      const updated = recalculateWorkLog({ ...input, id });
      setPersisted((prev) => ({
        ...prev,
        logs: prev.logs.map((item) => (item.id === id ? updated : item)),
      }));
      markMutated();
      showToast('อัปเดตบันทึกเวลาทำงานแล้ว', 'success');
    },
    [markMutated, showToast],
  );

  const deleteLog = useCallback(
    (id: string) => {
      setPersisted((prev) => ({
        ...prev,
        logs: prev.logs.filter((item) => item.id !== id),
      }));
      setLastCompletedLog((prev) => (prev?.id === id ? null : prev));
      markMutated();
      showToast('ลบบันทึกการทำงานแล้ว', 'info');
    },
    [markMutated, showToast],
  );

  const updateSettings = useCallback(
    (next: PayrollSettings) => {
      setPersisted((prev) => ({
        ...prev,
        settings: next,
      }));
      const nextCurrentCycle = getCycleForDate(todayDateKey, next.cycleStartDay);
      setSelectedCycleKey(nextCurrentCycle.key);
      markMutated();
      showToast('บันทึกการตั้งค่าเรียบร้อย', 'success');
    },
    [markMutated, showToast, todayDateKey],
  );

  const exportExcel = useCallback(async () => {
    const stamp = toLocalDateKey(new Date());
    await triggerExcelDownload(
      persisted.settings,
      persisted.logs,
      allSummaries,
      `WebByRin-Payroll-${stamp}.xlsx`,
    );
    setPersisted((prev) => ({
      ...prev,
      lastExportedAt: new Date().toISOString(),
    }));
    showToast('ส่งออกฐานข้อมูล Excel (.xlsx) เรียบร้อยแล้ว', 'success');
  }, [persisted.settings, persisted.logs, allSummaries, showToast]);

  const importExcel = useCallback(
    async (file: File) => {
      try {
        const buffer = await file.arrayBuffer();
        const { settings, logs } = await parseExcelBuffer(buffer);
        setPersisted((prev) => ({
          ...prev,
          settings,
          logs,
        }));
        const nextCurrentCycle = getCycleForDate(todayDateKey, settings.cycleStartDay);
        setSelectedCycleKey(nextCurrentCycle.key);
        markMutated();
        showToast(`นำเข้าข้อมูลสำเร็จ (${logs.length} รายการ)`, 'success');
      } catch (err) {
        const message =
          err instanceof Error ? err.message : 'ไม่สามารถอ่านไฟล์ Excel ได้ กรุณาตรวจสอบรูปแบบไฟล์';
        showToast(message, 'error');
      }
    },
    [markMutated, showToast, todayDateKey],
  );

  const updateSheetsConfig = useCallback(
    (next: Pick<SheetsSyncConfig, 'webAppUrl' | 'token' | 'autoSync'>) => {
      setSheetsConfig((prev) => ({
        ...prev,
        webAppUrl: next.webAppUrl.trim(),
        token: next.token.trim(),
        autoSync: next.autoSync,
      }));
      setSyncError(null);
      showToast('บันทึกการเชื่อมต่อ Google Sheets แล้ว', 'success');
    },
    [showToast],
  );

  const syncPullFromSheets = useCallback(
    async (overrideConfig?: SheetsSyncConfig) => {
      const targetConfig = overrideConfig ?? sheetsConfig;
      setSyncStatus('syncing');
      setSyncError(null);
      try {
        const res = await pullFromGoogleSheets(targetConfig);
        if (res.hasData) {
          setPersisted((prev) => ({
            ...prev,
            settings: res.settings,
            activeShift: res.activeShift,
            logs: res.logs,
          }));
          const nextCycle = getCycleForDate(todayDateKey, res.settings.cycleStartDay);
          setSelectedCycleKey(nextCycle.key);
        }
        setSheetsConfig((prev) => ({
          ...prev,
          webAppUrl: targetConfig.webAppUrl.trim(),
          token: targetConfig.token.trim(),
          autoSync: targetConfig.autoSync,
          lastSyncedAt: res.syncedAt,
        }));
        setSyncStatus('synced');
        showToast(
          res.hasData
            ? `ดึงข้อมูลจาก Google Sheets สำเร็จ (${res.logs.length} รายการ)`
            : 'เชื่อมต่อ Google Sheets สำเร็จ (ยังไม่มีข้อมูลในชีต)',
          'success',
        );
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'ดึงข้อมูลจาก Google Sheets ไม่สำเร็จ';
        setSyncStatus('error');
        setSyncError(msg);
        showToast(msg, 'error');
      }
    },
    [sheetsConfig, showToast, todayDateKey],
  );

  const syncPushToSheets = useCallback(
    async (overrideConfig?: SheetsSyncConfig) => {
      const targetConfig = overrideConfig ?? sheetsConfig;
      setSyncStatus('syncing');
      setSyncError(null);
      try {
        const res = await pushToGoogleSheets(targetConfig, {
          settings: persisted.settings,
          activeShift: persisted.activeShift,
          logs: persisted.logs,
          summaries: allSummaries,
        });
        setSheetsConfig((prev) => ({
          ...prev,
          webAppUrl: targetConfig.webAppUrl.trim(),
          token: targetConfig.token.trim(),
          autoSync: targetConfig.autoSync,
          lastSyncedAt: res.syncedAt,
        }));
        setSyncStatus('synced');
        showToast('บันทึกข้อมูลขึ้น Google Sheets เรียบร้อยแล้ว', 'success');
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'บันทึกขึ้น Google Sheets ไม่สำเร็จ';
        setSyncStatus('error');
        setSyncError(msg);
        showToast(msg, 'error');
      }
    },
    [sheetsConfig, persisted.settings, persisted.activeShift, persisted.logs, allSummaries, showToast],
  );

  const loadSampleData = useCallback(() => {
    setPersisted((prev) => ({
      ...prev,
      logs: createSampleWorkLogs(prev.settings),
    }));
    markMutated();
    showToast('โหลดข้อมูลตัวอย่าง 8 วันเรียบร้อยแล้ว', 'info');
  }, [markMutated, showToast]);

  const resetAllData = useCallback(() => {
    const fresh = createInitialState();
    setPersisted(fresh);
    setLastCompletedLog(null);
    setSelectedCycleKey(getCycleForDate(todayDateKey, fresh.settings.cycleStartDay).key);
    markMutated();
    showToast('ล้างข้อมูลทั้งหมดกลับเป็นค่าเริ่มต้นแล้ว', 'info');
  }, [markMutated, showToast, todayDateKey]);

  const dismissToast = useCallback(() => setToast(null), []);
  const clearLastCompletedLog = useCallback(() => setLastCompletedLog(null), []);

  const value: PayrollContextValue = {
    state: {
      settings: persisted.settings,
      activeShift: persisted.activeShift,
      logs: persisted.logs,
      lastExportedAt: persisted.lastExportedAt,
      activeTab,
      selectedCycleKey,
      toast,
      lastCompletedLog,
      sheetsConfig,
      syncStatus,
      syncError,
    },
    actions: {
      clockIn,
      startBreak,
      endBreak,
      clockOut,
      updateActiveNote,
      addLog,
      updateLog,
      deleteLog,
      updateSettings,
      exportExcel,
      importExcel,
      updateSheetsConfig,
      syncPullFromSheets,
      syncPushToSheets,
      loadSampleData,
      resetAllData,
      setActiveTab,
      setSelectedCycleKey,
      dismissToast,
      clearLastCompletedLog,
    },
    meta: {
      todayDateKey,
      cycles,
      currentCycle,
      selectedCycle,
      selectedSummary,
      currentSummary,
      allSummaries,
      todayLogs,
    },
  };

  return <PayrollContext value={value}>{children}</PayrollContext>;
}

export function usePayroll(): PayrollContextValue {
  const ctx = use(PayrollContext);
  if (!ctx) {
    throw new Error('usePayroll must be used inside PayrollProvider');
  }
  return ctx;
}
