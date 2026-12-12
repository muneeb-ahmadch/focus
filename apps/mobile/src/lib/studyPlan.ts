import { buildStudyPlan, mockFixMinutes, TEST_WEEK_DAYS, type PlanFit, type StudyPlan, type StudyTask } from '@focus/engine';
import { getRouteMissions, ROUTES } from '@/content';
import type { Db } from '@/db/adapter';
import { getMeta, setMeta } from '@/db/repo/meta';
import { getMissionState, getResumableMission } from '@/db/repo/missions';
import { countMocksTaken } from '@/db/repo/premium';
import { getProfile } from '@/db/repo/profile';
import { getDue } from '@/db/repo/reviews';
import { addDaysLocal, diffDaysLocal, formatHumanDay, localDayToDate, todayLocal } from '@/lib/clock';
import { quickDrillAvailable } from '@/lib/quickDrill';

export interface MissionInfo {
  missionId: string;
  routeId: string;
  routeTitle: string;
  routeNumber: number; // 1-based, in route order
  index: number; // 0-based within its route
  title: string;
}

const MISSION_INFO = new Map<string, MissionInfo>();
ROUTES.forEach((route, r) =>
  route.missions.forEach((m, index) =>
    MISSION_INFO.set(m.missionId, {
      missionId: m.missionId,
      routeId: route.routeId,
      routeTitle: route.title,
      routeNumber: r + 1,
      index,
      title: m.title,
    }),
  ),
);

export function missionInfo(missionId: string): MissionInfo | undefined {
  return MISSION_INFO.get(missionId);
}

const isoWeekday = (day: string) => {
  const js = localDayToDate(day).getDay();
  return js === 0 ? 7 : js;
};

// teaching order: the mission already under way first, then every unfinished one, route by route
export function missionsLeft(db: Db): string[] {
  const resume = getResumableMission(db)?.mission_id;
  const rest = ROUTES.flatMap((r) => getRouteMissions(r.routeId))
    .map((m) => m.missionId)
    .filter((id) => id !== resume && getMissionState(db, id)?.status !== 'completed');
  return resume ? [resume, ...rest] : rest;
}

// ---- mock mistakes --------------------------------------------------------------------------

// The concepts missed in the last real mock lead the next study day. Once a day's list has
// taken them they are spent; whatever is missed again later is ordinary review.
interface MockCarryover {
  day: string; // the first day they can lead
  conceptIds: string[];
  takenOn?: string;
}

const CARRY_KEY = 'mock_carryover';

function readCarryover(db: Db): MockCarryover | null {
  try {
    const raw = getMeta(db, CARRY_KEY);
    return raw ? (JSON.parse(raw) as MockCarryover) : null;
  } catch {
    return null;
  }
}

export function recordMockMistakes(db: Db, mockDay: string, conceptIds: string[]): void {
  setMeta(db, CARRY_KEY, JSON.stringify({ day: addDaysLocal(mockDay, 1), conceptIds }));
}

export function mockMistakesDue(db: Db, day: string): string[] {
  const carry = readCarryover(db);
  if (!carry || diffDaysLocal(carry.day, day) < 0) return [];
  if (carry.takenOn && carry.takenOn !== day) return [];
  const due = new Set(getDue(db, day).map((r) => r.concept_id));
  return carry.conceptIds.filter((id) => due.has(id));
}

function takeMockMistakes(db: Db, day: string): void {
  const carry = readCarryover(db);
  if (carry && !carry.takenOn) setMeta(db, CARRY_KEY, JSON.stringify({ ...carry, takenOn: day }));
}

export interface PlanSettings {
  testDate: string;
  minutesPerDay: number;
  studyDays: number[];
}

// `assumeDone`: missions already given to an earlier day, so a later day never repeats them
export function planFor(
  db: Db,
  settings: PlanSettings,
  today = todayLocal(),
  assumeDone: ReadonlySet<string> = new Set(),
): StudyPlan {
  const mockMistakes = mockMistakesDue(db, today).length;
  return buildStudyPlan({
    daysToTest: diffDaysLocal(today, settings.testDate),
    todayWeekday: isoWeekday(today),
    studyDays: settings.studyDays,
    minutesPerDay: settings.minutesPerDay,
    missions: missionsLeft(db).filter((id) => !assumeDone.has(id)),
    dueReviews: getDue(db, today).length - mockMistakes,
    mocksDone: countMocksTaken(db),
    quickDrillAvailable: quickDrillAvailable(db),
    mockMistakes,
    calmTestWeek: someMissionDone(db),
  });
}

