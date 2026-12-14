import {
  createContext,
  use,
  useCallback,
  useEffect,
  useMemo,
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
  const [activeTab, setActiveTabState] = useState<AppTab>(() => readTabFromUrl());
  const [todayDateKey] = useState<string>(() => toLocalDateKey(new Date()));
  const [selectedCycleKey, setSelectedCycleKey] = useState<string>(() => {
    const initial = loadPersistedState();
    return getCycleForDate(toLocalDateKey(new Date()), initial.settings.cycleStartDay).key;
  });
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const [lastCompletedLog, setLastCompletedLog] = useState<WorkLog | null>(null);

  const showToast = useCallback((text: string, tone: ToastMessage['tone'] = 'success') => {
    setToast({ id: Date.now(), tone, text });
  }, []);

  useEffect(() => {
    savePersistedState(persisted);
  }, [persisted]);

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
      showToast('ลงเวลาเข้างานเรียบร้อย กำลังนับเวลาทำงาน', 'success');
    },
    [showToast],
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
    showToast('เริ่มพักเบรคแล้ว หยุดนับเวลาทำงานชั่วคราว', 'info');
  }, [showToast]);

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
    showToast('หมดเวลาพักเบรค กลับมานับเวลาทำงานต่อแล้ว', 'success');
  }, [showToast]);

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
      showToast('ลงเวลาออกงานสำเร็จ สรุปยอดวันนี้พร้อมแล้ว', 'success');
    }
  }, [showToast]);

  const updateActiveNote = useCallback((note: string) => {
    setPersisted((prev) => {
      if (!prev.activeShift) return prev;
      return {
        ...prev,
        activeShift: { ...prev.activeShift, note },
      };
    });
  }, []);

  const addLog = useCallback(
    (input: Omit<WorkLog, 'id' | 'date' | 'totalBreakMinutes' | 'netWorkMinutes' | 'dailyPay'>) => {
      const log = recalculateWorkLog({ ...input, id: createId('log') });
      setPersisted((prev) => ({
        ...prev,
        logs: [log, ...prev.logs],
      }));
      showToast('เพิ่มบันทึกเวลาทำงานเรียบร้อย', 'success');
    },
    [showToast],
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
      showToast('อัปเดตบันทึกเวลาทำงานแล้ว', 'success');
    },
    [showToast],
  );

  const deleteLog = useCallback(
    (id: string) => {
      setPersisted((prev) => ({
        ...prev,
        logs: prev.logs.filter((item) => item.id !== id),
      }));
      setLastCompletedLog((prev) => (prev?.id === id ? null : prev));
      showToast('ลบบันทึกการทำงานแล้ว', 'info');
    },
    [showToast],
  );

  const updateSettings = useCallback(
    (next: PayrollSettings) => {
      setPersisted((prev) => ({
        ...prev,
        settings: next,
      }));
      const nextCurrentCycle = getCycleForDate(todayDateKey, next.cycleStartDay);
      setSelectedCycleKey(nextCurrentCycle.key);
      showToast('บันทึกการตั้งค่าเรียบร้อย', 'success');
    },
    [showToast, todayDateKey],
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
        showToast(`นำเข้าข้อมูลสำเร็จ (${logs.length} รายการ)`, 'success');
      } catch (err) {
        const message =
          err instanceof Error ? err.message : 'ไม่สามารถอ่านไฟล์ Excel ได้ กรุณาตรวจสอบรูปแบบไฟล์';
        showToast(message, 'error');
      }
    },
    [showToast, todayDateKey],
  );

  const loadSampleData = useCallback(() => {
    setPersisted((prev) => ({
      ...prev,
      logs: createSampleWorkLogs(prev.settings),
    }));
    showToast('โหลดข้อมูลตัวอย่าง 8 วันเรียบร้อยแล้ว', 'info');
  }, [showToast]);

  const resetAllData = useCallback(() => {
    const fresh = createInitialState();
    setPersisted(fresh);
    setLastCompletedLog(null);
    setSelectedCycleKey(getCycleForDate(todayDateKey, fresh.settings.cycleStartDay).key);
    showToast('ล้างข้อมูลทั้งหมดกลับเป็นค่าเริ่มต้นแล้ว', 'info');
  }, [showToast, todayDateKey]);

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
