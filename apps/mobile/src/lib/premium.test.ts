import { describe, expect, it } from 'vitest';
import { canOpenMission, dueAutoTrigger, freeMocksLeft, isMissionFree, type AutoTrigger } from './premium';

describe('free missions', () => {
  it('opens all of Route 1 and the first mission of every other route', () => {
    expect(isMissionFree('route-1', 0)).toBe(true);
    expect(isMissionFree('route-1', 4)).toBe(true);
    expect(isMissionFree('route-5', 0)).toBe(true);
    expect(isMissionFree('route-5', 1)).toBe(false);
  });

  it('opens everything once unlocked', () => {
    expect(canOpenMission(false, 'route-7', 5)).toBe(false);
    expect(canOpenMission(true, 'route-7', 5)).toBe(true);
  });
});

describe('free mocks', () => {
  it('counts down from 3 and never goes negative', () => {
    expect(freeMocksLeft(false, 0)).toBe(3);
    expect(freeMocksLeft(false, 2)).toBe(1);
    expect(freeMocksLeft(false, 3)).toBe(0);
    expect(freeMocksLeft(false, 9)).toBe(0);
  });

  it('has no limit once unlocked', () => {
    expect(freeMocksLeft(true, 9)).toBeNull();
  });
});

describe('offers the app raises itself', () => {
  const base = {
    isPremium: false,
    shown: new Set<AutoTrigger>(),
    route1Complete: false,
    streak: 0,
    daysToTest: 60,
  };

  it('stays quiet when nothing has happened', () => {
    expect(dueAutoTrigger(base)).toBeNull();
  });

  it('offers after Route 1, a 7-day streak and when the test is 14 days away or less', () => {
    expect(dueAutoTrigger({ ...base, route1Complete: true })).toBe('route1_complete');
    expect(dueAutoTrigger({ ...base, streak: 7 })).toBe('streak_7');
    expect(dueAutoTrigger({ ...base, daysToTest: 14 })).toBe('exam_close');
    expect(dueAutoTrigger({ ...base, daysToTest: 15 })).toBeNull();
  });

  it('never offers after the test date has passed', () => {
    expect(dueAutoTrigger({ ...base, daysToTest: -1 })).toBeNull();
  });

  it('shows each offer once', () => {
    const shown = new Set<AutoTrigger>(['route1_complete']);
    expect(dueAutoTrigger({ ...base, shown, route1Complete: true })).toBeNull();
    expect(dueAutoTrigger({ ...base, shown, route1Complete: true, streak: 8 })).toBe('streak_7');
  });

  it('never offers to someone who already paid', () => {
    expect(dueAutoTrigger({ ...base, isPremium: true, route1Complete: true, streak: 9, daysToTest: 3 })).toBeNull();
  });
});