function someMissionDone(db: Db): boolean {
  return db.get<{ n: number }>(`SELECT COUNT(*) AS n FROM mission_state WHERE status = 'completed'`)!.n > 0;
}

export function profileSettings(db: Db): PlanSettings | null {
  const p = getProfile(db);
  if (!p) return null;
  return {
    testDate: p.test_date,
    minutesPerDay: p.daily_minutes_target,
    studyDays: JSON.parse(p.study_days_json) as number[],
  };
}

export function currentPlan(db: Db): StudyPlan | null {
  const s = profileSettings(db);
  return s ? planFor(db, s) : null;
}

// ---- today ----------------------------------------------------------------------------------

// Today's list is fixed the first time it is shown, so finishing a task ticks it off instead of
// pulling tomorrow's work forward. It is rebuilt the next day, or when the schedule changes.
interface TodaySnapshot {
  day: string;
  settings: string;
  tasks: StudyTask[];
  mocksAt: number;
  drillsAt: number;
}

const TODAY_KEY = 'study_plan_today';

const settingsKey = (s: PlanSettings) => `${s.testDate}|${s.minutesPerDay}|${s.studyDays.join(',')}`;

function drillsDone(db: Db): number {
  return (
    db.get<{ n: number }>(
      `SELECT COUNT(*) AS n FROM attempt WHERE attempt_type = 'drill' AND status = 'submitted'`,
    )?.n ?? 0
  );
}

export interface TodayTask {
  task: StudyTask;
  done: boolean;
  title: string;
  detail: string;
  minutes: number;
  mission?: MissionInfo;
}

export interface TodayView {
  plan: StudyPlan;
  tasks: TodayTask[];
  // the first unfinished task, which the one Start button opens
  next: TodayTask | null;
  // the next study day after today and what it holds, for rest days and finished days
  upcoming: { label: string; tasks: TodayTask[] } | null;
  daysToTest: number;
  // one of the last days before the test: nothing new, calm copy
  testWeek: boolean;
}

export function describeTask(task: StudyTask, dueCount: number): Omit<TodayTask, 'done'> {
  switch (task.kind) {
    case 'mission': {
      const m = missionInfo(task.missionId);
      return {
        task,
        mission: m,
        title: m ? m.title : 'Mission',
        detail: m ? `${m.routeTitle} · Mission ${m.index + 1}` : '',
        minutes: 6,
      };
    }
    case 'reviews':
      return {
        task,
        title: dueCount > 0 ? `Clear ${dueCount} review${dueCount === 1 ? '' : 's'}` : 'Clear your reviews',
        detail: 'Questions you missed earlier',
        minutes: 3,
      };
    case 'drill':
      return { task, title: 'Quick drill', detail: 'Mixed questions from earlier missions', minutes: 3 };
    case 'mock':
      return { task, title: 'Mock test', detail: '50 questions, 57 minutes, like the real test', minutes: 60 };
    case 'mock_fix':
      return {
        task,
        title: `Fix ${task.count} mock mistake${task.count === 1 ? '' : 's'}`,
        detail: 'What you got wrong in your mock test',
        minutes: mockFixMinutes(task.count),
      };
    case 'final':
      return { task, title: 'Light recap', detail: 'Reviews and a mixed drill. Nothing new today', minutes: 10 };
  }
}

export function relativeDayLabel(today: string, day: string): string {
  const diff = diffDaysLocal(today, day);
  if (diff === 0) return 'Today';
  if (diff === 1) return 'Tomorrow';
  return formatHumanDay(day);
}

