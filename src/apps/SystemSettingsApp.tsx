import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Cloud,
  CloudDownload,
  CloudUpload,
  Database,
  Download,
  FileSpreadsheet,
  KeyRound,
  Link2,
  Loader2,
  RotateCcw,
  Save,
  ShieldAlert,
  Upload,
  X,
} from 'lucide-react';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { AppLink } from '../context/RouterContext';
import {
  applyFullBackupPayload,
  formatBytes,
  getDatabaseStats,
  parseFullBackupJson,
  resetDatabaseModule,
  triggerAllAppsExcelDownload,
  triggerJsonBackupDownload,
  type StorageModuleStats,
} from '../lib/backup';
import { formatThaiTime } from '../lib/payroll';
import {
  loadSheetsConfig,
  pullAllAppsFromGoogleSheets,
  pushAllAppsToGoogleSheets,
  saveSheetsConfig,
} from '../lib/sheets';

type ResetTarget = 'timePayroll' | 'calendar' | 'finance' | 'all' | null;

const RESET_COPY: Record<
  Exclude<ResetTarget, null>,
  { title: string; message: string; confirmLabel: string }
> = {
  timePayroll: {
    title: 'ล้างข้อมูลเว็บลงเวลาทำงานทั้งหมด?',
    message: 'บันทึกชั่วโมงทำงานทั้งหมดและการตั้งค่าเงินเดือนในเครื่องจะถูกลบ แนะนำให้สำรองไฟล์ก่อน',
    confirmLabel: 'ยืนยันล้างข้อมูลลงเวลา',
  },
  calendar: {
    title: 'ล้างข้อมูลตารางงานปฏิทินทั้งหมด?',
    message: 'รายการงานที่บันทึกไว้ในปฏิทินทุกเดือนจะถูกลบออกจากเครื่องนี้',
    confirmLabel: 'ยืนยันล้างข้อมูลปฏิทิน',
  },
  finance: {
    title: 'ล้างข้อมูลรายรับ-รายจ่ายทั้งหมด?',
    message: 'รายการรายรับและรายจ่ายทุกเดือนจะถูกลบออกจากเครื่องนี้',
    confirmLabel: 'ยืนยันล้างข้อมูลการเงิน',
  },
  all: {
    title: 'ล้างฐานข้อมูล WebByRin ทั้งระบบ?',
    message:
      'ข้อมูลของทั้ง 3 แอป (ลงเวลาทำงาน, ปฏิทินตารางงาน, รายรับ-รายจ่าย) ในเครื่องนี้จะถูกลบทั้งหมดและไม่สามารถย้อนกลับได้',
    confirmLabel: 'ยืนยันล้างข้อมูลทั้งหมด',
  },
};

