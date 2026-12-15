export type AppCategory = 'productivity' | 'finance' | 'utility' | 'personal';

export type AppIconName = 'clock' | 'wallet' | 'calendar' | 'folder' | 'globe' | 'layers';

export interface AppShortcut {
  label: string;
  href: string;
}

export interface WebAppEntry {
  id: string;
  name: string;
  shortName: string;
  tagline: string;
  description: string;
  href: string;
  external?: boolean;
  category: AppCategory;
  status: 'live' | 'planned';
  icon: AppIconName;
  featured?: boolean;
  shortcuts?: ReadonlyArray<AppShortcut>;
}

export const APP_CATEGORY_LABELS: Record<AppCategory, string> = {
  productivity: 'จัดการงาน & เวลา',
  finance: 'การเงิน',
  utility: 'เครื่องมือ',
  personal: 'ส่วนตัว',
};

/**
 * ศูนย์รวมรายการเว็บแอปทั้งหมดของ WebByRin
 * เพิ่มเว็บใหม่ได้ทันทีโดยเพิ่มรายการในอาเรย์นี้
 * - เว็บภายในโปรเจกต์: กำหนด href เช่น '/notes' และผูก route ใน src/App.tsx
 * - เว็บภายนอก: กำหนด href เป็น URL เต็ม เช่น 'https://example.com' และใส่ external: true
 */
export const WEB_APPS: ReadonlyArray<WebAppEntry> = [
  {
    id: 'time-payroll',
    name: 'ลงเวลาทำงาน & เงินเดือน',
    shortName: 'ลงเวลาทำงาน',
    tagline: 'Time Clock & Payroll',
    description:
      'บันทึกเวลาเข้างาน-พักเบรค-ออกงาน คำนวณรายได้รายวันและรอบเงินเดือนอัตโนมัติ พร้อมซิงก์ Google Sheets และสำรองไฟล์ Excel',
    href: '/time',
    category: 'productivity',
    status: 'live',
    icon: 'clock',
    featured: true,
    shortcuts: [
      { label: 'ลงเวลาทำงาน', href: '/time?tab=clock' },
      { label: 'ประวัติการทำงาน', href: '/time?tab=history' },
      { label: 'สรุปรอบเงินเดือน', href: '/time?tab=payroll' },
      { label: 'ตั้งค่า & ฐานข้อมูล', href: '/time?tab=settings' },
    ],
  },
  {
    id: 'monthly-calendar',
    name: 'ตารางงานรายเดือน & ปฏิทินไทย',
    shortName: 'ตารางงาน',
    tagline: 'Monthly Schedule & Thai Holidays',
    description:
      'ปฏิทินตารางงานรายเดือนตั้งแต่วันที่ 1 ถึงสิ้นเดือน พิมพ์เขียนงานลงในช่องวันที่ได้ทันที พร้อมวันหยุดราชการ วันหยุดชดเชย และเทศกาลไทย',
    href: '/calendar',
    category: 'productivity',
    status: 'live',
    icon: 'calendar',
  },
  {
    id: 'finance',
    name: 'บันทึกรายรับ-รายจ่าย',
    shortName: 'รายรับ-รายจ่าย',
    tagline: 'Personal Income & Expense',
    description:
      'จดรายรับ-รายจ่ายประจำวัน สรุปยอดคงเหลือและสัดส่วนรายจ่ายตามหมวดหมู่รายเดือน พร้อมดึงยอดเงินเดือนจากเว็บลงเวลาทำงานได้ทันที',
    href: '/finance',
    category: 'finance',
    status: 'live',
    icon: 'wallet',
  },
];