export function buildToday(db: Db, today = todayLocal()): TodayView | null {
  const settings = profileSettings(db);
  if (!settings) return null;
  const plan = planFor(db, settings, today);
  const key = settingsKey(settings);

  let snap: TodaySnapshot | null = null;
  try {
    const raw = getMeta(db, TODAY_KEY);
    snap = raw ? (JSON.parse(raw) as TodaySnapshot) : null;
  } catch {
    snap = null;
  }
  if (!snap || snap.day !== today || snap.settings !== key) {
    const first = plan.days[0];
    const tasks = first?.type === 'study' ? [...first.tasks] : [];
    // a half-finished mission goes first: pick up exactly where you stopped
    const resume = getResumableMission(db)?.mission_id;
    const at = tasks.findIndex((x) => x.kind === 'mission' && x.missionId === resume);
    if (at > 0) tasks.unshift(...tasks.splice(at, 1));
    snap = {
      day: today,
      settings: key,
      tasks,
      mocksAt: countMocksTaken(db),
      drillsAt: drillsDone(db),
    };
    setMeta(db, TODAY_KEY, JSON.stringify(snap));
    if (tasks.some((x) => x.kind === 'mock_fix')) takeMockMistakes(db, today);
  }

  const due = getDue(db, today).length;
  const isDone = (task: StudyTask): boolean => {
    switch (task.kind) {
      case 'mission':
        return getMissionState(db, task.missionId)?.status === 'completed';
      case 'reviews':
        return due === 0;
      case 'drill':
        return drillsDone(db) > snap.drillsAt;
      case 'mock':
        return countMocksTaken(db) > snap.mocksAt;
      case 'mock_fix':
        return mockMistakesDue(db, today).length === 0;
      case 'final':
        return due === 0 && (drillsDone(db) > snap.drillsAt || !quickDrillAvailable(db));
    }
  };
  const reviewsShown = due - mockMistakesDue(db, today).length;
  const tasks = snap.tasks.map((task) => ({ ...describeTask(task, reviewsShown), done: isDone(task) }));
  const next = tasks.find((t) => !t.done) ?? null;
  logPlanDay(db, today, tasks.length, tasks.filter((x) => x.done).length);

  // Today is fixed by the snapshot; from tomorrow on, plan afresh from what is actually left,
  // so finishing today's work never shifts what tomorrow holds.
  const daysToTest = diffDaysLocal(today, settings.testDate);
  let shown: StudyPlan = plan;
  if (daysToTest > 0) {
    const todays = new Set(snap.tasks.flatMap((x) => (x.kind === 'mission' ? [x.missionId] : [])));
    const later = planFor(db, settings, addDaysLocal(today, 1), todays);
    const first = plan.days[0]!;
    shown = {
      fit: plan.fit,
      days: [
        {
          ...first,
          type: snap.tasks.length > 0 ? 'study' : first.type,
          tasks: snap.tasks,
          minutes: snap.tasks.reduce((sum, x) => sum + describeTask(x, 0).minutes, 0),
        },
        ...later.days.map((d) => ({ ...d, offset: d.offset + 1 })),
      ],
    };
  }

  const nextStudy = shown.days.find((d) => d.offset > 0 && d.type === 'study');
  const upcoming = nextStudy
    ? {
        label: relativeDayLabel(today, addDaysLocal(today, nextStudy.offset)),
        tasks: nextStudy.tasks.map((task) => ({ ...describeTask(task, 0), done: false })),
      }
    : null;

  const testWeek = daysToTest >= 1 && daysToTest <= TEST_WEEK_DAYS;
  return { plan: shown, tasks, next, upcoming, daysToTest, testWeek };
}

// ---- history, for the weekly check-in --------------------------------------------------------

export interface PlanDayLog {
  planned: number;
  done: number;
}

const LOG_KEY = 'study_plan_log';
const LOG_DAYS = 28;

export function readDayLog<T>(db: Db, key: string): Record<string, T> {
  try {
    const raw = getMeta(db, key);
    return raw ? (JSON.parse(raw) as Record<string, T>) : {};
  } catch {
    return {};
  }
}

export function writeDayLog<T>(db: Db, key: string, day: string, entry: T): void {
  const log = readDayLog<T>(db, key);
  if (JSON.stringify(log[day]) === JSON.stringify(entry)) return;
  log[day] = entry;
  const kept = Object.keys(log)
    .filter((d) => diffDaysLocal(d, day) < LOG_DAYS)
    .sort();
  setMeta(db, key, JSON.stringify(Object.fromEntries(kept.map((d) => [d, log[d]]))));
}

