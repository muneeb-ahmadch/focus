// The study plan: a day-by-day schedule from today to the test, rebuilt from real progress,
// with an honest verdict on whether the learner's time is enough and what would fix it.
import { describe, expect, it } from 'vitest';
import { buildStudyPlan, missionsPerDay, type StudyPlanInputs } from '../src/studyPlan';

const missions = (n: number) => Array.from({ length: n }, (_, k) => `m${k + 1}`);
const EVERY_DAY = [1, 2, 3, 4, 5, 6, 7];

const base: StudyPlanInputs = {
  daysToTest: 30,
  todayWeekday: 4, // Thursday
  studyDays: EVERY_DAY,
  minutesPerDay: 15,
  missions: missions(20),
  dueReviews: 0,
  mocksDone: 0,
};

const missionIds = (plan: ReturnType<typeof buildStudyPlan>) =>
  plan.days.flatMap((d) => d.tasks.flatMap((t) => (t.kind === 'mission' ? [t.missionId] : [])));

describe('study plan', () => {
  it('fits missions to the daily time', () => {
    expect(missionsPerDay(10)).toBe(1);
    expect(missionsPerDay(15)).toBe(2);
    expect(missionsPerDay(30)).toBe(4);
    expect(missionsPerDay(5)).toBe(1);
  });

  it('runs from today to the test day, every mission once and in order', () => {
    const plan = buildStudyPlan(base);
    expect(plan.days).toHaveLength(31);
    expect(plan.days[0]).toMatchObject({ offset: 0, weekday: 4, type: 'study' });
    expect(plan.days[30]).toMatchObject({ type: 'test', tasks: [], minutes: 0 });
    expect(missionIds(plan)).toEqual(missions(20));
    expect(plan.days[0]!.tasks).toEqual([
      { kind: 'mission', missionId: 'm1' },
      { kind: 'mission', missionId: 'm2' },
    ]);
    expect(plan.days[0]!.minutes).toBe(12);
  });

  it('clears reviews on every learning day after the first, and today only when some are due', () => {
    const plan = buildStudyPlan(base);
    expect(plan.days[1]!.tasks[0]).toEqual({ kind: 'reviews' });
    const due = buildStudyPlan({ ...base, dueReviews: 4 });
    expect(due.days[0]!.tasks[0]).toEqual({ kind: 'reviews' });
    // nothing due today but earlier missions to mix: a quick drill keeps them warm
    const drill = buildStudyPlan({ ...base, quickDrillAvailable: true });
    expect(drill.days[0]!.tasks[0]).toEqual({ kind: 'drill' });
    expect(drill.days[0]!.minutes).toBe(15);
    expect(buildStudyPlan({ ...base, dueReviews: 2, quickDrillAvailable: true }).days[0]!.tasks[0]).toEqual({ kind: 'reviews' });
  });

  it('ends with three spaced mocks, then a calm test week of light recaps', () => {
    const plan = buildStudyPlan(base);
    const study = plan.days.filter((d) => d.type === 'study');
    expect(study.slice(-3).map((d) => d.tasks)).toEqual([[{ kind: 'final' }], [{ kind: 'final' }], [{ kind: 'final' }]]);
    expect(plan.days.filter((d) => d.testWeek).map((d) => d.offset)).toEqual([27, 28, 29]);
    const mockDays = plan.days.filter((d) => d.tasks.some((t) => t.kind === 'mock')).map((d) => d.offset);
    expect(mockDays).toEqual([22, 24, 26]);
    expect(plan.days[22]!.minutes).toBe(60);
    expect(plan.fit).toMatchObject({ status: 'on_track', mocksPlanned: 3, learnFinishOffset: 9, suggestMinutes: null });
  });

  it('skips the days the learner does not study', () => {
    const plan = buildStudyPlan({ ...base, studyDays: [1, 3, 5] }); // Mon, Wed, Fri
    expect(plan.days[0]!.type).toBe('rest'); // Thursday
    expect(plan.days[1]!.type).toBe('study'); // Friday
    expect(plan.days.filter((d) => d.type === 'study').every((d) => [1, 3, 5].includes(d.weekday))).toBe(true);
  });

  it('plans fewer mocks once some are done, and none when all three are', () => {
    expect(buildStudyPlan({ ...base, mocksDone: 2 }).fit.mocksPlanned).toBe(1);
    expect(buildStudyPlan({ ...base, mocksDone: 5 }).fit.mocksPlanned).toBe(0);
  });

  it('calls a squeezed plan tight and says how much more time fixes it', () => {
    const plan = buildStudyPlan({ ...base, daysToTest: 16, minutesPerDay: 15 });
    expect(plan.fit.status).toBe('tight');
    expect(plan.fit.mocksPlanned).toBe(3);
    expect(plan.fit.suggestMinutes).toBe(30);
    const squeezed = buildStudyPlan({ ...base, daysToTest: 14, minutesPerDay: 15 });
    expect(squeezed.fit).toMatchObject({ status: 'tight', mocksPlanned: 1 });
  });

  it('calls it short when the lessons cannot fit, piling the rest on and suggesting fixes', () => {
    const plan = buildStudyPlan({ ...base, daysToTest: 10, minutesPerDay: 10, studyDays: [1, 2, 3, 4, 5] });
    expect(plan.fit.status).toBe('short');
    expect(missionIds(plan)).toEqual(missions(20)); // nothing silently dropped
    // the load is spread: no day takes more than its share plus one
    const perDay = plan.days.map((d) => d.tasks.filter((t) => t.kind === 'mission').length).filter((n) => n > 0);
    expect(Math.max(...perDay) - Math.min(...perDay)).toBeLessThanOrEqual(1);
    const nearlyFits = buildStudyPlan({ ...base, daysToTest: 20, minutesPerDay: 10, missions: missions(20) });
    expect(nearlyFits.fit.status).toBe('short');
    expect(nearlyFits.fit.learnFinishOffset).toBeGreaterThan(14);
    expect(plan.fit.suggestMinutes).toBe(45);
    expect(plan.fit.suggestEveryDay).toBe(false);
  });

  it('suggests studying every day when that alone is enough', () => {
    const plan = buildStudyPlan({ ...base, daysToTest: 14, minutesPerDay: 30, studyDays: [6, 7] });
    expect(plan.fit.status).toBe('short');
    expect(plan.fit.suggestEveryDay).toBe(true);
  });

  it('offers no minutes when even an hour a day would not do it', () => {
    const plan = buildStudyPlan({ ...base, daysToTest: 3, missions: missions(37) });
    expect(plan.fit.status).toBe('short');
    expect(plan.fit.suggestMinutes).toBeNull();
  });

  it('with nothing left to learn, is on track and plans only mocks and the recap', () => {
    const plan = buildStudyPlan({ ...base, daysToTest: 8, missions: [] });
    expect(plan.fit).toMatchObject({ status: 'on_track', learnFinishOffset: null, missionsLeft: 0 });
    expect(plan.days.flatMap((d) => d.tasks).every((t) => t.kind !== 'mission')).toBe(true);
  });

  it('handles a test tomorrow, today, or a single study day', () => {
    // a learner with nothing to recap yet still gets lessons in the last days
    const tomorrow = buildStudyPlan({ ...base, daysToTest: 1, calmTestWeek: false });
    expect(tomorrow.days.map((d) => d.type)).toEqual(['study', 'test']);
    expect(tomorrow.fit.status).toBe('short');
    expect(tomorrow.days[0]!.tasks.every((t) => t.kind === 'mission')).toBe(true);
    const today = buildStudyPlan({ ...base, daysToTest: 0 });
    expect(today.days.map((d) => d.type)).toEqual(['test']);
    expect(today.fit.status).toBe('short');
    const none = buildStudyPlan({ ...base, daysToTest: 3, studyDays: [1] }); // Thu, Fri, Sat
    expect(none.fit.studyDayCount).toBe(0);
    expect(none.days.every((d) => d.tasks.length === 0)).toBe(true);
  });

  it('packs mocks back to back when there is no room to space them', () => {
    const plan = buildStudyPlan({ ...base, daysToTest: 18, minutesPerDay: 30, missions: missions(40) });
    const mockDays = plan.days.filter((d) => d.tasks.some((t) => t.kind === 'mock')).map((d) => d.offset);
    expect(mockDays).toEqual([12, 13, 14]);
  });

  it('test week: no new lessons and no mocks in the last three days, only light recaps', () => {
    const plan = buildStudyPlan({ ...base, daysToTest: 3, missions: missions(5) });
    expect(plan.days.slice(0, 3).map((d) => d.tasks)).toEqual([[{ kind: 'final' }], [{ kind: 'final' }], [{ kind: 'final' }]]);
    expect(plan.days.every((d) => d.type === 'test' || d.testWeek)).toBe(true);
    expect(plan.fit.status).toBe('short');
    // rest days stay rest days in test week
    const restful = buildStudyPlan({ ...base, daysToTest: 10, studyDays: [4, 6] }); // Thu, Sat; test on Sun
    expect(restful.days.filter((d) => d.testWeek).map((d) => d.type)).toEqual(['study', 'rest', 'study']);
    expect(restful.days[9]!.tasks).toEqual([{ kind: 'final' }]);
  });

  it("puts yesterday's mock mistakes first on the next study day", () => {
    const plan = buildStudyPlan({ ...base, dueReviews: 3, mockMistakes: 7 });
    expect(plan.days[0]!.tasks.slice(0, 2)).toEqual([{ kind: 'mock_fix', count: 7 }, { kind: 'reviews' }]);
    expect(plan.days[0]!.minutes).toBe(3 + 3 + 12);
    expect(buildStudyPlan({ ...base, mockMistakes: 15 }).days[0]!.minutes).toBe(5 + 12);
    // never on a rest day
    const rest = buildStudyPlan({ ...base, studyDays: [1], mockMistakes: 4 });
    expect(rest.days[0]!.tasks).toEqual([]);
    // still first in test week
    const calm = buildStudyPlan({ ...base, daysToTest: 2, mockMistakes: 4 });
    expect(calm.days[0]!.tasks).toEqual([{ kind: 'mock_fix', count: 4 }, { kind: 'final' }]);
  });
});
