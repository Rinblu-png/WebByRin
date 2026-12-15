import { describe, expect, it } from 'vitest';
import { normalizeSheetDateKey, normalizeSheetTimeHHMM } from './sheets';

describe('Google Sheets date & time normalization', () => {
  it('keeps YYYY-MM-DD strings intact', () => {
    expect(normalizeSheetDateKey('2026-12-15')).toBe('2026-12-15');
  });

  it('normalizes Google Sheets JS Date strings back to YYYY-MM-DD', () => {
    expect(
      normalizeSheetDateKey('Tue Dec 15 2026 00:00:00 GMT+0700 (Indochina Time)'),
    ).toBe('2026-12-15');
    expect(normalizeSheetDateKey('2026-12-15T00:00:00.000Z')).toBe('2026-12-15');
  });

  it('normalizes HH:mm and Google Sheets time-only date strings', () => {
    expect(normalizeSheetTimeHHMM('09:30')).toBe('09:30');
    expect(normalizeSheetTimeHHMM('Sat Dec 30 1899 14:45:00 GMT+0700 (Indochina Time)')).toBe(
      '14:45',
    );
    expect(normalizeSheetTimeHHMM('')).toBeUndefined();
  });
});
