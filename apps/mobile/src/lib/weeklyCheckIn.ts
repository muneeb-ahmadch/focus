import type { Band, PlanFit, PlanFitStatus, Readiness, StudyTask } from '@focus/engine';
import type { Db } from '@/db/adapter';
import { getMeta, setMeta } from '@/db/repo/meta';
import { getProfile } from '@/db/repo/profile';
import { getDue } from '@/db/repo/reviews';
import { getAllRouteStates } from '@/db/repo/routes';
import { ROUTES } from '@/content';
import { addDaysLocal, diffDaysLocal, localDayToDate } from '@/lib/clock';
import { buildToday, describeTask, fixLine, readDayLog, readPlanLog, writeDayLog } from '@/lib/studyPlan';

// Benny's weekly check-in: on Sunday it looks back at the week just ending; on the first open
// of a later day it looks back at last week, if that one was never seen.

export interface ReadinessLog {
  score: number | null;
  band: Band | null;
}

const READINESS_KEY = 'readiness_log';
const SEEN_KEY = 'checkin_seen';

export function logReadiness(db: Db, day: string, r: Readiness): void {
  writeDayLog<ReadinessLog>(db, READINESS_KEY, day, { score: r.score, band: r.band });
}

// Monday of the week the check-in looks back on
export function checkInWeek(today: string): { start: string; end: string } {
  const weekday = (localDayToDate(today).getDay() + 6) % 7; // Mon = 0
  const start = weekday === 6 ? addDaysLocal(today, -6) : addDaysLocal(today, -weekday - 7);
  return { start, end: addDaysLocal(start, 6) };
}

const BAND_NAME: Record<Band, string> = { low: 'Low', medium: 'Medium', high: 'High' };
const BAND_RANK: Record<Band, number> = { low: 0, medium: 1, high: 2 };

export function readinessLine(now: ReadinessLog, before: ReadinessLog | undefined, isPremium: boolean): string {
  if (now.score === null || now.band === null) {
    return 'Your readiness shows once you have answered a few more questions.';
  }
  if (isPremium) {
    if (!before || before.score === null) return `Your readiness is ${now.score}.`;
    const delta = now.score - before.score;
    if (delta > 0) return `Readiness up ${delta} point${delta === 1 ? '' : 's'} this week, to ${now.score}.`;
    if (delta < 0) return `Readiness down ${-delta} point${delta === -1 ? '' : 's'} this week, to ${now.score}.`;
    return `Readiness held steady at ${now.score} this week.`;
  }
  const name = BAND_NAME[now.band];
  if (!before || before.band === null) return `Your readiness is ${name}.`;
  const move = BAND_RANK[now.band] - BAND_RANK[before.band];
  if (move > 0) return `Readiness is up to ${name} this week, from ${BAND_NAME[before.band]}.`;
  if (move < 0) return `Readiness slipped to ${name} this week, from ${BAND_NAME[before.band]}.`;
  return `Readiness stayed ${name} this week.`;
}

// `status` null: test week, where the verdict no longer helps
export function planLine(planned: number, done: number, status: PlanFitStatus | null): string {
  if (planned === 0) return 'There were no study days planned this week.';
  const days = `${planned} planned day${planned === 1 ? '' : 's'}`;
  const did = done === planned ? `You did all ${days}.` : `You did ${done} of ${days}.`;
  if (status === null) return did;
  if (status === 'on_track') return `${did} ${done === planned ? "You're right on plan." : 'You are still on track for your test.'}`;
  if (status === 'tight') return `${did} The plan is tight now, so try not to miss a day.`;
  return `${did} The plan is short of time now.`;
}

export interface CheckIn {
  weekStart: string;
  readiness: string;
  plan: string;
  focus: string;
  focusTask?: StudyTask;
  // the focus is a change to the plan itself
  openPlan?: boolean;
}

export function buildCheckIn(db: Db, today: string, readiness: Readiness, isPremium: boolean): CheckIn | null {
  const profile = getProfile(db);
  if (!profile) return null;
  const { start, end } = checkInWeek(today);
  if ((getMeta(db, SEEN_KEY) ?? '') >= start) return null;
  // a week they barely had is no week to report on
  if (diffDaysLocal(profile.created_at.slice(0, 10), end) < 3) return null;
  const view = buildToday(db, today);
  if (!view || view.daysToTest <= 0) return null;

  const readings = readDayLog<ReadinessLog>(db, READINESS_KEY);
  const beforeDay = Object.keys(readings)
    .filter((d) => d <= start)
    .sort()
    .at(-1) ?? Object.keys(readings).filter((d) => d >= start && d < today).sort()[0];

  const log = readPlanLog(db);
  let planned = 0;
  let done = 0;
  for (let i = 0; i < 7; i++) {
    const day = addDaysLocal(start, i);
    const entry = log[day];
    if (!entry || entry.planned === 0) continue;
    // on Sunday the day is not over yet: it counts only once it is done
    if (day >= today && entry.done < entry.planned) continue;
    planned += 1;
    if (entry.done >= entry.planned) done += 1;
  }

  return {
    weekStart: start,
    readiness: readinessLine(
      { score: readiness.score, band: readiness.band },
      beforeDay ? readings[beforeDay] : undefined,
      isPremium,
    ),
    plan: planLine(planned, done, view.testWeek ? null : view.plan.fit.status),
    ...(view.testWeek
      ? { focus: "Keep it light. A short recap each day, early nights, and trust the work you've done." }
      : weeklyFocus(db, today, view.plan.fit, view.plan.days.filter((d) => d.offset < 7).flatMap((d) => d.tasks))),
  };
}

// the one thing that would help most this week
function weeklyFocus(
  db: Db,
  today: string,
  fit: PlanFit,
  week: StudyTask[],
): Pick<CheckIn, 'focus' | 'focusTask' | 'openPlan'> {
  // a plan that cannot fit is the first thing to fix; a week of extra lessons is no focus
  if (fit.status === 'short') return { focus: `Fix your plan.${fixLine(fit)}`, openPlan: true };
  const due = getDue(db, today).length;
  if (due >= 10) {
    return { focus: `Clear your ${due} reviews first. It's the quickest way to lift your readiness.`, focusTask: { kind: 'reviews' } };
  }
  const lessons = week.filter((x) => x.kind === 'mission');
  const first = lessons[0];
  if (first) {
    const info = describeTask(first, 0);
    const n = lessons.length;
    return {
      focus: `Get through ${n} lesson${n === 1 ? '' : 's'}, starting with ${info.title}${
        info.mission ? ` in ${info.mission.routeTitle}` : ''
      }.`,
      focusTask: first,
    };
  }
  const mocks = week.filter((x) => x.kind === 'mock').length;
  if (mocks > 0) {
    return {
      focus: `Sit ${mocks === 1 ? 'your mock test' : `your ${mocks} mock tests`}. It's the best check of where you are.`,
      focusTask: { kind: 'mock' },
    };
  }
  const weakest = getAllRouteStates(db)
    .filter((r) => r.total_missions > 0)
    .sort((a, b) => a.mastery - b.mastery)[0];
  if (weakest && weakest.mastery < 0.75) {
    const title = ROUTES.find((r) => r.routeId === weakest.route_id)?.title ?? 'your weakest route';
    return { focus: `Strengthen ${title}. It's your weakest route right now.` };
  }
  return { focus: 'Keep your reviews clear and stay steady. You are in good shape.' };
}

export function dismissCheckIn(db: Db, weekStart: string): void {
  setMeta(db, SEEN_KEY, weekStart);
}
