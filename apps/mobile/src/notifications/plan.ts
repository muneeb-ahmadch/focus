import type { StudyTask } from '@focus/engine';
import type { Db } from '@/db/adapter';
import { countActiveDueOnOrBefore } from '@/db/repo/reviews';
import { addDaysLocal } from '@/lib/clock';
import { buildToday, describeTask, missionInfo } from '@/lib/studyPlan';

export interface PlannedNotification {
  day: string;
  body: string;
  // local hour to fire; the evening by default
  hour?: number;
}

export const BRING_LINE = 'Bring your photocard provisional licence and arrive early.';

function taskPhrase(task: StudyTask, dueReviews: number): string {
  switch (task.kind) {
    case 'mission': {
      const m = missionInfo(task.missionId);
      return m ? `Mission ${m.routeNumber}.${m.index + 1}` : 'a mission';
    }
    case 'reviews':
      return dueReviews > 0 ? `${dueReviews} review${dueReviews === 1 ? '' : 's'}` : 'your reviews';
    case 'drill':
      return 'a quick drill';
    case 'mock':
      return 'a mock test';
    case 'mock_fix':
      return `fixing ${task.count} mock mistake${task.count === 1 ? '' : 's'}`;
    case 'final':
      return 'a light recap';
  }
}

const minutesOf = (tasks: StudyTask[]) => tasks.reduce((sum, x) => sum + describeTask(x, 0).minutes, 0);

// One reminder per study day for the next week, naming that day's exact tasks from the study
// plan. Today counts only what is still left; a finished day stays quiet.
export function planNotifications(db: Db, today: string): PlannedNotification[] {
  const view = buildToday(db, today);
  if (!view || view.daysToTest < 0) return [];
  const out: PlannedNotification[] = [];

  for (const day of view.plan.days) {
    if (day.offset >= 7) break;
    const date = addDaysLocal(today, day.offset);
    const left = view.daysToTest - day.offset;

    if (day.type === 'test') {
      out.push({ day: date, hour: 8, body: `Test day. ${BRING_LINE} You've prepared for this.` });
      continue;
    }
    const tasks =
      day.offset === 0 ? view.tasks.filter((x) => !x.done).map((x) => x.task) : day.type === 'study' ? day.tasks : [];
    if (left === 1) {
      out.push({
        day: date,
        body:
          tasks.length > 0
            ? `Test tomorrow. ${BRING_LINE} Just a light recap today, about ${minutesOf(tasks)} min, then rest.`
            : `Test tomorrow. ${BRING_LINE} Rest up tonight.`,
      });
      continue;
    }
    if (tasks.length === 0) continue;
    const due = countActiveDueOnOrBefore(db, date);
    const what = `${tasks.map((x) => taskPhrase(x, due)).join(' + ')}, about ${minutesOf(tasks)} min`;
    out.push({
      day: date,
      body: day.testWeek ? `Test in ${left} days. Nothing new now: ${what}.` : `${day.offset === 0 ? 'Today' : 'Your plan'}: ${what}`,
    });
  }
  return out;
}
