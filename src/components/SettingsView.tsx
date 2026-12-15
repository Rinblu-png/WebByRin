import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  Banknote,
  CalendarClock,
  Cloud,
  CloudDownload,
  CloudUpload,
  Database,
  Download,
  FileSpreadsheet,
  KeyRound,
  Landmark,
  Link2,
  RotateCcw,
  Save,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Upload,
} from 'lucide-react';
import { usePayroll } from '../context/PayrollContext';
import { ConfirmDialog } from './ConfirmDialog';
import type { DeductionMode, PayrollSettings } from '../types/payroll';
import { formatThaiTime, getCycleForDate } from '../lib/payroll';

export function SettingsView() {
  const { state, actions, meta } = usePayroll();
  const [draft, setDraft] = useState<PayrollSettings>(() => structuredClone(state.settings));
  const [sheetsUrl, setSheetsUrl] = useState(() => state.sheetsConfig.webAppUrl);
  const [sheetsToken, setSheetsToken] = useState(() => state.sheetsConfig.token);
  const [sheetsAutoSync, setSheetsAutoSync] = useState(() => state.sheetsConfig.autoSync);
  const [confirmReset, setConfirmReset] = useState(false);
  const [importing, setImporting] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setDraft(structuredClone(state.settings));
  }, [state.settings]);

  useEffect(() => {
    setSheetsUrl(state.sheetsConfig.webAppUrl);
    setSheetsToken(state.sheetsConfig.token);
    setSheetsAutoSync(state.sheetsConfig.autoSync);
  }, [state.sheetsConfig.webAppUrl, state.sheetsConfig.token, state.sheetsConfig.autoSync]);

  const previewCycle = getCycleForDate(meta.todayDateKey, draft.cycleStartDay);

  const isDirty = JSON.stringify(draft) !== JSON.stringify(state.settings);

  useEffect(() => {
    if (!isDirty) return;
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [isDirty]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    actions.updateSettings({
      hourlyRate: Math.max(0, Number(draft.hourlyRate) || 0),
      cycleStartDay: Math.min(31, Math.max(1, Math.floor(Number(draft.cycleStartDay) || 1))),
      socialSecurity: {
        enabled: draft.socialSecurity.enabled,
        mode: draft.socialSecurity.mode,
        value: Math.max(0, Number(draft.socialSecurity.value) || 0),
        cap:
          draft.socialSecurity.mode === 'percent' && draft.socialSecurity.cap
            ? Math.max(0, Number(draft.socialSecurity.cap) || 0)
            : undefined,
      },
      tax: {
        enabled: draft.tax.enabled,
        mode: draft.tax.mode,
        value: Math.max(0, Number(draft.tax.value) || 0),
      },
    });
  };

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImporting(true);
    try {
      await actions.importExcel(file);
    } finally {
      setImporting(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#001f4d] heading-balance">
          ตั้งค่า &amp; ฐานข้อมูล
        </h1>
        <p className="mt-1 text-sm text-[#00509e]">
          กำหนดรอบตัดเงินเดือน ค่าจ้างรายชั่วโมง ภาษี ประกันสังคม และเชื่อมต่อ Google Sheets หรือสำรองไฟล์ Excel .xlsx
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Payroll Settings Form */}
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-7 rounded-2xl bg-white border border-[#b3d7ff] p-6 shadow-xs space-y-6"
        >
          <div className="flex items-center justify-between gap-2 pb-4 border-b border-[#e0f0ff]">
            <h2 className="inline-flex items-center gap-2 text-lg font-bold text-[#001f4d]">
              <SlidersHorizontal className="h-5 w-5 text-[#0066cc]" aria-hidden="true" />
              <span>ตั้งค่าการคิดเงินเดือน</span>
            </h2>
            {isDirty ? (
              <span className="rounded-full bg-[#e0f0ff] border border-[#4da6ff] px-2.5 py-0.5 text-xs font-medium text-[#003d80]">
                มีการแก้ไขที่ยังไม่บันทึก
              </span>
            ) : null}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="setting-rate"
                className="inline-flex items-center gap-1.5 text-sm font-medium text-[#002d66] mb-1"
              >
                <Banknote className="h-4 w-4 text-[#0066cc]" aria-hidden="true" />
                <span>ค่าจ้างต่อชั่วโมง (บาท)</span>
              </label>
              <input
                id="setting-rate"
                name="hourlyRate"
                type="number"
                inputMode="decimal"
                min={0}
                step="0.5"
                value={draft.hourlyRate}
                onChange={(e) =>
                  setDraft((prev) => ({ ...prev, hourlyRate: Number(e.target.value) }))
                }
                className="w-full rounded-xl border border-[#80bfff] bg-white px-3.5 py-2.5 text-sm text-[#001f4d] tabular-nums focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0066cc]"
              />
            </div>

            <div>
              <label
                htmlFor="setting-cycle-day"
                className="inline-flex items-center gap-1.5 text-sm font-medium text-[#002d66] mb-1"
              >
                <CalendarClock className="h-4 w-4 text-[#0066cc]" aria-hidden="true" />
                <span>วันเริ่มรอบตัดเงินเดือน (1–31)</span>
              </label>
              <input
                id="setting-cycle-day"
                name="cycleStartDay"
                type="number"
                inputMode="numeric"
                min={1}
                max={31}
                step={1}
                value={draft.cycleStartDay}
                onChange={(e) =>
                  setDraft((prev) => ({
                    ...prev,
                    cycleStartDay: Math.min(31, Math.max(1, Number(e.target.value) || 1)),
                  }))
                }
                className="w-full rounded-xl border border-[#80bfff] bg-white px-3.5 py-2.5 text-sm text-[#001f4d] tabular-nums focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0066cc]"
              />
            </div>
          </div>

          <div className="rounded-xl bg-[#e0f0ff]/70 border border-[#b3d7ff] px-4 py-3 text-sm text-[#002d66]">
            ตัวอย่างรอบตัดเงินเดือนปัจจุบัน:{' '}
            <strong className="text-[#001f4d]">{previewCycle.label}</strong>
          </div>

          {/* Social Security */}
          <fieldset className="space-y-3 pt-4 border-t border-[#e0f0ff]">
            <legend className="inline-flex items-center gap-1.5 text-sm font-bold text-[#001f4d]">
              <ShieldCheck className="h-4 w-4 text-[#0066cc]" aria-hidden="true" />
              <span>ประกันสังคม</span>
            </legend>

            <label className="inline-flex items-center gap-2.5 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={draft.socialSecurity.enabled}
                onChange={(e) =>
                  setDraft((prev) => ({
                    ...prev,
                    socialSecurity: { ...prev.socialSecurity, enabled: e.target.checked },
                  }))
                }
                className="h-4 w-4 rounded border-[#4da6ff] accent-[#0066cc] focus-visible:ring-2 focus-visible:ring-[#0066cc]"
              />
              <span className="text-sm font-medium text-[#002d66]">เปิดใช้การหักประกันสังคม</span>
            </label>

            {draft.socialSecurity.enabled ? (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
                <div>
                  <label htmlFor="sso-mode" className="block text-xs font-medium text-[#00509e] mb-1">
                    รูปแบบการหัก
                  </label>
                  <select
                    id="sso-mode"
                    value={draft.socialSecurity.mode}
                    onChange={(e) =>
                      setDraft((prev) => ({
                        ...prev,
                        socialSecurity: {
                          ...prev.socialSecurity,
                          mode: e.target.value as DeductionMode,
                        },
                      }))
                    }
                    className="w-full rounded-xl border border-[#80bfff] bg-white px-3 py-2 text-sm text-[#001f4d] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0066cc]"
                  >
                    <option value="percent">เปอร์เซ็นต์ (%)</option>
                    <option value="fixed">ยอดคงที่ (บาท)</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="sso-value" className="block text-xs font-medium text-[#00509e] mb-1">
                    {draft.socialSecurity.mode === 'percent' ? 'อัตรา (%)' : 'จำนวนเงิน (บาท)'}
                  </label>
                  <input
                    id="sso-value"
                    name="ssoValue"
                    type="number"
                    inputMode="decimal"
                    min={0}
                    step="0.1"
                    value={draft.socialSecurity.value}
                    onChange={(e) =>
                      setDraft((prev) => ({
                        ...prev,
                        socialSecurity: { ...prev.socialSecurity, value: Number(e.target.value) },
                      }))
                    }
                    className="w-full rounded-xl border border-[#80bfff] bg-white px-3 py-2 text-sm text-[#001f4d] tabular-nums focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0066cc]"
                  />
                </div>

                {draft.socialSecurity.mode === 'percent' ? (
                  <div>
                    <label htmlFor="sso-cap" className="block text-xs font-medium text-[#00509e] mb-1">
                      เพดานสูงสุด (บาท)
                    </label>
                    <input
                      id="sso-cap"
                      name="ssoCap"
                      type="number"
                      inputMode="decimal"
                      min={0}
                      step="1"
                      value={draft.socialSecurity.cap ?? ''}
                      placeholder="เช่น 750…"
                      onChange={(e) =>
                        setDraft((prev) => ({
                          ...prev,
                          socialSecurity: {
                            ...prev.socialSecurity,
                            cap: e.target.value === '' ? undefined : Number(e.target.value),
                          },
                        }))
                      }
                      className="w-full rounded-xl border border-[#80bfff] bg-white px-3 py-2 text-sm text-[#001f4d] tabular-nums focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0066cc]"
                    />
                  </div>
                ) : null}
              </div>
            ) : null}
          </fieldset>

          {/* Tax */}
          <fieldset className="space-y-3 pt-4 border-t border-[#e0f0ff]">
            <legend className="inline-flex items-center gap-1.5 text-sm font-bold text-[#001f4d]">
              <Landmark className="h-4 w-4 text-[#0066cc]" aria-hidden="true" />
              <span>ภาษี</span>
            </legend>

            <label className="inline-flex items-center gap-2.5 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={draft.tax.enabled}
                onChange={(e) =>
                  setDraft((prev) => ({
                    ...prev,
                    tax: { ...prev.tax, enabled: e.target.checked },
                  }))
                }
                className="h-4 w-4 rounded border-[#4da6ff] accent-[#0066cc] focus-visible:ring-2 focus-visible:ring-[#0066cc]"
              />
              <span className="text-sm font-medium text-[#002d66]">เปิดใช้การหักภาษี</span>
            </label>

            {draft.tax.enabled ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                <div>
                  <label htmlFor="tax-mode" className="block text-xs font-medium text-[#00509e] mb-1">
                    รูปแบบการหัก
                  </label>
                  <select
                    id="tax-mode"
                    value={draft.tax.mode}
                    onChange={(e) =>
                      setDraft((prev) => ({
                        ...prev,
                        tax: { ...prev.tax, mode: e.target.value as DeductionMode },
                      }))
                    }
                    className="w-full rounded-xl border border-[#80bfff] bg-white px-3 py-2 text-sm text-[#001f4d] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0066cc]"
                  >
                    <option value="percent">เปอร์เซ็นต์ (%)</option>
                    <option value="fixed">ยอดคงที่ (บาท)</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="tax-value" className="block text-xs font-medium text-[#00509e] mb-1">
                    {draft.tax.mode === 'percent' ? 'อัตราภาษี (%)' : 'จำนวนเงินภาษี (บาท)'}
                  </label>
                  <input
                    id="tax-value"
                    name="taxValue"
                    type="number"
                    inputMode="decimal"
                    min={0}
                    step="0.1"
                    value={draft.tax.value}
                    onChange={(e) =>
                      setDraft((prev) => ({
                        ...prev,
                        tax: { ...prev.tax, value: Number(e.target.value) },
                      }))
                    }
                    className="w-full rounded-xl border border-[#80bfff] bg-white px-3 py-2 text-sm text-[#001f4d] tabular-nums focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0066cc]"
                  />
                </div>
              </div>
            ) : null}
          </fieldset>

          <div className="pt-4 border-t border-[#e0f0ff] flex justify-end">
            <button
              type="submit"
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[#0066cc] hover:bg-[#00509e] px-6 py-2.5 text-sm font-semibold text-white shadow-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4da6ff] cursor-pointer"
            >
              <Save className="h-4 w-4" aria-hidden="true" />
              <span>บันทึกการตั้งค่า</span>
            </button>
          </div>
        </form>

        {/* Google Sheets & Excel Database Panels */}
        <div className="lg:col-span-5 space-y-5">
          <section
            aria-label="เชื่อมต่อฐานข้อมูล Google Sheets"
            className="rounded-2xl bg-white border-2 border-[#0066cc] p-6 shadow-xs space-y-4"
          >
            <div className="flex items-center gap-2.5">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#001f4d] text-white">
                <Cloud className="h-5 w-5" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <h2 className="text-base font-bold text-[#001f4d]">ฐานข้อมูล Google Sheets</h2>
                <p className="text-xs text-[#00509e]">
                  ซิงก์อัตโนมัติระหว่างมือถือและคอมผ่าน Apps Script
                </p>
              </div>
            </div>

            {state.syncError ? (
              <div
                role="alert"
                className="rounded-xl bg-[#e0f0ff] border border-[#0066cc] px-3.5 py-2.5 text-xs font-medium text-[#001f4d]"
              >
                {state.syncError}
              </div>
            ) : null}

            <div className="space-y-3">
              <div>
                <label
                  htmlFor="sheets-webapp-url"
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-[#002d66] mb-1"
                >
                  <Link2 className="h-3.5 w-3.5 text-[#0066cc]" aria-hidden="true" />
                  <span>Apps Script Web App URL</span>
                </label>
                <input
                  id="sheets-webapp-url"
                  name="sheetsUrl"
                  type="url"
                  spellCheck={false}
                  autoComplete="off"
                  value={sheetsUrl}
                  onChange={(e) => setSheetsUrl(e.target.value)}
                  placeholder="https://script.google.com/macros/s/…/exec"
                  className="w-full rounded-xl border border-[#80bfff] bg-white px-3 py-2 text-xs text-[#001f4d] placeholder-[#00509e]/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0066cc]"
                />
              </div>

              <div>
                <label
                  htmlFor="sheets-token"
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-[#002d66] mb-1"
                >
                  <KeyRound className="h-3.5 w-3.5 text-[#0066cc]" aria-hidden="true" />
                  <span>Secret Token (ถ้าตั้งไว้ใน Apps Script)</span>
                </label>
                <input
                  id="sheets-token"
                  name="sheetsToken"
                  type="password"
                  spellCheck={false}
                  autoComplete="off"
                  value={sheetsToken}
                  onChange={(e) => setSheetsToken(e.target.value)}
                  placeholder="เว้นว่างได้หากไม่ได้ตั้งรหัส…"
                  className="w-full rounded-xl border border-[#80bfff] bg-white px-3 py-2 text-xs text-[#001f4d] placeholder-[#00509e]/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0066cc]"
                />
              </div>

              <label className="inline-flex items-center gap-2 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={sheetsAutoSync}
                  onChange={(e) => setSheetsAutoSync(e.target.checked)}
                  className="h-4 w-4 rounded border-[#4da6ff] accent-[#0066cc] focus-visible:ring-2 focus-visible:ring-[#0066cc]"
                />
                <span className="text-xs font-medium text-[#002d66]">
                  ซิงก์ขึ้น Google Sheets อัตโนมัติทุกครั้งที่กดลงเวลาหรือแก้ไข
                </span>
              </label>
            </div>

            <div className="space-y-2 pt-1">
              <button
                type="button"
                onClick={() =>
                  actions.updateSheetsConfig({
                    webAppUrl: sheetsUrl,
                    token: sheetsToken,
                    autoSync: sheetsAutoSync,
                  })
                }
                className="w-full min-h-[42px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#0066cc] hover:bg-[#00509e] px-4 py-2 text-sm font-semibold text-white transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4da6ff] cursor-pointer"
              >
                <Save className="h-4 w-4" aria-hidden="true" />
                <span>บันทึกการเชื่อมต่อ Google Sheets</span>
              </button>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  disabled={state.syncStatus === 'syncing' || !sheetsUrl.trim()}
                  onClick={() =>
                    void actions.syncPushToSheets({
                      webAppUrl: sheetsUrl,
                      token: sheetsToken,
                      autoSync: sheetsAutoSync,
                      lastSyncedAt: state.sheetsConfig.lastSyncedAt,
                    })
                  }
                  className="min-h-[40px] inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#001f4d] hover:bg-[#003d80] disabled:opacity-50 px-3 py-2 text-xs font-semibold text-white transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4da6ff] cursor-pointer"
                >
                  <CloudUpload className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>ส่งขึ้น Sheets</span>
                </button>
                <button
                  type="button"
                  disabled={state.syncStatus === 'syncing' || !sheetsUrl.trim()}
                  onClick={() =>
                    void actions.syncPullFromSheets({
                      webAppUrl: sheetsUrl,
                      token: sheetsToken,
                      autoSync: sheetsAutoSync,
                      lastSyncedAt: state.sheetsConfig.lastSyncedAt,
                    })
                  }
                  className="min-h-[40px] inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#e0f0ff] hover:bg-[#b3d7ff] border border-[#80bfff] disabled:opacity-50 px-3 py-2 text-xs font-semibold text-[#001f4d] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0066cc] cursor-pointer"
                >
                  <CloudDownload className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>ดึงจาก Sheets</span>
                </button>
              </div>
            </div>

            <p className="text-[11px] text-[#00509e] tabular-nums">
              สถานะ:{' '}
              {state.syncStatus === 'syncing'
                ? 'กำลังซิงก์ข้อมูล…'
                : state.sheetsConfig.lastSyncedAt
                  ? `ซิงก์ล่าสุดเวลา ${formatThaiTime(state.sheetsConfig.lastSyncedAt)}`
                  : 'ยังไม่ได้ซิงก์'}
            </p>
          </section>

          <section
            aria-label="จัดการฐานข้อมูล Excel"
            className="rounded-2xl bg-white border border-[#b3d7ff] p-6 shadow-xs space-y-4"
          >
            <div className="flex items-center gap-2.5">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#e0f0ff] text-[#0066cc]">
                <FileSpreadsheet className="h-5 w-5" aria-hidden="true" />
              </div>
              <div>
                <h2 className="text-base font-bold text-[#001f4d]">ฐานข้อมูล Excel (.xlsx)</h2>
                <p className="text-xs text-[#00509e]">
                  แยก 3 ชีตอัตโนมัติ: Settings, WorkLogs, PayrollSummary
                </p>
              </div>
            </div>

            <div className="rounded-xl bg-[#e0f0ff]/60 px-4 py-3 text-xs text-[#002d66] space-y-1 tabular-nums">
              <div className="flex justify-between">
                <span>จำนวนบันทึกเวลาในเครื่อง</span>
                <strong className="text-[#001f4d]">{state.logs.length} รายการ</strong>
              </div>
              <div className="flex justify-between">
                <span>ส่งออกไฟล์ล่าสุด</span>
                <strong className="text-[#001f4d]">
                  {state.lastExportedAt ? formatThaiTime(state.lastExportedAt) : 'ยังไม่เคยส่งออก'}
                </strong>
              </div>
            </div>

            <div className="space-y-2.5">
              <button
                type="button"
                onClick={actions.exportExcel}
                className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#001f4d] hover:bg-[#003d80] px-4 py-2.5 text-sm font-semibold text-white transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4da6ff] cursor-pointer"
              >
                <Download className="h-4 w-4" aria-hidden="true" />
                <span>ดาวน์โหลดฐานข้อมูล Excel (.xlsx)</span>
              </button>

              <input
                ref={fileInputRef}
                id="excel-import-input"
                type="file"
                accept=".xlsx,.xls"
                aria-label="เลือกไฟล์ Excel เพื่อนำเข้า"
                onChange={handleFileChange}
                className="sr-only"
              />
              <button
                type="button"
                disabled={importing}
                onClick={() => fileInputRef.current?.click()}
                className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#e0f0ff] hover:bg-[#b3d7ff] border border-[#80bfff] px-4 py-2.5 text-sm font-semibold text-[#001f4d] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0066cc] disabled:opacity-60 cursor-pointer"
              >
                <Upload className="h-4 w-4" aria-hidden="true" />
                <span>{importing ? 'กำลังนำเข้าไฟล์…' : 'นำเข้าไฟล์ Excel (.xlsx)'}</span>
              </button>
            </div>
          </section>

          <section
            aria-label="เครื่องมือข้อมูลทดสอบและรีเซ็ต"
            className="rounded-2xl bg-white border border-[#b3d7ff] p-6 shadow-xs space-y-3"
          >
            <div className="flex items-center gap-2 text-sm font-bold text-[#001f4d]">
              <Database className="h-4 w-4 text-[#0066cc]" aria-hidden="true" />
              <span>ข้อมูลตัวอย่าง &amp; ล้างข้อมูล</span>
            </div>
            <p className="text-xs text-[#00509e]">
              โหลดบันทึกตัวอย่าง 8 วันเพื่อลองดูกราฟและสลิปเงินเดือน หรือล้างข้อมูลทั้งหมดเพื่อเริ่มต้นใหม่
            </p>
            <div className="flex flex-wrap gap-2.5 pt-1">
              <button
                type="button"
                onClick={actions.loadSampleData}
                className="flex-1 min-h-[40px] inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#e0f0ff] hover:bg-[#b3d7ff] px-3.5 py-2 text-xs font-semibold text-[#002d66] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0066cc] cursor-pointer"
              >
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                <span>โหลดข้อมูลตัวอย่าง</span>
              </button>
              <button
                type="button"
                onClick={() => setConfirmReset(true)}
                className="flex-1 min-h-[40px] inline-flex items-center justify-center gap-1.5 rounded-xl bg-white hover:bg-[#001f4d] hover:text-white border border-[#003d80] px-3.5 py-2 text-xs font-semibold text-[#001f4d] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0066cc] cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>ล้างข้อมูลทั้งหมด</span>
              </button>
            </div>
          </section>
        </div>
      </div>

      {confirmReset ? (
        <ConfirmDialog
          title="ยืนยันการล้างข้อมูลทั้งหมด"
          description="บันทึกเวลาทำงานทั้งหมดและการตั้งค่าในเบราว์เซอร์จะถูกลบ แนะนำให้ดาวน์โหลดไฟล์ Excel สำรองไว้ก่อนดำเนินการ"
          confirmLabel="ยืนยันล้างข้อมูล"
          onCancel={() => setConfirmReset(false)}
          onConfirm={() => {
            actions.resetAllData();
            setConfirmReset(false);
          }}
        />
      ) : null}
    </div>
  );
}
