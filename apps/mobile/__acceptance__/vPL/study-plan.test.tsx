// @vitest-environment jsdom
// The study plan: onboarding ends on the learner's plan with an honest verdict and one-tap
// fixes, and the Plan screen lays out every day to the test, Monday-start weeks.
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import OnboardingScreen from '../../app/onboarding';
import PlanScreen from '../../app/plan';
import { getRouteManifest } from '@/content';
import type { Db } from '@/db/adapter';
import { migrate } from '@/db/migrations';
import { createProfile, getProfile } from '@/db/repo/profile';
import { syncRoutesFromContent } from '@/db/repo/routes';
import { openTestDb } from '@/db/testing/adapter.node';
import { addDaysLocal, toLocalDay } from '@/lib/clock';

const START_MS = 1_780_000_000_000;
const TODAY = toLocalDay(new Date(START_MS));

const h = vi.hoisted(() => ({
  db: null as unknown,
  push: vi.fn(),
  replace: vi.fn(),
  pick: '',
}));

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
    now: () => new Date(1_780_000_000_000),
    todayLocal: () => real.toLocalDay(new Date(1_780_000_000_000)),
  };
});
vi.mock('react-native-safe-area-context', () => ({
  SafeAreaView: ({ children }: { children?: ReactNode }) => <>{children}</>,
}));
vi.mock('@/notifications/scheduler', () => ({ rescheduleAll: async () => {}, requestPermissionOnce: async () => {} }));
vi.mock('@/components/TestDatePicker', async () => {
  const React = await import('react');
  return {
    TestDatePicker: (p: { onChange: (d: string) => void }) =>
      React.createElement('button', { onClick: () => p.onChange(h.pick) }, 'pick-date'),
  };
});

let db: Db;

beforeEach(() => {
  db = openTestDb();
  migrate(db);
  syncRoutesFromContent(db, getRouteManifest());
  h.db = db;
  h.push.mockClear();
  h.replace.mockClear();
});

afterEach(cleanup);

function walkToPlan(daysOut: number) {
  h.pick = addDaysLocal(TODAY, daysOut);
  render(<OnboardingScreen />);
  fireEvent.click(screen.getByText('Get started'));
  fireEvent.click(screen.getByText('pick-date'));
  fireEvent.click(screen.getByText('Continue'));
  fireEvent.click(screen.getByText('Continue'));
  screen.getByText("Here's your plan");
}

describe('onboarding plan step', () => {
  it('a far-off test reads as on track, with the first week laid out', () => {
    walkToPlan(90);
    screen.getByText("You're on track");
    screen.getByText('Your first week');
    screen.getByText(/signs & speed/i);
    expect(screen.queryByRole('button', { name: /make it/i })).toBeNull();
  });

  it('a close test with too little time says so, and the fix updates the plan and the saved profile', () => {
    walkToPlan(14);
    screen.getByText('Not enough time yet');
    fireEvent.click(screen.getByRole('button', { name: 'Make it 30 min a day' }));
    expect(screen.queryByText('Not enough time yet')).toBeNull();

    fireEvent.click(screen.getByText('Continue'));
    fireEvent.click(screen.getByText('Start'));
    expect(getProfile(db)!.daily_minutes_target).toBe(30);
  });

  it('"Change test date" goes back to the date step', () => {
    walkToPlan(5);
    fireEvent.click(screen.getByRole('button', { name: 'Change test date' }));
    screen.getByText('When is your theory test?');
  });
});

describe('Plan screen', () => {
  function renderPlan() {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    return render(
      <QueryClientProvider client={client}>
        <PlanScreen />
      </QueryClientProvider>,
    );
  }

  it('shows every week up to the test day, today first', async () => {
    createProfile(db, { testDate: addDaysLocal(TODAY, 20), dailyMinutesTarget: 15 });
    renderPlan();
    await screen.findByText('This week');
    screen.getByText('Next week');
    screen.getAllByText('Today');
    screen.getByText('Test day');
    screen.getAllByText('Mock test');
    screen.getByText('Light recap');
    // today's lessons are not repeated on later days
    expect(screen.getAllByText(/signs & speed/i)).toHaveLength(1);
  });

  it('a one-tap fix saves the new daily time', async () => {
    createProfile(db, { testDate: addDaysLocal(TODAY, 14), dailyMinutesTarget: 10 });
    renderPlan();
    fireEvent.click(await screen.findByRole('button', { name: /make it \d+ min a day/i }));
    expect(getProfile(db)!.daily_minutes_target).toBeGreaterThan(10);
  });

  it('links to the schedule and the test date', async () => {
    createProfile(db, { testDate: addDaysLocal(TODAY, 5), dailyMinutesTarget: 10 });
    renderPlan();
    fireEvent.click(await screen.findByRole('button', { name: 'Change test date' }));
    fireEvent.click(screen.getByRole('button', { name: /change your study time/i }));
    const nav = JSON.stringify(h.push.mock.calls);
    expect(nav).toContain('/settings/test-date');
    expect(nav).toContain('/settings/schedule');
  });
});
