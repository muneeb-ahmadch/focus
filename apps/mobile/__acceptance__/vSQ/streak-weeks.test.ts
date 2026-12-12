import { describe, expect, it, vi } from 'vitest';

vi.mock('@/db', () => ({ getDb: () => ({}) }));

const { streakWeeks } = await import('@/lib/stats');

describe('streak card weeks', () => {
  it('lays out last week and this week Monday to Sunday', () => {
    // Thu 10 Dec 2026
    const weeks = streakWeeks('2026-12-10', ['2026-12-08', '2026-12-01']);
    expect(weeks).toHaveLength(2);
    expect(weeks[0][0].day).toBe('2026-11-30');
    expect(weeks[1][0].day).toBe('2026-12-07');
    expect(weeks[1][6].day).toBe('2026-12-13');
    expect(weeks[1][1]).toMatchObject({ active: true, isToday: false, future: false });
    expect(weeks[0][1].active).toBe(true);
    expect(weeks[1][3]).toMatchObject({ isToday: true, future: false });
    expect(weeks[1][4].future).toBe(true);
  });

  it('puts a Sunday at the end of this week', () => {
    const weeks = streakWeeks('2026-12-13', []);
    expect(weeks[1][6]).toMatchObject({ day: '2026-12-13', isToday: true });
  });
});
