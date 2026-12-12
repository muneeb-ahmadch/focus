// @vitest-environment jsdom
// The plan as a learning partner: every finished session points at what's next, yesterday's
// mock mistakes lead the next study day, Benny checks in once a week, and the last three days
// before the test are calm, light and new-lesson free.
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import HomeScreen from '../../app/(tabs)/index';
import MissionCompleteRoute from '../../app/mission-complete';
import MockResultsScreen from '../../app/mock/results';
import { getRouteManifest, ROUTES } from '@/content';
import type { Db } from '@/db/adapter';
import { migrate } from '@/db/migrations';
import { completeMission, ensureMissionRow } from '@/db/repo/missions';
import { createProfile } from '@/db/repo/profile';
import { applyGrade, getDue } from '@/db/repo/reviews';
import { syncRoutesFromContent } from '@/db/repo/routes';
import { openTestDb } from '@/db/testing/adapter.node';
import { addDaysLocal, toLocalDay } from '@/lib/clock';
import { getMockPool } from '@/lib/mockPool';
import { buildToday } from '@/lib/studyPlan';
import { planLine, readinessLine } from '@/lib/weeklyCheckIn';
import { useMockStore } from '@/stores/mockStore';
import { usePlayerStore } from '@/stores/playerStore';

const START_MS = 1_780_000_000_000; // a Thursday
const DAY_MS = 86_400_000;
const TODAY = toLocalDay(new Date(START_MS));

const h = vi.hoisted(() => ({ db: null as unknown, nowMs: 0, push: vi.fn(), replace: vi.fn() }));

vi.mock('@/db', () => ({ getDb: () => h.db as Db, initDb: async () => h.db as Db }));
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
vi.mock('@/notifications/scheduler', () => ({ rescheduleAll: async () => {}, requestPermissionOnce: async () => {} }));
vi.mock('@/components/DevPanel', () => ({ DevPanel: () => null }));
vi.mock('@/lib/premiumOffer', () => ({ openAutoOffer: () => () => {} }));
vi.mock('@/flags', async (importOriginal) => ({ ...(await importOriginal<typeof import('@/flags')>()), MOCKS_ENABLED: true }));

let db: Db;

beforeEach(() => {
  db = openTestDb();
  migrate(db);
  syncRoutesFromContent(db, getRouteManifest());
  h.db = db;
  h.nowMs = START_MS;
  h.push.mockClear();
  h.replace.mockClear();
  useMockStore.setState(useMockStore.getInitialState());
  usePlayerStore.setState(usePlayerStore.getInitialState());
});

afterEach(cleanup);

const R1 = ROUTES[0]!;
const missionAt = (i: number) => R1.missions[i]!.missionId;
const today = () => toLocalDay(new Date(h.nowMs));
const goToDay = (offset: number) => {
  h.nowMs = START_MS + offset * DAY_MS;
};
const navJson = () => JSON.stringify(h.push.mock.calls) + JSON.stringify(h.replace.mock.calls);

function complete(missionId: string) {
  ensureMissionRow(db, missionId, R1.routeId);
  completeMission(db, missionId, 1);
}

function renderWithQuery(node: ReactNode) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={client}>{node}</QueryClientProvider>);
}

describe('next up after a session', () => {
  it('mission complete names the next unfinished task and opens it in place', () => {
    createProfile(db, { testDate: addDaysLocal(TODAY, 120), dailyMinutesTarget: 15 }); // two lessons a day
    buildToday(db);
    complete(missionAt(0));
    render(<MissionCompleteRoute />);
    screen.getByText('Next up');
    screen.getByText(R1.missions[1]!.title);
    fireEvent.click(screen.getByRole('button', { name: 'Start next' }));
    expect(h.replace).toHaveBeenCalledWith({ pathname: '/player', params: { mode: 'mission', missionId: missionAt(1) } });
    expect(h.push).not.toHaveBeenCalled();
  });

  it("with today's plan done, it previews tomorrow instead", () => {
    createProfile(db, { testDate: addDaysLocal(TODAY, 120), dailyMinutesTarget: 15 });
    buildToday(db);
    complete(missionAt(0));
    complete(missionAt(1));
    render(<MissionCompleteRoute />);
    screen.getByText("That's today's plan done.");
    screen.getByText(new RegExp(`^Tomorrow: .*${R1.missions[2]!.title}`));
    expect(screen.queryByRole('button', { name: 'Start next' })).toBeNull();
  });

  it('mock results point at the rest of today, and starting it closes the mock', () => {
    createProfile(db, { testDate: addDaysLocal(TODAY, 120), dailyMinutesTarget: 10 });
    useMockStore.getState().startMock();
    useMockStore.getState().requestSubmit();
    useMockStore.getState().confirmSubmit();
    render(<MockResultsScreen />);
    screen.getByText('Next up');
    fireEvent.click(screen.getByRole('button', { name: 'Start next' }));
    expect(useMockStore.getState().phase).toBe('idle');
    expect(navJson()).toContain(missionAt(0));
  });
});

