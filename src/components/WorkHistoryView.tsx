import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  Banknote,
  CalendarPlus,
  CalendarX2,
  Clock,
  Filter,
  ListChecks,
  Pencil,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { usePayroll } from '../context/PayrollContext';
import { ConfirmDialog } from './ConfirmDialog';
import type { CompletedBreakInterval, WorkLog } from '../types/payroll';
import {
  formatCurrency,
  formatHoursMinutes,
  formatThaiDate,
  formatThaiTime,
  toLocalDateKey,
} from '../lib/payroll';

function toTimeInputValue(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '09:00';
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

function buildIsoFromDateAndTime(dateKey: string, timeHHMM: string, nextDay = false): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  const [hh, mm] = timeHHMM.split(':').map(Number);
  const dt = new Date(y, m - 1, d + (nextDay ? 1 : 0), hh, mm, 0, 0);
  return dt.toISOString();
}

interface ShiftModalProps {
  initialLog: WorkLog | null;
  defaultHourlyRate: number;
  onClose: () => void;
  onSave: (
    data: Omit<WorkLog, 'id' | 'date' | 'totalBreakMinutes' | 'netWorkMinutes' | 'dailyPay'>,
    existingId?: string,
  ) => void;
}

function ShiftEditorModal({ initialLog, defaultHourlyRate, onClose, onSave }: ShiftModalProps) {
  const [dateKey, setDateKey] = useState(() => initialLog?.date ?? toLocalDateKey(new Date()));
  const [startTime, setStartTime] = useState(() =>
    initialLog ? toTimeInputValue(initialLog.clockIn) : '09:00',
  );
  const [endTime, setEndTime] = useState(() =>
    initialLog ? toTimeInputValue(initialLog.clockOut) : '18:00',
  );
  const [breakMinutes, setBreakMinutes] = useState(() =>
    initialLog ? String(Math.round(initialLog.totalBreakMinutes)) : '60',
  );
  const [hourlyRate, setHourlyRate] = useState(() =>
    String(initialLog?.hourlyRate ?? defaultHourlyRate),
  );
  const [note, setNote] = useState(() => initialLog?.note ?? '');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    const rateNum = Number(hourlyRate);
    const breakNum = Number(breakMinutes);

    if (!dateKey || !startTime || !endTime) {
      setError('กรุณากรอกวันที่ เวลาเข้างาน และเวลาออกงานให้ครบ');
      return;
    }
    if (!Number.isFinite(rateNum) || rateNum < 0) {
      setError('กรุณากรอกค่าจ้างต่อชั่วโมงเป็นตัวเลขที่ถูกต้อง');
      return;
    }
    if (!Number.isFinite(breakNum) || breakNum < 0) {
      setError('เวลาพักเบรคต้องไม่ติดลบ');
      return;
    }

    const clockInIso = buildIsoFromDateAndTime(dateKey, startTime, false);
    const sameDayOut = buildIsoFromDateAndTime(dateKey, endTime, false);
    const isOvernight = new Date(sameDayOut).getTime() <= new Date(clockInIso).getTime();
    const clockOutIso = isOvernight
      ? buildIsoFromDateAndTime(dateKey, endTime, true)
      : sameDayOut;

    const totalSpanMinutes =
      (new Date(clockOutIso).getTime() - new Date(clockInIso).getTime()) / 60000;
    if (breakNum >= totalSpanMinutes) {
      setError('เวลาพักเบรคต้องน้อยกว่าระยะเวลาทำงานทั้งหมด');
      return;
    }

    const breaks: CompletedBreakInterval[] = [];
    if (breakNum > 0) {
      const midStart = new Date(
        new Date(clockInIso).getTime() + Math.floor((totalSpanMinutes - breakNum) / 2) * 60000,
      );
      const midEnd = new Date(midStart.getTime() + breakNum * 60000);
      breaks.push({ start: midStart.toISOString(), end: midEnd.toISOString() });
    }

    onSave(
      {
        clockIn: clockInIso,
        clockOut: clockOutIso,
        breaks,
        hourlyRate: rateNum,
        note,
      },
      initialLog?.id,
    );
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="shift-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#001f4d]/60 p-4 overscroll-contain"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-md rounded-2xl bg-white border border-[#80bfff] shadow-xl p-6 max-h-[90dvh] overflow-y-auto overscroll-contain">
        <div className="flex items-center justify-between gap-2 pb-4 border-b border-[#e0f0ff]">
          <h2 id="shift-modal-title" className="text-lg font-bold text-[#001f4d]">
            {initialLog ? 'แก้ไขบันทึกเวลาทำงาน' : 'เพิ่มบันทึกเวลาย้อนหลัง'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="ปิดหน้าต่าง"
            className="rounded-lg p-1.5 text-[#00509e] hover:bg-[#e0f0ff] hover:text-[#001f4d] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0066cc] cursor-pointer"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          {error ? (
            <div
              role="alert"
              className="rounded-xl bg-[#e0f0ff] border border-[#0066cc] px-3.5 py-2.5 text-sm font-medium text-[#001f4d]"
            >
              {error}
            </div>
          ) : null}

          <div>
            <label htmlFor="modal-date" className="block text-sm font-medium text-[#002d66] mb-1">
              วันที่เข้างาน
            </label>
            <input
              id="modal-date"
              name="date"
              type="date"
              required
              value={dateKey}
              onChange={(e) => setDateKey(e.target.value)}
              className="w-full rounded-xl border border-[#80bfff] bg-white px-3.5 py-2.5 text-sm text-[#001f4d] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0066cc]"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="modal-start" className="block text-sm font-medium text-[#002d66] mb-1">
                เวลาเข้างาน
              </label>
              <input
                id="modal-start"
                name="startTime"
                type="time"
                required
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                className="w-full rounded-xl border border-[#80bfff] bg-white px-3.5 py-2.5 text-sm text-[#001f4d] tabular-nums focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0066cc]"
              />
            </div>
            <div>
              <label htmlFor="modal-end" className="block text-sm font-medium text-[#002d66] mb-1">
                เวลาออกงาน
              </label>
              <input
                id="modal-end"
                name="endTime"
                type="time"
                required
                value={endTime}
                onChange={(e) => setEndTime(e.target.value)}
                className="w-full rounded-xl border border-[#80bfff] bg-white px-3.5 py-2.5 text-sm text-[#001f4d] tabular-nums focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0066cc]"
              />
            </div>
          </div>
          <p className="text-xs text-[#00509e]">
            หากเวลาออกงานน้อยกว่าเวลาเข้างาน ระบบจะคำนวณเป็นกะข้ามเที่ยงคืนให้อัตโนมัติ
          </p>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="modal-break" className="block text-sm font-medium text-[#002d66] mb-1">
                พักเบรครวม (นาที)
              </label>
              <input
                id="modal-break"
                name="breakMinutes"
                type="number"
                inputMode="numeric"
                min={0}
                step={1}
                value={breakMinutes}
                onChange={(e) => setBreakMinutes(e.target.value)}
                className="w-full rounded-xl border border-[#80bfff] bg-white px-3.5 py-2.5 text-sm text-[#001f4d] tabular-nums focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0066cc]"
              />
            </div>
            <div>
              <label htmlFor="modal-rate" className="block text-sm font-medium text-[#002d66] mb-1">
                ค่าจ้าง (บาท/ชม.)
              </label>
              <input
                id="modal-rate"
                name="hourlyRate"
                type="number"
                inputMode="decimal"
                min={0}
                step="0.5"
                value={hourlyRate}
                onChange={(e) => setHourlyRate(e.target.value)}
                className="w-full rounded-xl border border-[#80bfff] bg-white px-3.5 py-2.5 text-sm text-[#001f4d] tabular-nums focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0066cc]"
              />
            </div>
          </div>

          <div>
            <label htmlFor="modal-note" className="block text-sm font-medium text-[#002d66] mb-1">
              หมายเหตุ
            </label>
            <input
              id="modal-note"
              name="note"
              type="text"
              autoComplete="off"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="เช่น ลืมกดออกงาน, กะพิเศษ…"
              className="w-full rounded-xl border border-[#80bfff] bg-white px-3.5 py-2.5 text-sm text-[#001f4d] placeholder-[#00509e]/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0066cc]"
            />
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-[#e0f0ff]">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl bg-[#e0f0ff] hover:bg-[#b3d7ff] px-4 py-2.5 text-sm font-medium text-[#002d66] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0066cc] cursor-pointer"
            >
              ยกเลิก
            </button>
            <button
              type="submit"
              className="rounded-xl bg-[#0066cc] hover:bg-[#00509e] px-5 py-2.5 text-sm font-semibold text-white transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4da6ff] cursor-pointer"
            >
              {initialLog ? 'บันทึกการแก้ไข' : 'เพิ่มบันทึกเวลา'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export function WorkHistoryView() {
  const { state, actions, meta } = usePayroll();
  const [filterCycleKey, setFilterCycleKey] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [editorState, setEditorState] = useState<{ open: boolean; log: WorkLog | null }>({
    open: false,
    log: null,
  });
  const [pendingDelete, setPendingDelete] = useState<WorkLog | null>(null);

  const filteredLogs = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    const cycle =
      filterCycleKey === 'all' ? null : meta.cycles.find((c) => c.key === filterCycleKey) ?? null;

    return state.logs
      .filter((log) => {
        if (cycle && (log.date < cycle.startDate || log.date > cycle.endDate)) {
          return false;
        }
        if (query) {
          const hay = `${log.date} ${formatThaiDate(log.date)} ${log.note}`.toLowerCase();
          return hay.includes(query);
        }
        return true;
      })
      .toSorted((a, b) => b.clockIn.localeCompare(a.clockIn));
  }, [state.logs, filterCycleKey, searchQuery, meta.cycles]);

  const totalMinutes = filteredLogs.reduce((acc, l) => acc + l.netWorkMinutes, 0);
  const totalPay = filteredLogs.reduce((acc, l) => acc + l.dailyPay, 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#001f4d] heading-balance">
            ประวัติการทำงาน
          </h1>
          <p className="mt-1 text-sm text-[#00509e]">
            ตรวจสอบ แก้ไข หรือเพิ่มบันทึกเวลาย้อนหลังได้ทุกวัน
          </p>
        </div>

        <button
          type="button"
          onClick={() => setEditorState({ open: true, log: null })}
          className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[#0066cc] hover:bg-[#00509e] px-5 py-2.5 text-sm font-semibold text-white shadow-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4da6ff] cursor-pointer"
        >
          <CalendarPlus className="h-4 w-4" aria-hidden="true" />
          <span>เพิ่มเวลาย้อนหลัง</span>
        </button>
      </div>

      {/* Filter Bar */}
      <div className="rounded-2xl bg-white border border-[#b3d7ff] p-4 shadow-xs flex flex-col sm:flex-row gap-3">
        <div className="sm:w-64">
          <label
            htmlFor="history-cycle-filter"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#00509e] mb-1"
          >
            <Filter className="h-3.5 w-3.5 text-[#0066cc]" aria-hidden="true" />
            <span>กรองตามรอบเงินเดือน</span>
          </label>
          <select
            id="history-cycle-filter"
            value={filterCycleKey}
            onChange={(e) => setFilterCycleKey(e.target.value)}
            className="w-full rounded-xl border border-[#80bfff] bg-white px-3 py-2 text-sm text-[#001f4d] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0066cc]"
          >
            <option value="all">ทุกรอบเงินเดือน ({state.logs.length} รายการ)</option>
            {meta.cycles.map((c) => (
              <option key={c.key} value={c.key}>
                {c.label}
              </option>
            ))}
          </select>
        </div>

        <div className="flex-1 min-w-0">
          <label htmlFor="history-search" className="block text-xs font-medium text-[#00509e] mb-1">
            ค้นหาตามวันที่หรือหมายเหตุ
          </label>
          <div className="relative">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#00509e]"
              aria-hidden="true"
            />
            <input
              id="history-search"
              name="historySearch"
              type="search"
              autoComplete="off"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="พิมพ์วันที่หรือหมายเหตุ…"
              className="w-full rounded-xl border border-[#80bfff] bg-white pl-9 pr-3.5 py-2 text-sm text-[#001f4d] placeholder-[#00509e]/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0066cc]"
            />
          </div>
        </div>
      </div>

      {/* Summary Strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[#002d66] px-4 py-3 text-sm text-[#e0f0ff]">
        <span className="inline-flex items-center gap-2">
          <ListChecks className="h-4 w-4 text-[#80bfff]" aria-hidden="true" />
          <span>
            แสดง <strong className="text-white tabular-nums">{filteredLogs.length}</strong> รายการ
          </span>
        </span>
        <div className="flex flex-wrap items-center gap-4 tabular-nums">
          <span className="inline-flex items-center gap-1.5">
            <Clock className="h-4 w-4 text-[#80bfff]" aria-hidden="true" />
            <span>
              รวมเวลาทำงาน: <strong className="text-white">{formatHoursMinutes(totalMinutes)}</strong>
            </span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Banknote className="h-4 w-4 text-[#4da6ff]" aria-hidden="true" />
            <span>
              รายได้รวม: <strong className="text-[#80bfff]">{formatCurrency(totalPay)}</strong>
            </span>
          </span>
        </div>
      </div>

      {/* Table / Responsive List */}
      {filteredLogs.length === 0 ? (
        <div className="rounded-2xl bg-white border border-dashed border-[#80bfff] p-10 text-center">
          <CalendarX2 className="mx-auto h-8 w-8 text-[#0066cc]" aria-hidden="true" />
          <p className="mt-2 text-base font-semibold text-[#002d66]">ยังไม่มีรายการบันทึกเวลาที่ตรงกับเงื่อนไข</p>
          <p className="mt-1 text-sm text-[#00509e]">
            คุณสามารถกดเข้างานที่หน้าหลัก เพิ่มเวลาย้อนหลัง หรือนำเข้าไฟล์ Excel จากหน้าตั้งค่าได้
          </p>
        </div>
      ) : (
        <div className="rounded-2xl bg-white border border-[#b3d7ff] shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm border-collapse">
              <thead>
                <tr className="bg-[#e0f0ff]/80 border-b border-[#b3d7ff] text-xs font-semibold text-[#002d66]">
                  <th scope="col" className="px-4 py-3">วันที่</th>
                  <th scope="col" className="px-4 py-3">เข้า – ออก</th>
                  <th scope="col" className="px-4 py-3">พักเบรค</th>
                  <th scope="col" className="px-4 py-3">ทำงานสุทธิ</th>
                  <th scope="col" className="px-4 py-3 text-right">รายได้</th>
                  <th scope="col" className="px-4 py-3">หมายเหตุ</th>
                  <th scope="col" className="px-4 py-3 text-right">จัดการ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#e0f0ff]">
                {filteredLogs.map((log) => (
                  <tr key={log.id} className="hover:bg-[#e0f0ff]/40 transition-colors">
                    <td className="px-4 py-3.5 whitespace-nowrap font-medium text-[#001f4d]">
                      {formatThaiDate(log.date)}
                    </td>
                    <td className="px-4 py-3.5 whitespace-nowrap font-mono text-xs text-[#002d66] tabular-nums">
                      {formatThaiTime(log.clockIn)} – {formatThaiTime(log.clockOut)}
                    </td>
                    <td className="px-4 py-3.5 whitespace-nowrap text-[#00509e] tabular-nums">
                      {log.totalBreakMinutes > 0 ? formatHoursMinutes(log.totalBreakMinutes) : '—'}
                    </td>
                    <td className="px-4 py-3.5 whitespace-nowrap font-medium text-[#001f4d] tabular-nums">
                      {formatHoursMinutes(log.netWorkMinutes)}
                    </td>
                    <td className="px-4 py-3.5 whitespace-nowrap text-right font-semibold text-[#0066cc] tabular-nums">
                      {formatCurrency(log.dailyPay)}
                    </td>
                    <td className="px-4 py-3.5 max-w-[200px] truncate text-[#003d80]">
                      {log.note || '—'}
                    </td>
                    <td className="px-4 py-3.5 whitespace-nowrap text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => setEditorState({ open: true, log })}
                          aria-label={`แก้ไขรายการวันที่ ${formatThaiDate(log.date)}`}
                          className="rounded-lg p-2 text-[#00509e] hover:bg-[#e0f0ff] hover:text-[#001f4d] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0066cc] cursor-pointer"
                        >
                          <Pencil className="h-4 w-4" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setPendingDelete(log)}
                          aria-label={`ลบรายการวันที่ ${formatThaiDate(log.date)}`}
                          className="rounded-lg p-2 text-[#00509e] hover:bg-[#001f4d] hover:text-white transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0066cc] cursor-pointer"
                        >
                          <Trash2 className="h-4 w-4" aria-hidden="true" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {editorState.open ? (
        <ShiftEditorModal
          initialLog={editorState.log}
          defaultHourlyRate={state.settings.hourlyRate}
          onClose={() => setEditorState({ open: false, log: null })}
          onSave={(data, existingId) => {
            if (existingId) {
              actions.updateLog(existingId, data);
            } else {
              actions.addLog(data);
            }
          }}
        />
      ) : null}

      {pendingDelete ? (
        <ConfirmDialog
          title="ยืนยันการลบบันทึกเวลา"
          description={
            <>
              ต้องการลบรายการวันที่{' '}
              <strong className="text-[#001f4d]">{formatThaiDate(pendingDelete.date)}</strong> (
              {formatHoursMinutes(pendingDelete.netWorkMinutes)} ·{' '}
              {formatCurrency(pendingDelete.dailyPay)}) ใช่หรือไม่?
            </>
          }
          confirmLabel="ลบรายการนี้"
          onCancel={() => setPendingDelete(null)}
          onConfirm={() => {
            actions.deleteLog(pendingDelete.id);
            setPendingDelete(null);
          }}
        />
      ) : null}
    </div>
  );
}
