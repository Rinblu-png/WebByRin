# Design Doc: WebByRin — Personal Time Tracker & Hourly Payroll App (Excel Database)

**Date:** 2026-12-14  
**Target Deployment:** Vercel (Static SPA)  
**Primary User:** Single user (personal use, Thai language UI)

---

## 1. Intent & Why
The user wants a personal, multi-function React web application to track daily work hours (including breaks), automatically calculate daily earnings and payroll-cycle net pay (after Social Security and Tax deductions), and use Excel (`.xlsx`) as the portable database — all deployable directly to Vercel and styled in a cohesive 10-shade blue palette.

---

## 2. Goals, Non-Goals & Anti-Goals

### Goals
- **One-click Time Clock:** Clock In, Start Break, End Break, Clock Out with live elapsed work timer (pauses during breaks, resumes on end break, supports multiple breaks per shift and shifts crossing midnight).
- **Instant Daily Summary:** Immediately shows total net work hours (excluding breaks), break time, and earnings (THB) upon clocking out (and live running estimate while working).
- **Flexible Payroll Cycle & Deductions:** Configurable payroll cutoff dates (e.g., 26th–25th of next month, or 1st–end of month), hourly wage rate, Social Security deduction (% with optional cap, or fixed THB), and Tax deduction (% or fixed THB).
- **Cycle Payroll Summary:** Aggregates all completed shifts within any selected payroll cycle to show total hours, gross pay, Social Security deduction, Tax deduction, and net pay.
- **Work Log History & Correction:** View, filter, add, edit, and delete past shifts (for days when the user forgets to clock in/out).
- **Excel (`.xlsx`) Database:** Export full state to a structured multi-sheet `.xlsx` workbook (`Settings`, `WorkLogs`, `PayrollSummary`) and import `.xlsx` to restore/transfer data across devices.
- **Zero-Data-Loss Persistence:** Auto-save every action and active shift state to `localStorage` so closing/refreshing the browser never loses an active shift.
- **Vercel-Ready & Responsive:** Pure client-side React SPA that deploys to Vercel with zero backend configuration, usable on both desktop and mobile browsers.