function logPlanDay(db: Db, day: string, planned: number, done: number): void {
  writeDayLog<PlanDayLog>(db, LOG_KEY, day, { planned, done });
}

export const readPlanLog = (db: Db) => readDayLog<PlanDayLog>(db, LOG_KEY);

// ---- next up --------------------------------------------------------------------------------

export type NextUp =
  | { kind: 'today'; task: TodayTask }
  | { kind: 'tomorrow'; label: string; tasks: TodayTask[] }
  | { kind: 'done' };

// what the plan wants next, for the end of a mission, drill or mock
export function nextUp(db: Db): NextUp | null {
  const view = buildToday(db);
  if (!view) return null;
  if (view.next) return { kind: 'today', task: view.next };
  if (view.upcoming && view.upcoming.tasks.length > 0) return { kind: 'tomorrow', ...view.upcoming };
  return { kind: 'done' };
}

// ---- insight --------------------------------------------------------------------------------

export interface PlanInsight {
  tone: 'good' | 'warn' | 'bad';
  title: string;
  body: string;
}

export const shortDay = (day: string) => {
  const d = localDayToDate(day);
  const weekday = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][d.getDay()];
  const month = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][d.getMonth()];
  return `${weekday} ${d.getDate()} ${month}`;
};

export function planInsight(fit: PlanFit, daysToTest: number, today = todayLocal()): PlanInsight {
  if (daysToTest < 0) {
    return { tone: 'bad', title: 'Your test date has passed', body: 'Set your new test date and Focus will plan again.' };
  }
  if (daysToTest === 0) {
    return { tone: 'good', title: 'Test day', body: "Good luck today. You've prepared for this." };
  }
  if (daysToTest >= 1 && daysToTest <= TEST_WEEK_DAYS) {
    return {
      tone: 'good',
      title: 'Test week',
      body:
        'Nothing new from here, just light recaps to keep it fresh. Rest counts as much as revision now.' +
        (fit.status === 'short' ? ' If you feel far from ready, you can still move your test date.' : ''),
    };
  }
  if (fit.studyDayCount === 0) {
    return {
      tone: 'bad',
      title: 'No study days before your test',
      body: 'Pick more study days, or move your test date, so there is time to prepare.',
    };
  }
  const finish = fit.learnFinishOffset !== null ? shortDay(addDaysLocal(today, fit.learnFinishOffset)) : null;
  const mocks = fit.mocksPlanned === 0 ? '' : ` then ${fit.mocksPlanned} mock test${fit.mocksPlanned === 1 ? '' : 's'}`;
  if (fit.status === 'on_track') {
    return {
      tone: 'good',
      title: "You're on track",
      body:
        fit.missionsLeft === 0
          ? `Every lesson is done. Your plan now is reviews${mocks || ' and recaps'} before the test.`
          : `You'll finish all ${fit.missionsLeft} lessons by ${finish},${mocks || ' with time to spare'} before your test.`,
    };
  }
  const fix = fixLine(fit);
  if (fit.status === 'tight') {
    return {
      tone: 'warn',
      title: "It's tight",
      body:
        fit.mocksPlanned < fit.mocksWanted
          ? `You'd finish the lessons by ${finish}, leaving room for only ${fit.mocksPlanned} mock test${fit.mocksPlanned === 1 ? '' : 's'} before the test.${fix}`
          : `You'd finish the lessons by ${finish} with no spare days, so one missed day puts you behind.${fix}`,
    };
  }
  return {
    tone: 'bad',
    title: 'Not enough time yet',
    body: `At this pace the ${fit.missionsLeft} lessons won't all fit before your test, so some days have an extra lesson.${fix}`,
  };
}

export function fixLine(fit: PlanFit): string {
  if (fit.suggestMinutes !== null) return ` ${fit.suggestMinutes} minutes a day would fix it.`;
  if (fit.suggestEveryDay) return ' Studying every day would fix it.';
  return ' A later test date would give you the time you need.';
}
