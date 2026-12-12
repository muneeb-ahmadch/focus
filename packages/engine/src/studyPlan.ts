// The learner's whole plan, from today to the day before the test: which missions on which
// study day, when the mock tests go, and a light last session. Rebuilt every day from real
// progress, so a missed day simply spreads the rest forward. Also judges honestly whether the
// time they gave is enough, and what would fix it.

export const PLAN_MISSION_MIN = 6;
export const PLAN_REVIEW_MIN = 3;
export const PLAN_MOCK_MIN = 60;
export const PLAN_FINAL_MIN = 10;
export const PLAN_MOCK_TARGET = 3;
export const PLAN_MINUTE_STEPS = [10, 15, 20, 30, 45, 60] as const;
// the last days before the test hold nothing new: light recaps only, so the learner arrives calm
export const TEST_WEEK_DAYS = 3;

export type StudyTask =
  | { kind: 'mission'; missionId: string }
  | { kind: 'reviews' }
  // a mixed drill across finished missions, on a day with no reviews due
  | { kind: 'drill' }
  | { kind: 'mock' }
  // the questions missed in yesterday's mock, first thing the next study day
  | { kind: 'mock_fix'; count: number }
  // the last session before the test: clear reviews and a mixed recap, nothing new
  | { kind: 'final' };

export type StudyDayType = 'study' | 'rest' | 'test';

export interface StudyDay {
  offset: number; // days from today; 0 = today
  weekday: number; // 1 = Mon … 7 = Sun
  type: StudyDayType;
  // one of the last TEST_WEEK_DAYS days before the test
  testWeek: boolean;
  tasks: StudyTask[];
  minutes: number;
}

export type PlanFitStatus = 'on_track' | 'tight' | 'short';

export interface PlanFit {
  status: PlanFitStatus;
  studyDayCount: number;
  missionsLeft: number;
  mocksPlanned: number;
  // mock tests still wanted before the test (fewer may fit)
  mocksWanted: number;
  // offset of the day the last mission is planned for; null when nothing is left to learn
  learnFinishOffset: number | null;
  // the smallest daily time that puts the plan on track, when more time would help
  suggestMinutes: number | null;
  // true when studying every day (at the same daily time) would put the plan on track
  suggestEveryDay: boolean;
}

export interface StudyPlanInputs {
  daysToTest: number; // the test is this many days from today
  todayWeekday: number; // 1 = Mon … 7 = Sun
  studyDays: number[]; // 1 = Mon … 7 = Sun
  minutesPerDay: number;
  missions: string[]; // missions still to do, in teaching order
  dueReviews: number; // due today
  mocksDone: number;
  // today only: a mixed drill can be built from finished missions
  quickDrillAvailable?: boolean;
  // today only: concepts missed in the last mock still waiting to be fixed
  mockMistakes?: number;
  // off for a learner with nothing yet to recap, so the last days can still teach
  calmTestWeek?: boolean;
}

export interface StudyPlan {
  days: StudyDay[];
  fit: PlanFit;
}

const weekdayAt = (todayWeekday: number, offset: number) => ((todayWeekday - 1 + offset) % 7) + 1;

export const inTestWeek = (daysToTest: number, offset: number) => {
  const left = daysToTest - offset;
  return left >= 1 && left <= TEST_WEEK_DAYS;
};

export const mockFixMinutes = (count: number) => Math.max(PLAN_REVIEW_MIN, Math.ceil(count / 3));

export function missionsPerDay(minutesPerDay: number): number {
  return Math.max(1, Math.floor((minutesPerDay - PLAN_REVIEW_MIN) / PLAN_MISSION_MIN));
}

function taskMinutes(task: StudyTask): number {
  switch (task.kind) {
    case 'mission':
      return PLAN_MISSION_MIN;
    case 'reviews':
    case 'drill':
      return PLAN_REVIEW_MIN;
    case 'mock':
      return PLAN_MOCK_MIN;
    case 'mock_fix':
      return mockFixMinutes(task.count);
    case 'final':
      return PLAN_FINAL_MIN;
  }
}

interface Layout {
  studyOffsets: number[];
  finalOffsets: number[];
  mockOffsets: number[];
  learnOffsets: number[];
  learnDaysNeeded: number;
  status: PlanFitStatus;
}