describe("yesterday's mock mistakes lead the next study day", () => {
  function sitMockWithMistakes(n: number): string[] {
    const { questionById } = getMockPool();
    useMockStore.getState().startMock();
    const paper = useMockStore.getState().paper!;
    for (const id of paper.questionIds.slice(0, n)) {
      const wrong = questionById.get(id)!.options.find((o) => !o.correct)!;
      useMockStore.getState().answer(id, wrong.id);
    }
    useMockStore.getState().requestSubmit();
    useMockStore.getState().confirmSubmit();
    const missed = useMockStore.getState().savedConceptIds;
    useMockStore.getState().discard();
    return missed;
  }

  it('the wrong answers become the first task tomorrow, and Start drills exactly those', async () => {
    createProfile(db, { testDate: addDaysLocal(TODAY, 120), dailyMinutesTarget: 10 });
    complete(missionAt(0));
    buildToday(db);
    const missed = sitMockWithMistakes(4);
    expect(missed.length).toBeGreaterThan(0);
    // today's list stays as it was
    expect(buildToday(db)!.tasks.some((x) => x.task.kind === 'mock_fix')).toBe(false);
    expect(buildToday(db)!.upcoming!.tasks[0]!.title).toBe(
      `Fix ${missed.length} mock mistake${missed.length === 1 ? '' : 's'}`,
    );

    goToDay(1);
    renderWithQuery(<HomeScreen />);
    await screen.findByText('Today');
    const start = screen.getByRole('button', { name: /^start:/i });
    expect(start.textContent).toMatch(/fix \d+ mock mistake/i);
    fireEvent.click(start);
    expect(navJson()).toContain('/player');
    const queued = usePlayerStore.getState().queue.map((c) => (c.kind === 'drill-q' ? c.conceptId : ''));
    expect(new Set(queued)).toEqual(new Set(missed));
  });

  it('fixing them ticks the task off, and they lead one day only', () => {
    createProfile(db, { testDate: addDaysLocal(TODAY, 120), dailyMinutesTarget: 10 });
    complete(missionAt(0));
    const missed = sitMockWithMistakes(3);

    goToDay(1);
    const view = buildToday(db)!;
    expect(view.tasks[0]!.task.kind).toBe('mock_fix');
    // missed again: back as ordinary review the next day, not a second mock fix
    for (const c of missed) applyGrade(db, c, 'wrong', today());
    expect(buildToday(db)!.tasks[0]!.done).toBe(true);

    goToDay(2);
    expect(getDue(db, today()).length).toBe(missed.length);
    const next = buildToday(db)!;
    expect(next.tasks.some((x) => x.task.kind === 'mock_fix')).toBe(false);
    expect(next.tasks[0]!.task.kind).toBe('reviews');
  });

  it('a rest day keeps them for the next study day', () => {
    // Thursday mock; Friday is a rest day; Saturday studies
    createProfile(db, { testDate: addDaysLocal(TODAY, 120), dailyMinutesTarget: 10, studyDays: [4, 6] });
    complete(missionAt(0));
    sitMockWithMistakes(3);
    goToDay(1);
    expect(buildToday(db)!.tasks).toEqual([]);
    goToDay(2);
    expect(buildToday(db)!.tasks[0]!.task.kind).toBe('mock_fix');
  });
});

