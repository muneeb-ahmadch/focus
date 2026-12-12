// Notification planning is deterministic and driven by the study plan.
// planNotifications(db, today) — in @/notifications/plan, a module with NO
// expo import — emits one entry per STUDY day in the 7-day horizon, never past
// the test date, never on a rest day, never for an empty day; the body names that
// day's exact tasks. The expo layer (scheduler.ts) is a thin map over this list.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ROUTES } from '@/content';
import type { Db } from '@/db/adapter';
import { migrate } from '@/db/migrations';
import { openTestDb } from '@/db/testing/adapter.node';
import { localDayToDate } from '@/lib/clock';
import { createProfile } from '@/db/repo/profile';
import { upsertMiss } from '@/db/repo/reviews';
import { planNotifications } from '@/notifications/plan';

vi.mock('@/flags', () => ({ MOCKS_ENABLED: true }));

// 2026-08-03 is a Monday (guarded below) — study-day maths stay readable.
const MON = '2026-08-03';

let db: Db;

beforeEach(() => {
  db = openTestDb();
  migrate(db);
});

function seedProfile(studyDays: number[], testDate: string): void {
  createProfile(db, { testDate, dailyMinutesTarget: 10, studyDays });
}

function seedIncompleteRoute(): void {
  db.run(
    `INSERT INTO route_state (route_id, mastery, completed_missions, total_missions)
     VALUES ('route-1', 0.5, 1, 5)`,
  );
}

function seedCompleteRoute(): void {
  db.run(
    `INSERT INTO route_state (route_id, mastery, completed_missions, total_missions)
     VALUES ('route-1', 0.9, 5, 5)`,
  );
}

function completeAllMissions(): void {
  for (const route of ROUTES) {
    for (const m of route.missions) {
      db.run(
        `INSERT INTO mission_state (mission_id, route_id, status, best_checkpoint_score, current_step_index)
         VALUES (?, ?, 'completed', 1, 0)`,
        [m.missionId, route.routeId],
      );
    }
  }
}

function seedDueReviews(count: number): void {
  for (let i = 0; i < count; i++) upsertMiss(db, `c.seed.${i}`, 'wrong', '2026-08-01');
}

it('anchor sanity: 2026-08-03 is a Monday', () => {
  expect(localDayToDate(MON).getDay()).toBe(1);
});

describe('study-day discipline', () => {
  it('emits only on study days within the 7-day horizon', () => {
    seedProfile([1, 3, 5], '2026-09-01');
    seedIncompleteRoute();
    const plan = planNotifications(db, MON);
    expect(plan.map((p) => p.day)).toEqual(['2026-08-03', '2026-08-05', '2026-08-07']);
  });

  it('never emits past the test date', () => {
    seedProfile([1, 2, 3, 4, 5, 6, 7], '2026-08-07');
    seedIncompleteRoute();
    const plan = planNotifications(db, MON);
    expect(plan.map((p) => p.day)).toEqual(['2026-08-03', '2026-08-04', '2026-08-05', '2026-08-06', '2026-08-07']);
  });

  it('a rest day stays silent even when reviews are due', () => {
    seedProfile([2], '2026-09-01'); // Tuesdays only
    seedIncompleteRoute();
    seedDueReviews(15);
    const plan = planNotifications(db, MON);
    expect(plan.map((p) => p.day)).toEqual(['2026-08-04']);
  });
});

describe('names the exact tasks', () => {
  it("today's reminder lists each task and the time it takes", () => {
    seedProfile([1, 2, 3, 4, 5, 6, 7], '2027-06-01');
    const plan = planNotifications(db, MON);
    expect(plan[0]).toEqual({ day: MON, body: 'Today: Mission 1.1, about 6 min' });
    expect(plan[1]!.body).toBe('Your plan: Mission 1.2, about 6 min');
    expect(plan[2]!.body).toBe('Your plan: your reviews + Mission 1.3, about 9 min');
  });

  it('due reviews are counted by name', () => {
    seedProfile([1, 2, 3, 4, 5, 6, 7], '2027-06-01');
    seedDueReviews(4);
    expect(planNotifications(db, MON)[0]!.body).toBe('Today: 4 reviews + Mission 1.1, about 9 min');
  });

  it("finished tasks drop out of today's reminder, and a finished day stays quiet", () => {
    seedProfile([1, 2, 3, 4, 5, 6, 7], '2027-06-01');
    seedDueReviews(1);
    expect(planNotifications(db, MON)[0]!.body).toBe('Today: 1 review + Mission 1.1, about 9 min');
    db.run(`UPDATE review_item SET status = 'cleared'`);
    expect(planNotifications(db, MON)[0]!.body).toBe('Today: Mission 1.1, about 6 min');
    db.run(
      `INSERT INTO mission_state (mission_id, route_id, status, best_checkpoint_score, current_step_index)
       VALUES ('r1-m1', 'route-1', 'completed', 1, 0)`,
    );
    expect(planNotifications(db, MON)[0]!.day).toBe('2026-08-04');
  });

  it('a mock day says so', () => {
    seedProfile([1, 2, 3, 4, 5, 6, 7], '2026-08-13');
    completeAllMissions();
    expect(planNotifications(db, MON).some((p) => /a mock test, about 60 min/.test(p.body))).toBe(true);
  });
});

describe('test week', () => {
  it('stays calm: nothing new, what to bring on the eve, a morning note on the day', () => {
    seedProfile([1, 2, 3, 4, 5, 6, 7], '2026-08-06');
    seedCompleteRoute();
    db.run(
      `INSERT INTO mission_state (mission_id, route_id, status, best_checkpoint_score, current_step_index)
       VALUES ('r1-m1', 'route-1', 'completed', 1, 0)`,
    );
    const plan = planNotifications(db, MON);
    expect(plan.map((p) => p.day)).toEqual(['2026-08-03', '2026-08-04', '2026-08-05', '2026-08-06']);
    expect(plan[0]!.body).toBe('Test in 3 days. Nothing new now: a light recap, about 10 min.');
    expect(plan[2]!.body).toBe(
      'Test tomorrow. Bring your photocard provisional licence and arrive early. Just a light recap today, about 10 min, then rest.',
    );
    expect(plan[3]).toEqual({
      day: '2026-08-06',
      hour: 8,
      body: "Test day. Bring your photocard provisional licence and arrive early. You've prepared for this.",
    });
    expect(plan.every((p) => !/Mission/.test(p.body))).toBe(true);
  });

  it('the eve-of-test note comes even on a rest day', () => {
    seedProfile([1], '2026-08-06'); // Mondays only; the eve is a Wednesday
    const plan = planNotifications(db, MON);
    expect(plan.find((p) => p.day === '2026-08-05')!.body).toBe(
      'Test tomorrow. Bring your photocard provisional licence and arrive early. Rest up tonight.',
    );
  });
});

describe('empty states', () => {
  it('a passed test date → no notifications', () => {
    seedProfile([1, 2, 3, 4, 5, 6, 7], '2026-08-01');
    expect(planNotifications(db, MON)).toEqual([]);
  });

  it('no profile → no notifications, no crash', () => {
    expect(planNotifications(db, MON)).toEqual([]);
  });
});
