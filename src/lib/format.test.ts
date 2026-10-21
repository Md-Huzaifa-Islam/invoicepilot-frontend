import { describe, expect, it } from 'vitest';

import { daysUntil, duration, money, pct, relative } from './format';

describe('format', () => {
  it('money', () => {
    expect(money('1771.2', 'GBP')).toBe('GBP 1,771.20');
    expect(money(null)).toBe('—');
  });
  it('percent and durations', () => {
    expect(pct(0.756)).toBe('76%');
    expect(pct(null)).toBe('—');
    expect(duration(0.2)).toBe('12 s');
    expect(duration(95)).toBe('1.6 h');
    expect(duration(60 * 72)).toBe('3.0 days');
  });
  it('relative time and due days', () => {
    const now = Date.parse('2026-10-21T12:00:00Z');
    expect(relative('2026-10-21T11:59:50Z', now)).toBe('just now');
    expect(relative('2026-10-21T09:00:00Z', now)).toBe('3 h ago');
    expect(relative('2026-10-20T09:00:00Z', now)).toBe('yesterday');
    expect(daysUntil('2026-10-24', '2026-10-21')).toBe(3);
    expect(daysUntil('2026-10-19', '2026-10-21')).toBe(-2);
  });
});