### Non-Goals
- Multi-user authentication, user roles, or cloud database sync (single-user personal app).
- Overtime (OT) tiered multipliers, holiday pay rules, or Thai progressive annual tax bracket filing (keep deductions straightforward and user-configurable per cycle).
- Server-side file writing (incompatible with Vercel's ephemeral serverless filesystem).

### Anti-Goals
- Losing an in-progress work timer when the user refreshes the page or closes the tab.
- Requiring the user to run a local server or manually configure environment variables before using the app.
- Hardcoding a fixed 1st–31st month cycle (must support mid-month cutoffs like 26th–25th).

---

## 3. Approaches Considered

| Approach | How It Works | Trade-offs | Verdict |
|---|---|---|---|
| **A. Client-Side React + LocalStorage + Excel `.xlsx` (SheetJS)** | Runs 100% in the browser. Auto-saves live state to `localStorage`. Reads/writes `.xlsx` via `xlsx` (SheetJS) for Export/Import, plus one-click overwrite via File System Access API on supported desktop browsers (with standard download fallback). | Deploys cleanly to Vercel for free; works offline; no file-locking errors. User clicks "บันทึกไฟล์ Excel" when they want an updated `.xlsx` snapshot on disk. | **Selected** (Required for Vercel) |
| **B. React + Local Node.js Server writing `.xlsx`** | Express server reads/writes a local `worklog.xlsx` file on every action. | Cannot persist files on Vercel; requires running a backend locally; Windows locks `.xlsx` when open in Excel. | Rejected |

---

## 4. Functional Design

### 4.1 Color Palette & Visual System
Strictly anchored to the user's 10-shade blue palette:
- `#e0f0ff` — App canvas / soft surface tint
- `#b3d7ff` — Subtle borders, active pill tints, progress tracks
- `#80bfff` — Secondary accents, hover highlights, chart fills
- `#4da6ff` — Active indicators, secondary buttons, icon highlights
- `#1a8cff` — Primary CTA hover, live timer accent
- `#0066cc` — Primary buttons, active navigation state
- `#00509e` — Primary dark hover, section headers
- `#003d80` — Sidebar secondary surface, card headers
- `#002d66` — Sidebar background, dark emphasis cards
- `#001f4d` — Deepest navy header/brand bar, primary dark typography

Typography: Thai-first sans-serif (`IBM Plex Sans Thai` / `Noto Sans Thai`) with `tabular-nums` for all timers, hours, and currency values so digits never jitter.

### 4.2 Navigation & Views (4 Core Tabs)
1. **ลงเวลาทำงาน (Time Clock — Home)**
   - **Live Status Card:** Shows current state (`ยังไม่เข้างาน` / `กำลังทำงาน` / `กำลังพักเบรค`), large ticking work timer (`HH:MM:SS`), current break timer (when on break), and live estimated earnings for today.
   - **Action Controls (State-driven):**
     - Idle -> `[ เข้างาน (Clock In) ]`
     - Working -> `[ เข้าเบรค (Start Break) ]` + `[ ออกงาน (Clock Out) ]`
     - On Break -> `[ หมดเบรค (End Break) ]` + `[ ออกงาน (Clock Out) ]` (ending break & shift cleanly)
   - **Today's Timeline:** Lists today's clock-in time, each break interval, and accumulated net work hours.
   - **Shift Completion Summary Card:** Displayed immediately after clocking out (and for today's completed shifts), showing net hours worked, total break time, hourly rate applied, and total THB earned today.
   - **Quick Cycle Mini-Bar:** Shows current payroll cycle date range, hours accumulated so far, and projected net pay.

2. **ประวัติการทำงาน (Work History)**
   - Table/list of all recorded shifts (filterable by payroll cycle or search/date).
   - Shows Date, Clock In, Clock Out, Break Duration, Net Hours, Rate, Daily Earnings, and Notes.
   - **Add / Edit / Delete Shift Modal:** Lets the user manually add a missed shift or fix clock-in/out/break times and notes.

3. **สรุปรอบเงินเดือน (Payroll Summary)**
   - **Cycle Selector:** Switch between current cycle and past cycles (e.g., `26 พ.ย. 2569 – 25 ธ.ค. 2569`).
   - **KPI Cards:** จำนวนวันทำงาน, ชั่วโมงทำงานรวม, รายได้รวม (Gross), ยอดหักรวม, **เงินเดือนสุทธิ (Net Pay)**.
   - **Payslip Breakdown Card:** Line-by-line calculation (Gross Pay − Social Security − Tax = Net Pay) with clear formulas shown.
   - **Daily Earnings Bar Chart:** Visual breakdown of hours/earnings per workday in the cycle using the blue palette.
   - **Cycle Export Button:** Export `.xlsx` directly from the payroll view.

4. **ตั้งค่า & ฐานข้อมูล Excel (Settings & Excel DB)**
   - **Payroll Settings Form:**
     - ค่าจ้างต่อชั่วโมง (THB/hr)
     - วันเริ่มรอบตัดเงินเดือน (1–31) — automatically computes end day (e.g., start day `26` -> cycle runs `26th of month M` to `25th of month M+1`; start day `1` -> `1st` to last day of month `M`).
     - ประกันสังคม (Social Security): Toggle enabled + mode (`% ของรายได้รวม` with optional max cap in THB, default e.g. 5% cap 750 THB, OR `ยอดคงที่ต่อรอบ (บาท)`).
     - ภาษี (Tax): Toggle enabled + mode (`% ของรายได้รวม` OR `ยอดคงที่ต่อรอบ (บาท)`).
   - **Excel Database Panel:**
     - **ดาวน์โหลด / บันทึกไฟล์ Excel (`.xlsx`):** Exports workbook with 3 sheets:
       1. `Settings`: key-value pairs of all settings.
       2. `WorkLogs`: one row per shift (`id`, `date`, `clockIn`, `clockOut`, `breaksJson`, `totalBreakMinutes`, `netWorkMinutes`, `hourlyRate`, `dailyPay`, `note`).
       3. `PayrollSummary`: aggregated summary rows per payroll cycle (`cycleLabel`, `startDate`, `endDate`, `workDays`, `totalHours`, `grossPay`, `socialSecurity`, `tax`, `netPay`).
     - **นำเข้าไฟล์ Excel (`.xlsx`):** Upload an existing `.xlsx` exported by the app to restore `Settings` and `WorkLogs` (with validation and preview count before replacing data).
     - **ล้างข้อมูล / โหลดข้อมูลตัวอย่าง:** Option to load realistic sample shifts to test the dashboard or reset all data (with confirmation).

---

## 5. Key Calculation Rules
- **Net Work Duration (ms):** `(clockOut - clockIn) - sum(breakEnd - breakStart)`. Computed from actual ISO timestamps so overnight shifts and tab reloads stay exact.
- **Daily Earnings:** `(netWorkMinutes / 60) * shiftHourlyRate` (each shift snapshots the `hourlyRate` at clock-out so future wage raises don't retroactively corrupt past payrolls; editable if needed).
- **Payroll Cycle Assignment:** A shift belongs to the cycle containing its `clockIn` local calendar date.
- **Cycle Date Range (for `cycleStartDay = D`):**
  - If `D === 1`: `1st` to last day of the same month.
  - If `D > 1`: `min(D, daysInMonth(M))` of month `M` through `min(D - 1, daysInMonth(M+1))` of month `M+1` (handles short months like February safely).
- **Deductions (per cycle):**
  - `socialSecurity = mode === 'percent' ? min(gross * rate/100, cap || Infinity) : fixedAmount`
  - `tax = mode === 'percent' ? gross * rate/100 : fixedAmount`
  - `netPay = max(0, gross - socialSecurity - tax)`

---

## 6. Builder Decisions (Left to Implementation)
- Tech stack: Vite + React + TypeScript + Tailwind CSS (with custom theme tokens for the 10 blue colors) + `lucide-react` icons + `xlsx` (SheetJS).
- Unit tests with Vitest covering time/break calculations, overnight shifts, cycle date boundaries (including Feb 28/29), deduction math, and Excel export/import round-trip.
- `vercel.json` SPA rewrite configuration if needed (Vite static output `dist/` works out of the box on Vercel).