function layout(i: StudyPlanInputs): Layout {
  const studyOffsets: number[] = [];
  for (let o = 0; o < i.daysToTest; o++) {
    if (i.studyDays.includes(weekdayAt(i.todayWeekday, o))) studyOffsets.push(o);
  }
  const learnDaysNeeded = Math.ceil(i.missions.length / missionsPerDay(i.minutesPerDay));
  // test week is light recaps only; without study days in it, the last study day before the
  // test is the recap, once there is room for anything else
  const calm = i.calmTestWeek ?? true;
  let finalOffsets = calm ? studyOffsets.filter((o) => inTestWeek(i.daysToTest, o)) : [];
  if (finalOffsets.length === 0 && studyOffsets.length >= 2) finalOffsets = [studyOffsets[studyOffsets.length - 1]!];
  const open = studyOffsets.filter((o) => !finalOffsets.includes(o));

  const mocksWanted = Math.max(0, PLAN_MOCK_TARGET - i.mocksDone);
  const spare = open.length - learnDaysNeeded;
  // lessons come first; mocks take the spare days, and at least one squeezes in if any day is left
  const mockCount = Math.min(mocksWanted, Math.max(spare, mocksWanted > 0 && open.length >= 2 ? 1 : 0));
  // space mocks a day apart from the end when there is room, so each result can be acted on
  const gap = spare >= mockCount * 2 ? 2 : 1;
  const mockOffsets: number[] = [];
  for (let k = open.length - 1; k >= 0 && mockOffsets.length < mockCount; k -= gap) mockOffsets.push(open[k]!);
  // a gap of 2 can step past the start; fill the rest from the end
  for (let k = open.length - 1; k >= 0 && mockOffsets.length < mockCount; k--) {
    if (!mockOffsets.includes(open[k]!)) mockOffsets.push(open[k]!);
  }
  const learnOffsets = open.filter((o) => !mockOffsets.includes(o));

  let status: PlanFitStatus;
  if (i.daysToTest <= 0 || learnDaysNeeded > learnOffsets.length) status = 'short';
  else if (mockCount < mocksWanted || learnOffsets.length - learnDaysNeeded < 2) status = 'tight';
  else status = 'on_track';
  // nothing left to learn and the mocks fit: ready to go
  if (i.missions.length === 0 && mockCount >= mocksWanted && i.daysToTest > 0) status = 'on_track';

  return { studyOffsets, finalOffsets, mockOffsets: mockOffsets.sort((a, b) => a - b), learnOffsets, learnDaysNeeded, status };
}

export function buildStudyPlan(i: StudyPlanInputs): StudyPlan {
  const l = layout(i);
  const perDay = missionsPerDay(i.minutesPerDay);
  const tasksAt = new Map<number, StudyTask[]>();
  for (const o of l.studyOffsets) tasksAt.set(o, []);

  // missions in order, perDay per learning day; when they cannot fit (a short plan) the extra
  // ones go one each onto the earliest days, so the plan stays honest about the extra load
  const L = l.learnOffsets.length;
  const overflow = L > 0 && i.missions.length > perDay * L;
  const base = overflow ? Math.floor(i.missions.length / L) : perDay;
  const extra = overflow ? i.missions.length % L : 0;
  let m = 0;
  l.learnOffsets.forEach((o, d) => {
    const count = base + (d < extra ? 1 : 0);
    for (let k = 0; k < count && m < i.missions.length; k++) tasksAt.get(o)!.push({ kind: 'mission', missionId: i.missions[m++]! });
  });

  let learnFinishOffset: number | null = null;
  let learnedBefore = false;
  for (const o of l.studyOffsets) {
    const tasks = tasksAt.get(o)!;
    if (l.mockOffsets.includes(o)) {
      tasks.push({ kind: 'mock' });
      continue;
    }
    if (l.finalOffsets.includes(o)) {
      tasks.push({ kind: 'final' });
      continue;
    }
    if (tasks.some((t) => t.kind === 'mission')) learnFinishOffset = o;
    // yesterday's misses come due today, so every learning day after the first clears reviews
    const reviewsDue = o === 0 ? i.dueReviews > 0 : learnedBefore || i.dueReviews > 0;
    if (reviewsDue) tasks.unshift({ kind: 'reviews' });
    else if (o === 0 && i.quickDrillAvailable) tasks.unshift({ kind: 'drill' });
    if (tasks.some((t) => t.kind === 'mission')) learnedBefore = true;
  }
  const first = tasksAt.get(0);
  if (first && (i.mockMistakes ?? 0) > 0) first.unshift({ kind: 'mock_fix', count: i.mockMistakes! });

  const days: StudyDay[] = [];
  for (let o = 0; o <= Math.max(0, i.daysToTest); o++) {
    const weekday = weekdayAt(i.todayWeekday, o);
    if (o === i.daysToTest) {
      days.push({ offset: o, weekday, type: 'test', testWeek: false, tasks: [], minutes: 0 });
      continue;
    }
    const tasks = tasksAt.get(o);
    const testWeek = inTestWeek(i.daysToTest, o);
    if (!tasks) {
      days.push({ offset: o, weekday, type: 'rest', testWeek, tasks: [], minutes: 0 });
      continue;
    }
    days.push({ offset: o, weekday, type: 'study', testWeek, tasks, minutes: tasks.reduce((s, t) => s + taskMinutes(t), 0) });
  }

  let suggestMinutes: number | null = null;
  let suggestEveryDay = false;
  // a short plan is helped by anything that makes it fit; a tight one by what gives it room
  const better = (status: PlanFitStatus) => (l.status === 'short' ? status !== 'short' : status === 'on_track');
  if (l.status !== 'on_track') {
    suggestMinutes =
      PLAN_MINUTE_STEPS.find((step) => step > i.minutesPerDay && better(layout({ ...i, minutesPerDay: step }).status)) ?? null;
    suggestEveryDay = i.studyDays.length < 7 && better(layout({ ...i, studyDays: [1, 2, 3, 4, 5, 6, 7] }).status);
  }

  return {
    days,
    fit: {
      status: l.status,
      studyDayCount: l.studyOffsets.length,
      missionsLeft: i.missions.length,
      mocksPlanned: l.mockOffsets.length,
      mocksWanted: Math.max(0, PLAN_MOCK_TARGET - i.mocksDone),
      learnFinishOffset,
      suggestMinutes,
      suggestEveryDay,
    },
  };
}