describe("Benny's weekly check-in", () => {
  // the profile is created on Thursday; Sunday is three days later
  function studyWeek() {
    createProfile(db, { testDate: addDaysLocal(TODAY, 120), dailyMinutesTarget: 10 });
    buildToday(db); // Thu: done
    complete(missionAt(0));
    buildToday(db);
    goToDay(1); // Fri: missed
    buildToday(db);
    goToDay(2); // Sat: the lesson, but not the drill before it, so the day is not done
    buildToday(db);
    complete(missionAt(1));
    buildToday(db);
  }

  it('on Sunday it reports readiness, the week against the plan, and one focus', async () => {
    studyWeek();
    goToDay(3);
    renderWithQuery(<HomeScreen />);
    await screen.findByText('Weekly check-in');
    screen.getByText(/readiness shows once you have answered a few more questions/i);
    screen.getByText('You did 1 of 3 planned days. You are still on track for your test.');
    screen.getByText(/^This week: Get through \d+ lessons, starting with /);

    fireEvent.click(screen.getByRole('button', { name: 'Start now' }));
    expect(navJson()).toContain(missionAt(2));
  });

  it('"Got it" puts it away for the week; the next week brings a new one', async () => {
    studyWeek();
    goToDay(3);
    const first = renderWithQuery(<HomeScreen />);
    await screen.findByText('Weekly check-in');
    fireEvent.click(screen.getByRole('button', { name: 'Got it' }));
    first.unmount();

    goToDay(4); // Monday: last week was seen
    const monday = renderWithQuery(<HomeScreen />);
    await screen.findByText('Today');
    expect(screen.queryByText('Weekly check-in')).toBeNull();
    monday.unmount();

    goToDay(10); // next Sunday
    renderWithQuery(<HomeScreen />);
    await screen.findByText('Weekly check-in');
  });

  it("a missed Sunday shows last week's check-in on the first open after it", async () => {
    studyWeek();
    goToDay(5); // Tuesday
    renderWithQuery(<HomeScreen />);
    await screen.findByText('Weekly check-in');
    screen.getByText(/^You did 1 of 3 planned days/);
  });

  it('a plan short of time makes the fix the focus, one tap from the plan', async () => {
    createProfile(db, { testDate: addDaysLocal(TODAY, 20), dailyMinutesTarget: 10 });
    goToDay(3);
    renderWithQuery(<HomeScreen />);
    await screen.findByText('Weekly check-in');
    screen.getByText(/^This week: Fix your plan\. \d+ minutes a day would fix it\.$/);
    fireEvent.click(screen.getByRole('button', { name: 'See your plan' }));
    expect(h.push).toHaveBeenCalledWith('/plan');
  });

  it('a brand-new learner gets no check-in', async () => {
    goToDay(3); // Sunday
    createProfile(db, { testDate: addDaysLocal(TODAY, 120), dailyMinutesTarget: 10 });
    renderWithQuery(<HomeScreen />);
    await screen.findByText('Today');
    expect(screen.queryByText('Weekly check-in')).toBeNull();
  });

  it('readiness reads as a band for free learners and as points for premium', () => {
    const before = { score: 40, band: 'low' as const };
    const now = { score: 58, band: 'medium' as const };
    expect(readinessLine(now, before, false)).toBe('Readiness is up to Medium this week, from Low.');
    expect(readinessLine(now, before, true)).toBe('Readiness up 18 points this week, to 58.');
    expect(readinessLine(before, now, false)).toBe('Readiness slipped to Low this week, from Medium.');
    expect(readinessLine(now, now, true)).toBe('Readiness held steady at 58 this week.');
    expect(readinessLine(now, undefined, false)).toBe('Your readiness is Medium.');
    expect(planLine(3, 2, null)).toBe('You did 2 of 3 planned days.');
    expect(planLine(4, 4, 'on_track')).toBe("You did all 4 planned days. You're right on plan.");
    expect(planLine(4, 1, 'short')).toBe('You did 1 of 4 planned days. The plan is short of time now.');
  });
});

describe('test week', () => {
  it('the last three days hold no new lessons, just a light recap, in calm words', async () => {
    complete(missionAt(0));
    createProfile(db, { testDate: addDaysLocal(TODAY, 3), dailyMinutesTarget: 10 });
    renderWithQuery(<HomeScreen />);
    await screen.findByText('Today');
    screen.getByText('Test week. Nothing new now, just light recaps. Rest counts too.');
    screen.getByText('Light recap');
    expect(screen.queryByText(new RegExp(R1.missions[1]!.title))).toBeNull();
    expect(screen.queryByText(/not enough time|tight/i)).toBeNull();
    expect(screen.queryByText('What to bring tomorrow')).toBeNull();
  });

  it("Benny's check-in stays calm in test week", async () => {
    goToDay(-4); // created the Sunday before last
    createProfile(db, { testDate: addDaysLocal(TODAY, 4), dailyMinutesTarget: 10 });
    complete(missionAt(0));
    goToDay(3); // Sunday; the test is on Monday
    renderWithQuery(<HomeScreen />);
    await screen.findByText('Weekly check-in');
    screen.getByText(/^This week: Keep it light\./);
    expect(screen.queryByText(/fix your plan|short of time/i)).toBeNull();
  });

  it('the day before says what to bring; the day itself says good luck', async () => {
    complete(missionAt(0));
    createProfile(db, { testDate: addDaysLocal(TODAY, 1), dailyMinutesTarget: 10 });
    const eve = renderWithQuery(<HomeScreen />);
    await screen.findByText('What to bring tomorrow');
    screen.getByText('Your photocard provisional driving licence');
    screen.getByText('Arrive early, so there is no rush');
    eve.unmount();

    goToDay(1);
    renderWithQuery(<HomeScreen />);
    await screen.findByText(/^Test day\. Bring your photocard provisional licence and arrive early/);
    expect(screen.queryByText(/no study days|fix it/i)).toBeNull();
  });

  it('a learner with nothing yet learned still gets lessons in the last days', async () => {
    createProfile(db, { testDate: addDaysLocal(TODAY, 2), dailyMinutesTarget: 10 });
    renderWithQuery(<HomeScreen />);
    await screen.findByText('Today');
    screen.getByText(R1.missions[0]!.title);
  });
});
