import { describe, expect, it } from 'vitest';
import { createFullBackupPayload, formatBytes, parseFullBackupJson } from './backup';

describe('WebByRin unified backup', () => {
  it('creates and parses a valid full backup payload', () => {
    const payload = createFullBackupPayload();
    expect(payload.app).toBe('WebByRin');
    expect(payload.version).toBe(1);

    const parsed = parseFullBackupJson(JSON.stringify(payload));
    expect(parsed.app).toBe('WebByRin');
    expect(Array.isArray(parsed.data.timePayroll.logs)).toBe(true);
    expect(Array.isArray(parsed.data.calendar.entries)).toBe(true);
    expect(Array.isArray(parsed.data.finance.transactions)).toBe(true);
  });

  it('rejects invalid backup JSON files', () => {
    expect(() => parseFullBackupJson('{"foo":"bar"}')).toThrow();
    expect(() => parseFullBackupJson('not json')).toThrow();
  });

  it('formats byte sizes cleanly', () => {
    expect(formatBytes(512)).toBe('512 B');
    expect(formatBytes(2048)).toBe('2.0 KB');
  });
});
