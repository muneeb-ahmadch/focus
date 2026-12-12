// @vitest-environment jsdom
// Home's Today card: today's slice of the study plan, one Start button that opens the next
// task, ticks as tasks finish, honest warnings when time runs short, and replanning the moment
// the test date moves.
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ReactNode } from 'react';
import HomeScreen from '../../app/(tabs)/index';
import ProgressScreen from '../../app/(tabs)/progress';
import type { Db } from '@/db/adapter';
import { migrate } from '@/db/migrations';
import { openTestDb } from '@/db/testing/adapter.node';
import { getRouteManifest, MISSIONS, ROUTES } from '@/content';
import { addDaysLocal, toLocalDay } from '@/lib/clock';
import { createProfile, updateTestDate } from '@/db/repo/profile';
import { completeMission, ensureMissionRow, saveResume } from '@/db/repo/missions';
import { upsertMiss } from '@/db/repo/reviews';
import { syncRoutesFromContent } from '@/db/repo/routes';

const START_MS = 1_780_000_000_000;

const h = vi.hoisted(() => ({ db: null as unknown, nowMs: 0, push: vi.fn(), replace: vi.fn() }));

vi.mock('@/db', () => ({
  getDb: () => h.db as Db,
  initDb: async () => h.db as Db,
}));
vi.mock('expo-router', () => ({
  router: { replace: h.replace, back: () => {}, push: h.push },
  useLocalSearchParams: () => ({}),
  Stack: { Screen: () => null },
}));
vi.mock('@/lib/clock', async (importOriginal) => {
  const real = await importOriginal<typeof import('@/lib/clock')>();
  return {
    ...real,
    now: () => new Date(h.nowMs),
    todayLocal: () => real.toLocalDay(new Date(h.nowMs)),
  };
});
vi.mock('react-native-safe-area-context', () => ({
  SafeAreaView: ({ children }: { children?: ReactNode }) => <>{children}</>,
}));
vi.mock('@/notifications/scheduler', () => ({
  rescheduleAll: async () => {},
  requestPermissionOnce: async () => {},
}));
vi.mock('@/components/DevPanel', () => ({ DevPanel: () => null }));
vi.mock('@/flags', () => ({ MOCKS_ENABLED: true }));

const TODAY = toLocalDay(new Date(START_MS));

let db: Db;

beforeEach(() => {
  db = openTestDb();
  migrate(db);
  h.db = db;
  h.nowMs = START_MS;
  h.push.mockClear();
  h.replace.mockClear();
  syncRoutesFromContent(db, getRouteManifest());
});

afterEach(() => {
  cleanup();
});

function renderHome() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <HomeScreen />
    </QueryClientProvider>,
  );
}

const navJson = () => JSON.stringify(h.push.mock.calls) + JSON.stringify(h.replace.mock.calls);


function seedDueReviews(count: number): void {
  const yesterday = addDaysLocal(TODAY, -1);
  for (let i = 0; i < count; i++) upsertMiss(db, `c.seed.${i}`, 'wrong', yesterday);
}

const startButton = () => screen.getByRole('button', { name: /^(start|continue):/i });

function completeAll(except: string[] = []): void {
  for (const m of MISSIONS) {
    if (except.includes(m.missionId)) continue;
    const routeId = ROUTES.find((r) => r.missions.some((x) => x.missionId === m.missionId))!.routeId;
    ensureMissionRow(db, m.missionId, routeId);
    completeMission(db, m.missionId, 1);
  }
}

