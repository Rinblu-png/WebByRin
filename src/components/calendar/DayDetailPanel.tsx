import { useState, type FormEvent } from 'react';
import { CalendarHeart, Check, Clock, Plus, Trash2 } from 'lucide-react';
import { useCalendar } from '../../context/CalendarContext';
import { formatThaiFullDate } from '../../lib/thaiHolidays';
import {
  ENTRY_CATEGORY_META,
  type CalendarEntryCategory,
} from '../../types/calendar';

const CATEGORIES: ReadonlyArray<CalendarEntryCategory> = ['work', 'meeting', 'personal', 'urgent'];

export function DayDetailPanel() {
  const { state, actions, meta } = useCalendar();
  const [text, setText] = useState('');
  const [time, setTime] = useState('');
  const [category, setCategory] = useState<CalendarEntryCategory>('work');

  const selectedEntries = meta.entriesByDate.get(state.selectedDateKey) ?? [];
  const selectedDayCell = meta.days.find((d) => d.dateKey === state.selectedDateKey);
  const selectedHolidays = selectedDayCell?.holidays ?? [];

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!text.trim()) return;
    actions.addEntry({
      date: state.selectedDateKey,
      text,
      time: time || undefined,
      category,
    });
    setText('');
    setTime('');
  };

  return (
    <aside aria-label="รายละเอียดวันที่เลือก" className="space-y-5">
      {/* Selected Day Editor */}
      <section className="rounded-2xl bg-white border border-[#b3d7ff] shadow-[0_8px_24px_-12px_rgba(0,31,77,0.14)] overflow-hidden">
        <div className="px-5 py-4 border-b border-[#e0f0ff] bg-[#eef6ff]/50">
          <h2 className="heading-balance text-base font-bold text-[#001f4d]">
            {formatThaiFullDate(state.selectedDateKey)}
          </h2>

          {selectedHolidays.length > 0 ? (
            <div className="mt-2 flex flex-wrap gap-1.5">
              {selectedHolidays.map((holiday) => (
                <span
                  key={`${holiday.date}-${holiday.name}`}
                  className={`inline-flex items-center rounded-md px-2 py-0.5 text-xs font-medium ${
                    holiday.kind === 'festival'
                      ? 'bg-[#fef3c7] text-[#92400e]'
                      : 'bg-[#feeceb] text-[#991b1b]'
                  }`}
                >
                  {holiday.name}
                </span>
              ))}
            </div>
          ) : null}
        </div>

        {/* Add Entry Form */}
        <form onSubmit={handleSubmit} className="p-4 sm:p-5 border-b border-[#e0f0ff] space-y-3">
          <div>
            <label htmlFor="day-entry-text" className="block text-xs font-semibold text-[#003d80] mb-1.5">
              เพิ่มงานหรือบันทึกสำหรับวันนี้
            </label>
            <input
              id="day-entry-text"
              name="entry-text"
              type="text"
              autoComplete="off"
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="เช่น ส่งรายงานประจำสัปดาห์, ประชุมทีม…"
              className="w-full rounded-xl border border-[#b3d7ff] bg-white px-3.5 py-2.5 text-sm text-[#001f4d] placeholder:text-[#00509e]/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0066cc]"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1.5">
              <label htmlFor="day-entry-time" className="sr-only">
                เวลา (ไม่บังคับ)
              </label>
              <Clock className="h-4 w-4 text-[#00509e] shrink-0" aria-hidden="true" />
              <input
                id="day-entry-time"
                name="entry-time"
                type="time"
                value={time}
                onChange={(e) => setTime(e.target.value)}
                className="rounded-lg border border-[#b3d7ff] bg-white px-2.5 py-1.5 text-xs font-mono text-[#001f4d] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0066cc]"
              />
            </div>

            <div className="flex flex-wrap gap-1" role="group" aria-label="หมวดหมู่งาน">
              {CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategory(cat)}
                  aria-pressed={category === cat}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0066cc] ${
                    category === cat
                      ? 'bg-[#001f4d] text-white'
                      : 'bg-[#eef6ff] text-[#003d80] hover:bg-[#e0f0ff]'
                  }`}
                >
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${
                      category === cat ? 'bg-[#80bfff]' : ENTRY_CATEGORY_META[cat].dotClass
                    }`}
                    aria-hidden="true"
                  />
                  <span>{ENTRY_CATEGORY_META[cat].label}</span>
                </button>
              ))}
            </div>
          </div>

          <button
            type="submit"
            disabled={!text.trim()}
            className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#0066cc] hover:bg-[#00509e] disabled:opacity-50 px-4 py-2.5 text-sm font-semibold text-white transition-colors cursor-pointer disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0066cc] focus-visible:ring-offset-2"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>บันทึกลงปฏิทิน</span>
          </button>
        </form>

        {/* Entries List for Selected Day */}
        <div className="p-4 sm:p-5">
          {selectedEntries.length > 0 ? (
            <ul className="space-y-2.5">
              {selectedEntries.map((entry) => (
                <li
                  key={entry.id}
                  className="flex items-start gap-2.5 rounded-xl border border-[#e0f0ff] bg-[#eef6ff]/40 px-3 py-2.5"
                >
                  <button
                    type="button"
                    onClick={() => actions.toggleEntryDone(entry.id)}
                    aria-label={entry.done ? `ยกเลิกทำเสร็จ: ${entry.text}` : `ทำเสร็จแล้ว: ${entry.text}`}
                    aria-pressed={entry.done}
                    className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0066cc] ${
                      entry.done
                        ? 'bg-[#0066cc] border-[#0066cc] text-white'
                        : 'bg-white border-[#80bfff] hover:border-[#0066cc]'
                    }`}
                  >
                    {entry.done ? <Check className="h-3.5 w-3.5" aria-hidden="true" /> : null}
                  </button>

                  <div className="min-w-0 flex-1">
                    <p
                      className={`text-sm leading-snug break-words ${
                        entry.done ? 'line-through text-[#00509e]/65' : 'text-[#001f4d] font-medium'
                      }`}
                    >
                      {entry.text}
                    </p>
                    <div className="mt-1 flex flex-wrap items-center gap-1.5">
                      {entry.time ? (
                        <span className="font-mono text-[11px] text-[#00509e] tabular-nums">
                          {entry.time} น.
                        </span>
                      ) : null}
                      <span
                        className={`inline-flex items-center rounded border px-1.5 py-0.5 text-[10px] font-medium ${ENTRY_CATEGORY_META[entry.category].badgeClass}`}
                      >
                        {ENTRY_CATEGORY_META[entry.category].label}
                      </span>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => actions.deleteEntry(entry.id)}
                    aria-label={`ลบรายการ: ${entry.text}`}
                    className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-[#00509e] hover:bg-[#feeceb] hover:text-[#991b1b] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0066cc]"
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-center text-sm text-[#00509e] py-3">
              ยังไม่มีงานในวันนี้ — พิมพ์เพิ่มด้านบนหรือพิมพ์ลงในช่องปฏิทินได้เลย
            </p>
          )}
        </div>
      </section>

      {/* Monthly Thai Holidays & Festivals List */}
      <section className="rounded-2xl bg-white border border-[#b3d7ff] shadow-[0_8px_24px_-12px_rgba(0,31,77,0.12)] overflow-hidden">
        <div className="px-5 py-3.5 border-b border-[#e0f0ff] flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <CalendarHeart className="h-4 w-4 text-[#991b1b]" aria-hidden="true" />
            <h2 className="text-sm font-bold text-[#001f4d]">วันหยุด &amp; เทศกาลเดือนนี้</h2>
          </div>
          <span className="font-mono text-xs text-[#00509e] tabular-nums">
            {meta.monthHolidays.length} วัน
          </span>
        </div>

        {meta.monthHolidays.length > 0 ? (
          <ul className="divide-y divide-[#e0f0ff]">
            {meta.monthHolidays.map((holiday) => {
              const dayNum = Number(holiday.date.split('-')[2]);
              return (
                <li key={`${holiday.date}-${holiday.name}`}>
                  <button
                    type="button"
                    onClick={() => actions.selectDate(holiday.date)}
                    className="w-full flex items-center gap-3 px-5 py-2.5 text-left hover:bg-[#eef6ff] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#0066cc]"
                  >
                    <span
                      className={`inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg font-mono text-xs font-bold tabular-nums ${
                        holiday.kind === 'festival'
                          ? 'bg-[#fef3c7] text-[#92400e]'
                          : 'bg-[#feeceb] text-[#991b1b]'
                      }`}
                    >
                      {dayNum}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-semibold text-[#001f4d] truncate">
                        {holiday.name}
                      </p>
                      <p className="text-[11px] text-[#00509e]">
                        {holiday.kind === 'public'
                          ? 'วันหยุดราชการ'
                          : holiday.kind === 'substitute'
                            ? 'วันหยุดชดเชย'
                            : 'วันสำคัญ / เทศกาล'}
                      </p>
                    </div>
                  </button>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="px-5 py-4 text-xs text-[#00509e]">ไม่มีวันหยุดในเดือนนี้</p>
        )}
      </section>
    </aside>
  );
}
