import { memo, useState, type FormEvent } from 'react';
import { Check, Plus } from 'lucide-react';
import {
  ENTRY_CATEGORY_META,
  type CalendarDayCell as CalendarDayCellData,
  type CalendarEntry,
} from '../../types/calendar';

interface CalendarDayCellProps {
  cell: CalendarDayCellData;
  entries: ReadonlyArray<CalendarEntry>;
  isSelected: boolean;
  onSelect: (dateKey: string) => void;
  onQuickAdd: (dateKey: string, text: string) => void;
  onToggleDone: (entryId: string) => void;
}

export const CalendarDayCell = memo(function CalendarDayCell({
  cell,
  entries,
  isSelected,
  onSelect,
  onQuickAdd,
  onToggleDone,
}: CalendarDayCellProps) {
  const [draft, setDraft] = useState('');

  const hasPublicHoliday = cell.holidays.some(
    (h) => h.kind === 'public' || h.kind === 'substitute',
  );

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmed = draft.trim();
    if (!trimmed) return;
    onQuickAdd(cell.dateKey, trimmed);
    setDraft('');
  };

  const dayNumberTone = cell.isToday
    ? 'bg-[#0066cc] text-white font-bold'
    : !cell.inCurrentMonth
      ? 'text-[#00509e]/45 font-medium'
      : hasPublicHoliday || cell.isWeekend
        ? 'text-[#991b1b] font-bold'
        : 'text-[#001f4d] font-semibold';

  const cellBg = !cell.inCurrentMonth
    ? 'bg-[#eef6ff]/50'
    : isSelected
      ? 'bg-[#eef6ff]'
      : hasPublicHoliday
        ? 'bg-[#fff8f8]'
        : cell.isWeekend
          ? 'bg-[#f7fbff]'
          : 'bg-white';

  return (
    <div
      className={`group relative flex flex-col min-h-[96px] sm:min-h-[128px] p-1.5 sm:p-2 transition-colors ${cellBg} ${
        isSelected ? 'ring-2 ring-inset ring-[#0066cc] z-10' : ''
      }`}
    >
      {/* Day header row */}
      <div className="flex items-center justify-between gap-1">
        <button
          type="button"
          onClick={() => onSelect(cell.dateKey)}
          aria-label={`เลือกวันที่ ${cell.dateKey}`}
          aria-pressed={isSelected}
          className={`inline-flex h-6 min-w-6 sm:h-7 sm:min-w-7 items-center justify-center rounded-full px-1 text-xs sm:text-sm tabular-nums transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0066cc] ${dayNumberTone}`}
        >
          {cell.day}
        </button>
      </div>

      {/* Thai Holiday & Festival labels */}
      {cell.holidays.length > 0 ? (
        <div className="mt-1 space-y-0.5">
          {cell.holidays.map((holiday) => (
            <button
              key={`${holiday.date}-${holiday.name}`}
              type="button"
              onClick={() => onSelect(cell.dateKey)}
              title={holiday.name}
              className={`block w-full truncate rounded px-1 sm:px-1.5 py-0.5 text-left text-[10px] sm:text-[11px] font-medium leading-tight cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0066cc] ${
                holiday.kind === 'festival'
                  ? 'bg-[#fef3c7] text-[#92400e]'
                  : 'bg-[#feeceb] text-[#991b1b]'
              }`}
            >
              {holiday.name}
            </button>
          ))}
        </div>
      ) : null}

      {/* Entries list (always displays actual entry text on all screen sizes) */}
      <div className="mt-1 flex-1 space-y-1 min-w-0">
        {entries.length > 0 ? (
          <ul className="space-y-1">
            {entries.slice(0, 3).map((entry) => (
              <li key={entry.id} className="flex items-center gap-1 min-w-0">
                <button
                  type="button"
                  onClick={() => onToggleDone(entry.id)}
                  aria-label={entry.done ? `ยกเลิกทำเสร็จ: ${entry.text}` : `ทำเสร็จแล้ว: ${entry.text}`}
                  aria-pressed={entry.done}
                  className={`hidden sm:flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded border transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0066cc] ${
                    entry.done
                      ? 'bg-[#0066cc] border-[#0066cc] text-white'
                      : 'bg-white border-[#80bfff] hover:border-[#0066cc]'
                  }`}
                >
                  {entry.done ? <Check className="h-2.5 w-2.5" aria-hidden="true" /> : null}
                </button>
                <button
                  type="button"
                  onClick={() => onSelect(cell.dateKey)}
                  className={`min-w-0 flex-1 rounded px-1 sm:px-1.5 py-0.5 text-left text-[10px] sm:text-[11px] font-medium leading-tight truncate cursor-pointer border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0066cc] ${
                    entry.done
                      ? 'line-through bg-[#eef6ff] text-[#00509e]/65 border-[#e0f0ff]'
                      : ENTRY_CATEGORY_META[entry.category].badgeClass
                  }`}
                  title={entry.time ? `${entry.time} ${entry.text}` : entry.text}
                >
                  {entry.time ? (
                    <span className="hidden sm:inline font-mono text-[10px] opacity-80 mr-1 tabular-nums">
                      {entry.time}
                    </span>
                  ) : null}
                  <span>{entry.text}</span>
                </button>
              </li>
            ))}

            {entries.length > 3 ? (
              <li>
                <button
                  type="button"
                  onClick={() => onSelect(cell.dateKey)}
                  className="text-[10px] sm:text-[11px] font-semibold text-[#0066cc] hover:underline cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0066cc] rounded px-0.5"
                >
                  +{entries.length - 3} รายการ
                </button>
              </li>
            ) : null}
          </ul>
        ) : null}
      </div>

      {/* Direct inline quick-write input inside the calendar cell (Desktop/Tablet) */}
      {cell.inCurrentMonth ? (
        <form
          onSubmit={handleSubmit}
          className="hidden sm:flex items-center gap-1 mt-1.5 pt-1 border-t border-transparent group-hover:border-[#e0f0ff] focus-within:border-transparent focus-within:ring-2 focus-within:ring-[#0066cc] focus-within:rounded-md focus-within:px-1"
        >
          <label htmlFor={`quick-add-${cell.dateKey}`} className="sr-only">
            เขียนงานวันที่ {cell.day}
          </label>
          <input
            id={`quick-add-${cell.dateKey}`}
            name={`quick-add-${cell.dateKey}`}
            type="text"
            autoComplete="off"
            value={draft}
            onFocus={() => onSelect(cell.dateKey)}
            onChange={(e) => setDraft(e.target.value)}
            placeholder="เขียนงาน…"
            className="w-full min-w-0 bg-transparent text-[11px] text-[#001f4d] placeholder:text-[#00509e]/45 focus:placeholder:text-[#00509e]/75 focus-visible:outline-none py-0.5"
          />
          {draft.trim().length > 0 ? (
            <button
              type="submit"
              aria-label={`บันทึกงานวันที่ ${cell.day}`}
              className="flex h-5 w-5 shrink-0 items-center justify-center rounded bg-[#0066cc] hover:bg-[#00509e] text-white transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0066cc]"
            >
              <Plus className="h-3 w-3" aria-hidden="true" />
            </button>
          ) : null}
        </form>
      ) : null}
    </div>
  );
});