describe('Home Today card', () => {
  it('fresh user, test far out: today is the first mission, one Start button, no mock, no reviews', async () => {
    createProfile(db, { testDate: addDaysLocal(TODAY, 60), dailyMinutesTarget: 10 });
    renderHome();
    await screen.findByText('Today');
    expect(screen.queryByText(/mock test/i)).toBeNull();
    expect(screen.queryByText(/review/i)).toBeNull();
    screen.getByText(/about 6 min/i);
    expect(screen.queryByText(/not enough time|tight/i)).toBeNull();

    fireEvent.click(startButton());
    expect(navJson()).toContain('/player');
    expect(navJson()).toContain('r1-m1');
  });

  it('due reviews come first and Start opens one review session', async () => {
    createProfile(db, { testDate: addDaysLocal(TODAY, 60), dailyMinutesTarget: 10 });
    seedDueReviews(12);
    renderHome();
    await screen.findByText('Today');
    expect(startButton().textContent).toMatch(/clear 12 reviews/i);

    fireEvent.click(startButton());
    expect(navJson()).toContain('/player');
    expect(navJson()).not.toContain('/review-queue');
  });

  it('a half-finished mission comes first and Start says Continue', async () => {
    createProfile(db, { testDate: addDaysLocal(TODAY, 60), dailyMinutesTarget: 10 });
    seedDueReviews(3);
    ensureMissionRow(db, 'r1-m2', 'route-1');
    saveResume(db, 'r1-m2', 3, '{"v":1}');
    renderHome();
    await screen.findByText('Today');
    expect(startButton().textContent).toMatch(/^continue:/i);

    fireEvent.click(startButton());
    expect(navJson()).toContain('r1-m2');
  });

  it('finishing a task ticks it off without pulling more work forward', async () => {
    createProfile(db, { testDate: addDaysLocal(TODAY, 60), dailyMinutesTarget: 10 });
    const first = renderHome();
    await screen.findByText('Today');
    first.unmount();

    ensureMissionRow(db, 'r1-m1', 'route-1');
    completeMission(db, 'r1-m1', 1);
    renderHome();
    await screen.findByText(/all done for today/i);
    screen.getByText('Done');
    expect(screen.queryByRole('button', { name: /^(start|continue):/i })).toBeNull();
    // what's next is visible, and can be started early
    screen.getByText(/^tomorrow:/i);
    fireEvent.click(screen.getByRole('button', { name: /get ahead now/i }));
    expect(navJson()).toContain('r1-m2');
  });

  it('with the lessons done and the test close, today is a mock test routed to /mock', async () => {
    completeAll();
    // the last three days are a calm test week, so the mocks land just before it
    createProfile(db, { testDate: addDaysLocal(TODAY, 5), dailyMinutesTarget: 10 });
    renderHome();
    await screen.findByText('Today');
    expect(startButton().textContent).toMatch(/mock test/i);
    fireEvent.click(startButton());
    expect(navJson()).toContain('/mock');
  });

  it('moving the test date closer replans and warns honestly', async () => {
    createProfile(db, { testDate: addDaysLocal(TODAY, 60), dailyMinutesTarget: 10 });
    const first = renderHome();
    await screen.findByText('Today');
    expect(screen.queryByText(/not enough time/i)).toBeNull();
    first.unmount();

    updateTestDate(db, addDaysLocal(TODAY, 5));
    renderHome();
    await screen.findByText(/not enough time yet/i);
    fireEvent.click(screen.getByRole('button', { name: /not enough time yet/i }));
    expect(navJson()).toContain('/plan');
  });

  it('a rest day says so and shows what comes next', async () => {
    const weekday = ((new Date(START_MS).getDay() + 6) % 7) + 1;
    const studyDays = [1, 2, 3, 4, 5, 6, 7].filter((d) => d !== weekday);
    createProfile(db, { testDate: addDaysLocal(TODAY, 60), dailyMinutesTarget: 10, studyDays });
    renderHome();
    await screen.findByText(/rest day/i);
    expect(screen.queryByRole('button', { name: /^(start|continue):/i })).toBeNull();
    screen.getByText(/^tomorrow:/i);
  });

  it('links to the full plan', async () => {
    createProfile(db, { testDate: addDaysLocal(TODAY, 60), dailyMinutesTarget: 10 });
    renderHome();
    await screen.findByText('Today');
    fireEvent.click(screen.getByRole('button', { name: /see your full plan/i }));
    expect(navJson()).toContain('/plan');
  });
});

describe('test countdown copy (Home + Progress)', () => {
  function renderProgress() {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    return render(
      <QueryClientProvider client={client}>
        <ProgressScreen />
      </QueryClientProvider>,
    );
  }

  it('a past test date never renders a negative count — it says the date has passed', async () => {
    createProfile(db, { testDate: addDaysLocal(TODAY, -3), dailyMinutesTarget: 10 });
    renderHome();
    await screen.findByText('Today');
    expect(screen.getAllByText(/test date has passed/i).length).toBeGreaterThan(0);
    expect(screen.queryByText(/-\d+ day/)).toBeNull();
  });

  it('test today and test tomorrow read as words, not numbers', async () => {
    createProfile(db, { testDate: TODAY, dailyMinutesTarget: 10 });
    const first = renderHome();
    await screen.findByText(/your test is today/i);
    expect(screen.queryByText(/in 0 days/i)).toBeNull();
    first.unmount();

    updateTestDate(db, addDaysLocal(TODAY, 1));
    renderHome();
    await screen.findByText(/your test is tomorrow/i);
    expect(screen.queryByText(/in 1 day/i)).toBeNull();
  });

  it('Progress renders the same guarded copy for a past date', async () => {
    createProfile(db, { testDate: addDaysLocal(TODAY, -3), dailyMinutesTarget: 10 });
    renderProgress();
    await screen.findByText(/test date has passed/i);
    expect(screen.queryByText(/-\d+ day/)).toBeNull();
  });
});