export function SystemSettingsApp() {
  const [stats, setStats] = useState<StorageModuleStats[]>(() => getDatabaseStats());
  const [sheetsConfig, setSheetsConfig] = useState(() => loadSheetsConfig());
  const [sheetsUrl, setSheetsUrl] = useState(() => sheetsConfig.webAppUrl);
  const [sheetsToken, setSheetsToken] = useState(() => sheetsConfig.token);
  const [sheetsAutoSync, setSheetsAutoSync] = useState(() => sheetsConfig.autoSync);

  const [exportingExcel, setExportingExcel] = useState(false);
  const [importingJson, setImportingJson] = useState(false);
  const [syncingSheets, setSyncingSheets] = useState<'push' | 'pull' | null>(null);
  const [sheetsStatus, setSheetsStatus] = useState<{
    tone: 'info' | 'success' | 'error';
    text: string;
  } | null>(null);
  const [statusMessage, setStatusMessage] = useState<{
    id: number;
    tone: 'info' | 'success' | 'error';
    text: string;
  } | null>(null);
  const [resetTarget, setResetTarget] = useState<ResetTarget>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const showToast = (tone: 'info' | 'success' | 'error', text: string) => {
    setStatusMessage({ id: Date.now(), tone, text });
  };

  useEffect(() => {
    if (!statusMessage || statusMessage.tone === 'info') return;
    const timer = window.setTimeout(() => setStatusMessage(null), 5000);
    return () => window.clearTimeout(timer);
  }, [statusMessage]);

  const refreshStats = () => {
    setStats(getDatabaseStats());
  };

  const isSheetsDirty =
    sheetsUrl.trim() !== sheetsConfig.webAppUrl ||
    sheetsToken.trim() !== sheetsConfig.token ||
    sheetsAutoSync !== sheetsConfig.autoSync;

  useEffect(() => {
    if (!isSheetsDirty) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [isSheetsDirty]);

  useEffect(() => {
    const onStorage = () => {
      setStats(getDatabaseStats());
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  const totalRecords = stats.reduce((sum, item) => sum + item.count, 0);
  const totalBytes = stats.reduce((sum, item) => sum + item.bytes, 0);

  const handleExportJson = () => {
    const filename = triggerJsonBackupDownload();
    showToast('success', `สำรองไฟล์ ${filename} เรียบร้อยแล้ว`);
  };

  const handleExportExcel = async () => {
    setExportingExcel(true);
    try {
      const filename = await triggerAllAppsExcelDownload();
      showToast('success', `ส่งออกไฟล์ Excel ${filename} เรียบร้อยแล้ว`);
    } catch {
      showToast('error', 'ไม่สามารถส่งออกไฟล์ Excel ได้ กรุณาลองใหม่อีกครั้ง');
    } finally {
      setExportingExcel(false);
    }
  };

  const handleImportJson = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setImportingJson(true);
    try {
      const text = await file.text();
      const payload = parseFullBackupJson(text);
      applyFullBackupPayload(payload);
      refreshStats();
      showToast(
        'success',
        'กู้คืนฐานข้อมูลทั้งระบบเรียบร้อยแล้ว (ลงเวลาทำงาน + ปฏิทิน + รายรับ-รายจ่าย)',
      );
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'ไม่สามารถอ่านไฟล์สำรองได้');
    } finally {
      setImportingJson(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const handleSaveSheets = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const next = {
      ...sheetsConfig,
      webAppUrl: sheetsUrl.trim(),
      token: sheetsToken.trim(),
      autoSync: sheetsAutoSync,
    };
    saveSheetsConfig(next);
    setSheetsConfig(next);
    const msg = 'บันทึกการตั้งค่า Google Sheets เรียบร้อยแล้ว';
    setSheetsStatus({ tone: 'success', text: msg });
    showToast('success', msg);
  };

  const handlePushAllToSheets = async () => {
    const activeConfig = {
      ...sheetsConfig,
      webAppUrl: sheetsUrl.trim(),
      token: sheetsToken.trim(),
      autoSync: sheetsAutoSync,
    };
    saveSheetsConfig(activeConfig);
    setSyncingSheets('push');
    const loadingMsg = 'กำลังส่งข้อมูลทั้ง 3 แอปขึ้น Google Sheets…';
    setSheetsStatus({ tone: 'info', text: loadingMsg });
    showToast('info', loadingMsg);
    try {
      const res = await pushAllAppsToGoogleSheets(activeConfig);
      setSheetsConfig({ ...activeConfig, lastSyncedAt: res.syncedAt });
      const okMsg = `ซิงก์ข้อมูลทั้ง 3 แอปขึ้น Google Sheets สำเร็จแล้ว (${formatThaiTime(res.syncedAt)})`;
      setSheetsStatus({ tone: 'success', text: okMsg });
      showToast('success', okMsg);
    } catch (err) {
      const errMsg = err instanceof Error ? err.message : 'ไม่สามารถซิงก์ขึ้น Google Sheets ได้';
      setSheetsStatus({ tone: 'error', text: errMsg });
      showToast('error', errMsg);
    } finally {
      setSyncingSheets(null);
    }
  };

  const handlePullAllFromSheets = async () => {
    const activeConfig = {
      ...sheetsConfig,
      webAppUrl: sheetsUrl.trim(),
      token: sheetsToken.trim(),
      autoSync: sheetsAutoSync,
    };
    saveSheetsConfig(activeConfig);
    setSyncingSheets('pull');
    const loadingMsg = 'กำลังดึงข้อมูลทั้ง 3 แอปจาก Google Sheets…';
    setSheetsStatus({ tone: 'info', text: loadingMsg });
    showToast('info', loadingMsg);
    try {
      const res = await pullAllAppsFromGoogleSheets(activeConfig);
      setSheetsConfig({ ...activeConfig, lastSyncedAt: res.syncedAt });
      refreshStats();
      const okMsg = `ดึงข้อมูลจาก Google Sheets สำเร็จ (ลงเวลา ${res.logs.length} · ปฏิทิน ${res.calendarEntries.length} · การเงิน ${res.financeTransactions.length} รายการ)`;
      setSheetsStatus({ tone: 'success', text: okMsg });
      showToast('success', okMsg);
    } catch (err) {
      const errMsg = err instanceof Error ? err.message : 'ไม่สามารถดึงข้อมูลจาก Google Sheets ได้';
      setSheetsStatus({ tone: 'error', text: errMsg });
      showToast('error', errMsg);
    } finally {
      setSyncingSheets(null);
    }
  };

  const handleConfirmReset = () => {
    if (!resetTarget) return;
    resetDatabaseModule(resetTarget);
    refreshStats();
    showToast(
      'success',
      resetTarget === 'all' ? 'ล้างข้อมูลทั้งระบบเรียบร้อยแล้ว' : 'ล้างข้อมูลส่วนที่เลือกเรียบร้อยแล้ว',
    );
    setResetTarget(null);
  };

  return (
    <div className="min-h-dvh bg-[#e0f0ff] text-[#001f4d] flex flex-col">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-lg focus:bg-[#001f4d] focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:text-white focus:ring-2 focus:ring-[#4da6ff]"
      >
        ข้ามไปยังเนื้อหาหลัก
      </a>

      {/* Top Bar */}
      <header className="sticky top-0 z-30 bg-[#001f4d] text-white border-b border-[#003d80]">
        <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-3">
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
                <Database className="h-4 w-4" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <div className="text-sm sm:text-base font-bold leading-tight truncate">
                  ตั้งค่าระบบ &amp; ฐานข้อมูล
                </div>
                <p className="text-[11px] text-[#80bfff] truncate">
                  ศูนย์จัดการข้อมูลกลางของ <span translate="no">WebByRin</span>
                </p>
              </div>
            </div>
          </div>

          <span className="hidden sm:inline-flex items-center rounded-full bg-[#002d66] border border-[#003d80] px-3 py-1 text-xs font-medium text-[#b3d7ff] tabular-nums">
            รวม {totalRecords} รายการ · {formatBytes(totalBytes)}
          </span>
        </div>
      </header>

      {/* Main Content */}
      <main id="main-content" className="flex-1 px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
        <div className="mx-auto max-w-5xl space-y-6">
          <div>
            <h1 className="heading-balance text-2xl sm:text-3xl font-bold tracking-tight text-[#001f4d]">
              ตั้งค่าระบบ &amp; ฐานข้อมูล
            </h1>
            <p className="mt-1.5 text-sm text-[#003d80]">
              ตรวจสอบพื้นที่จัดเก็บ สำรองและกู้คืนข้อมูลทั้ง 3 แอป ตั้งค่า Google Sheets หรือจัดการข้อมูลในเครื่อง
            </p>
          </div>

          {/* 1. Local Storage Overview */}
          <section
            aria-labelledby="db-overview-heading"
            className="rounded-2xl bg-white border border-[#b3d7ff] shadow-[0_8px_24px_-12px_rgba(0,31,77,0.14)] overflow-hidden"
          >
            <div className="px-5 py-4 border-b border-[#e0f0ff] flex items-center justify-between gap-2">
              <h2 id="db-overview-heading" className="text-base font-bold text-[#001f4d]">
                ฐานข้อมูลในเครื่อง (<code className="font-mono text-xs">localStorage</code>)
              </h2>
              <span className="font-mono text-xs font-semibold text-[#00509e] tabular-nums">
                ทั้งหมด {formatBytes(totalBytes)}
              </span>
            </div>

            <dl className="grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-[#e0f0ff]">
              {stats.map((item) => (
                <div key={item.id} className="px-5 py-4 min-w-0">
                  <dt className="text-xs font-medium text-[#00509e] truncate">{item.label}</dt>
                  <dd className="mt-1 text-xl font-bold text-[#001f4d] tabular-nums">
                    {item.count} รายการ
                  </dd>
                  <p className="mt-0.5 font-mono text-xs text-[#003d80] tabular-nums">
                    ขนาด {formatBytes(item.bytes)}
                  </p>
                </div>
              ))}
            </dl>
          </section>

          {/* 2. Backup & Restore + Google Sheets Sync */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Backup & Restore (6 cols) */}
            <section
              aria-labelledby="backup-heading"
              className="lg:col-span-6 rounded-2xl bg-white border border-[#b3d7ff] shadow-[0_8px_24px_-12px_rgba(0,31,77,0.12)] p-5 sm:p-6 space-y-4"
            >
              <div className="flex items-center gap-2">
                <Database className="h-5 w-5 text-[#0066cc]" aria-hidden="true" />
                <h2 id="backup-heading" className="text-base font-bold text-[#001f4d]">
                  สำรอง &amp; กู้คืนฐานข้อมูลทั้งระบบ
                </h2>
              </div>

              <p className="text-xs text-[#003d80] leading-relaxed">
                ส่งออกข้อมูลทุกแอปในไฟล์เดียวเพื่อเก็บสำรองหรือย้ายเครื่อง หรือส่งออกเป็นไฟล์ Excel แยก 3 ชีต (
                <code className="font-mono rounded bg-[#e0f0ff] px-1 py-0.5 text-[#001f4d]">WorkLogs</code>,{' '}
                <code className="font-mono rounded bg-[#e0f0ff] px-1 py-0.5 text-[#001f4d]">CalendarEntries</code>,{' '}
                <code className="font-mono rounded bg-[#e0f0ff] px-1 py-0.5 text-[#001f4d]">FinanceTransactions</code>)
              </p>

              <div className="space-y-2.5 pt-1">
                <button
                  type="button"
                  onClick={handleExportJson}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#0066cc] hover:bg-[#00509e] px-4 py-2.5 text-sm font-semibold text-white transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0066cc] focus-visible:ring-offset-2"
                >
                  <Download className="h-4 w-4" aria-hidden="true" />
                  <span>สำรองฐานข้อมูลทั้งหมด (.json)</span>
                </button>

                <button
                  type="button"
                  disabled={exportingExcel}
                  onClick={() => void handleExportExcel()}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#001f4d] hover:bg-[#003d80] disabled:opacity-60 px-4 py-2.5 text-sm font-semibold text-white transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0066cc] focus-visible:ring-offset-2"
                >
                  <FileSpreadsheet className="h-4 w-4" aria-hidden="true" />
                  <span>
                    {exportingExcel ? 'กำลังสร้างไฟล์ Excel…' : 'ส่งออก Excel รวมทุกแอป (.xlsx)'}
                  </span>
                </button>

                <div>
                  <input
                    ref={fileInputRef}
                    id="restore-json-input"
                    type="file"
                    accept="application/json,.json"
                    onChange={(e) => void handleImportJson(e)}
                    className="sr-only"
                  />
                  <button
                    type="button"
                    disabled={importingJson}
                    onClick={() => fileInputRef.current?.click()}
                    className="w-full inline-flex items-center justify-center gap-2 rounded-xl border border-[#80bfff] bg-[#eef6ff] hover:bg-[#e0f0ff] disabled:opacity-60 px-4 py-2.5 text-sm font-semibold text-[#001f4d] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0066cc]"
                  >
                    <Upload className="h-4 w-4" aria-hidden="true" />
                    <span>{importingJson ? 'กำลังกู้คืนข้อมูล…' : 'นำเข้า / กู้คืนจากไฟล์ .json'}</span>
                  </button>
                </div>
              </div>
            </section>

            {/* Google Sheets Cloud Sync (6 cols) */}
            <section
              aria-labelledby="cloud-sync-heading"
              className="lg:col-span-6 rounded-2xl bg-white border border-[#b3d7ff] shadow-[0_8px_24px_-12px_rgba(0,31,77,0.12)] p-5 sm:p-6 space-y-4"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Cloud className="h-5 w-5 text-[#0066cc]" aria-hidden="true" />
                  <h2 id="cloud-sync-heading" className="text-base font-bold text-[#001f4d]">
                    เชื่อมต่อ Google Sheets
                  </h2>
                </div>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                    sheetsConfig.webAppUrl
                      ? 'bg-[#e6f7f5] text-[#115e59]'
                      : 'bg-[#eef6ff] text-[#00509e]'
                  }`}
                >
                  {sheetsConfig.webAppUrl ? 'เชื่อมต่อแล้ว' : 'ยังไม่เชื่อมต่อ'}
                </span>
              </div>

              <form onSubmit={handleSaveSheets} className="space-y-3.5">
                <div>
                  <label
                    htmlFor="sys-sheets-url"
                    className="flex items-center gap-1.5 text-xs font-semibold text-[#003d80] mb-1.5"
                  >
                    <Link2 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Google Apps Script Web App URL</span>
                  </label>
                  <input
                    id="sys-sheets-url"
                    name="sheets-url"
                    type="url"
                    spellCheck={false}
                    autoComplete="off"
                    value={sheetsUrl}
                    onChange={(e) => setSheetsUrl(e.target.value)}
                    placeholder="https://script.google.com/macros/s/…/exec"
                    className="w-full rounded-xl border border-[#b3d7ff] bg-white px-3.5 py-2 text-xs font-mono text-[#001f4d] placeholder:text-[#00509e]/55 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0066cc]"
                  />
                </div>

                <div>
                  <label
                    htmlFor="sys-sheets-token"
                    className="flex items-center gap-1.5 text-xs font-semibold text-[#003d80] mb-1.5"
                  >
                    <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Secret Token (ถ้าตั้งไว้)</span>
                  </label>
                  <input
                    id="sys-sheets-token"
                    name="sheets-token"
                    type="password"
                    autoComplete="off"
                    value={sheetsToken}
                    onChange={(e) => setSheetsToken(e.target.value)}
                    placeholder="ระบุรหัสผ่านยืนยันตัวตน…"
                    className="w-full rounded-xl border border-[#b3d7ff] bg-white px-3.5 py-2 text-xs font-mono text-[#001f4d] placeholder:text-[#00509e]/55 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0066cc]"
                  />
                </div>

                <label className="flex items-center gap-2.5 text-xs font-medium text-[#001f4d] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={sheetsAutoSync}
                    onChange={(e) => setSheetsAutoSync(e.target.checked)}
                    className="h-4 w-4 rounded border-[#80bfff] accent-[#0066cc]"
                  />
                  <span>ซิงก์อัตโนมัติเมื่อมีการเปลี่ยนแปลงข้อมูล</span>
                </label>

                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <button
                    type="submit"
                    className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-[#0066cc] hover:bg-[#00509e] px-4 py-2 text-xs font-semibold text-white transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0066cc]"
                  >
                    <Save className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>บันทึกการเชื่อมต่อ</span>
                  </button>

                  {sheetsUrl.trim() ? (
                    <>
                      <button
                        type="button"
                        disabled={syncingSheets !== null}
                        onClick={() => void handlePushAllToSheets()}
                        className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-[#001f4d] hover:bg-[#003d80] disabled:opacity-60 px-3.5 py-2 text-xs font-semibold text-white transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0066cc]"
                      >
                        <CloudUpload className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>
                          {syncingSheets === 'push' ? 'กำลังส่งข้อมูล…' : 'ซิงก์ขึ้น Sheets ทั้งหมด'}
                        </span>
                      </button>

                      <button
                        type="button"
                        disabled={syncingSheets !== null}
                        onClick={() => void handlePullAllFromSheets()}
                        className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-[#80bfff] bg-[#eef6ff] hover:bg-[#e0f0ff] disabled:opacity-60 px-3.5 py-2 text-xs font-semibold text-[#001f4d] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0066cc]"
                      >
                        <CloudDownload className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>
                          {syncingSheets === 'pull' ? 'กำลังดึงข้อมูล…' : 'ดึงจาก Sheets ทั้งหมด'}
                        </span>
                      </button>
                    </>
                  ) : null}
                </div>

          {/* Inline Sync Status inside Google Sheets Card */}
                {sheetsStatus ? (
                  <div
                    role="status"
                    aria-live="polite"
                    className={`flex items-start gap-2 rounded-xl border px-3.5 py-2.5 text-xs font-medium ${
                      sheetsStatus.tone === 'error'
                        ? 'bg-[#feeceb] border-[#f5b5b2] text-[#991b1b]'
                        : sheetsStatus.tone === 'info'
                          ? 'bg-[#e0f0ff] border-[#80bfff] text-[#003d80]'
                          : 'bg-[#e6f7f5] border-[#99dcd4] text-[#115e59]'
                    }`}
                  >
                    {sheetsStatus.tone === 'info' ? (
                      <Loader2 className="h-4 w-4 shrink-0 animate-spin mt-0.5" aria-hidden="true" />
                    ) : sheetsStatus.tone === 'error' ? (
                      <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
                    ) : (
                      <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
                    )}
                    <span className="min-w-0 flex-1 leading-relaxed">{sheetsStatus.text}</span>
                  </div>
                ) : null}

                <p className="text-[11px] text-[#00509e] leading-relaxed">
                  {sheetsConfig.lastSyncedAt
                    ? `ซิงก์ล่าสุดเมื่อ ${formatThaiTime(sheetsConfig.lastSyncedAt)} · `
                    : ''}
                  รองรับครบทั้ง 3 แอป (วางโค้ดล่าสุดจาก{' '}
                  <code className="font-mono rounded bg-[#e0f0ff] px-1 py-0.5 text-[#001f4d]">
                    google-apps-script/Code.gs
                  </code>{' '}
                  ลงใน Apps Script แล้ว Deploy เวอร์ชันใหม่)
                </p>
              </form>
            </section>
          </div>

          {/* 3. Danger Zone: Selective & Full Reset */}
          <section
            aria-labelledby="danger-zone-heading"
            className="rounded-2xl bg-white border border-[#f5b5b2] p-5 sm:p-6 space-y-4"
          >
            <div className="flex items-center gap-2">
              <ShieldAlert className="h-5 w-5 text-[#991b1b]" aria-hidden="true" />
              <h2 id="danger-zone-heading" className="text-base font-bold text-[#991b1b]">
                จัดการและล้างข้อมูลในเครื่อง
              </h2>
            </div>

            <p className="text-xs text-[#003d80]">
              เลือกเคลียร์ข้อมูลเฉพาะแอปที่ต้องการ หรือล้างฐานข้อมูลทั้งหมดเพื่อเริ่มต้นใหม่ (แนะนำให้สำรองไฟล์{' '}
              <code className="font-mono rounded bg-[#e0f0ff] px-1 py-0.5 text-[#001f4d]">.json</code>{' '}
              ก่อนทุกครั้ง)
            </p>

            <div className="flex flex-wrap gap-2.5">
              <button
                type="button"
                onClick={() => setResetTarget('timePayroll')}
                className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-[#f5b5b2] bg-[#fff8f8] hover:bg-[#feeceb] px-3.5 py-2 text-xs font-semibold text-[#991b1b] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#991b1b]"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>ล้างข้อมูลลงเวลาทำงาน</span>
              </button>

              <button
                type="button"
                onClick={() => setResetTarget('calendar')}
                className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-[#f5b5b2] bg-[#fff8f8] hover:bg-[#feeceb] px-3.5 py-2 text-xs font-semibold text-[#991b1b] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#991b1b]"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>ล้างข้อมูลปฏิทิน</span>
              </button>

              <button
                type="button"
                onClick={() => setResetTarget('finance')}
                className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-[#f5b5b2] bg-[#fff8f8] hover:bg-[#feeceb] px-3.5 py-2 text-xs font-semibold text-[#991b1b] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#991b1b]"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>ล้างข้อมูลรายรับ-รายจ่าย</span>
              </button>

              <button
                type="button"
                onClick={() => setResetTarget('all')}
                className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-[#991b1b] hover:bg-[#7f1d1d] px-4 py-2 text-xs font-semibold text-white transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#991b1b] focus-visible:ring-offset-2"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>ล้างข้อมูลทั้งระบบ</span>
              </button>
            </div>
          </section>
        </div>
      </main>

      {/* Floating Toast Notification (always visible regardless of scroll position) */}
      <div
        aria-live="polite"
        aria-atomic="true"
        className="pointer-events-none fixed top-20 right-4 sm:right-6 z-50 flex flex-col gap-2 max-w-sm"
      >
        {statusMessage ? (
          <div
            key={statusMessage.id}
            role="status"
            className={`pointer-events-auto flex items-start gap-2.5 rounded-xl px-4 py-3 text-sm font-medium shadow-lg border ${
              statusMessage.tone === 'error'
                ? 'bg-[#991b1b] text-white border-[#f5b5b2]'
                : statusMessage.tone === 'info'
                  ? 'bg-[#003d80] text-white border-[#80bfff]'
                  : 'bg-[#001f4d] text-white border-[#4da6ff]'
            }`}
          >
            {statusMessage.tone === 'info' ? (
              <Loader2 className="h-4 w-4 shrink-0 animate-spin mt-0.5" aria-hidden="true" />
            ) : statusMessage.tone === 'error' ? (
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
            ) : (
              <CheckCircle2 className="h-4 w-4 shrink-0 text-[#4da6ff] mt-0.5" aria-hidden="true" />
            )}
            <span className="min-w-0 flex-1 leading-snug">{statusMessage.text}</span>
            <button
              type="button"
              onClick={() => setStatusMessage(null)}
              aria-label="ปิดการแจ้งเตือน"
              className="rounded-lg p-1 text-white/80 hover:bg-white/15 hover:text-white transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        ) : null}
      </div>

      {resetTarget ? (
        <ConfirmDialog
          title={RESET_COPY[resetTarget].title}
          description={RESET_COPY[resetTarget].message}
          confirmLabel={RESET_COPY[resetTarget].confirmLabel}
          onConfirm={handleConfirmReset}
          onCancel={() => setResetTarget(null)}
        />
      ) : null}
    </div>
  );
}

export default SystemSettingsApp;
