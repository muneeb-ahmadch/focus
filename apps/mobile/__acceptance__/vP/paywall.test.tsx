// @vitest-environment jsdom
// Focus Lifetime gate: what a free learner can open, where the £7.99 offer
// appears, and what buying, cancelling and restoring do.
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import PracticeHubScreen from '../../app/(tabs)/practice';
import ProgressScreen from '../../app/(tabs)/progress';
import MockStartScreen from '../../app/mock/index';
import PremiumGateSheet from '../../app/premium';
import RouteOverviewScreen from '../../app/route/[routeId]';
import { getRouteManifest } from '@/content';
import type { Db } from '@/db/adapter';
import { migrate } from '@/db/migrations';
import { finishAttempt, recordAnswer, startAttempt } from '@/db/repo/attempts';
import { completeMission, ensureMissionRow } from '@/db/repo/missions';
import { getPremiumUnlockedAt, shownAutoTriggers } from '@/db/repo/premium';
import { createProfile } from '@/db/repo/profile';
import { syncRoutesFromContent } from '@/db/repo/routes';
import { openTestDb } from '@/db/testing/adapter.node';
import { getRouteMissions } from '@/content';
import { nextAutoOffer } from '@/lib/premiumOffer';
import type { BuyResult, PurchaseProvider } from '@/lib/purchases';
import { queryClient } from '@/lib/queryClient';
import { useMockStore } from '@/stores/mockStore';
import { usePremiumStore } from '@/stores/premiumStore';

const h = vi.hoisted(() => ({
  db: null as unknown,
  push: vi.fn(),
  replace: vi.fn(),
  params: {} as Record<string, string>,
}));

vi.mock('@/db', () => ({
  getDb: () => h.db as Db,
  initDb: async () => h.db as Db,
}));
vi.mock('expo-router', () => ({
  router: { replace: h.replace, back: () => {}, push: h.push },
  useLocalSearchParams: () => h.params,
  useFocusEffect: () => {},
  Stack: { Screen: () => null },
}));
vi.mock('react-native-safe-area-context', () => ({
  SafeAreaView: ({ children }: { children?: ReactNode }) => <>{children}</>,
}));
vi.mock('@/components/MasteryBar', () => ({ MasteryBar: () => null }));
vi.mock('@/notifications/scheduler', () => ({
  rescheduleAll: async () => {},
  requestPermissionOnce: async () => {},
}));

let db: Db;

function provider(over: Partial<PurchaseProvider> = {}): PurchaseProvider {
  return {
    kind: 'store',
    connect: async () => {},
    price: async () => '£7.99',
    owned: async () => false,
    buy: async (): Promise<BuyResult> => ({ status: 'purchased' }),
    restore: async () => false,
    ...over,
  };
}

function withQuery(ui: ReactNode) {
  return render(<QueryClientProvider client={queryClient}>{ui}</QueryClientProvider>);
}

function submitMock(score: number) {
  const id = startAttempt(db, 'mock', 'mock');
  finishAttempt(db, id, 'submitted', score, JSON.stringify({ questionIds: [], startedAt: 0 }));
}

beforeEach(() => {
  db = openTestDb();
  migrate(db);
  syncRoutesFromContent(db, getRouteManifest());
  createProfile(db, { testDate: '2027-03-01', dailyMinutesTarget: 10 });
  h.db = db;
  h.push.mockClear();
  h.replace.mockClear();
  h.params = {};
  queryClient.clear();
  usePremiumStore.setState({ isPremium: false, price: null, providerKind: null });
});

afterEach(cleanup);

describe('route map', () => {
  it('opens Mission 1 of a paid route for free and offers Focus Lifetime on Mission 2', async () => {
    h.params = { routeId: 'route-2' };
    withQuery(<RouteOverviewScreen />);
    fireEvent.click(await screen.findByLabelText(/^Mission 1,/));
    expect(JSON.stringify(h.push.mock.calls)).toContain('/player');

    h.push.mockClear();
    fireEvent.click(screen.getByLabelText(/^Mission 2,.*Focus Lifetime/));
    expect(h.push).toHaveBeenCalledWith({ pathname: '/premium', params: { trigger: 'locked_mission' } });
  });

  it('keeps every Route 1 mission free', async () => {
    h.params = { routeId: 'route-1' };
    withQuery(<RouteOverviewScreen />);
    await screen.findByLabelText(/^Mission 1,/);
    expect(screen.queryByLabelText(/Focus Lifetime/)).toBeNull();
  });

  it('drops the lock once unlocked', async () => {
    usePremiumStore.setState({ isPremium: true });
    h.params = { routeId: 'route-2' };
    withQuery(<RouteOverviewScreen />);
    await screen.findByLabelText(/^Mission 1,/);
    expect(screen.queryByLabelText(/Focus Lifetime/)).toBeNull();
  });
});

describe('mock tests', () => {
  it('counts down the free mocks', () => {
    submitMock(40);
    submitMock(44);
    withQuery(<MockStartScreen />);
    expect(screen.getByText(/1 of 3 free mock tests left/)).toBeTruthy();
    expect(screen.getByText('Start mock')).toBeTruthy();
  });

  it('offers unlimited mocks after the third', () => {
    submitMock(40);
    submitMock(41);
    submitMock(42);
    withQuery(<MockStartScreen />);
    expect(screen.queryByText('Start mock')).toBeNull();
    fireEvent.click(screen.getByText('Unlock unlimited mocks'));
    expect(h.push).toHaveBeenCalledWith({ pathname: '/premium', params: { trigger: 'mock_limit' } });
  });

  it('keeps the start screen while it opens the mock, never flashing "Resume"', () => {
    usePremiumStore.setState({ isPremium: true });
    const real = useMockStore.getState().startMock;
    // the bank fixture is too small for a real paper; stand in for a started session
    useMockStore.setState({
      startMock: () =>
        useMockStore.setState({
          phase: 'running',
          runConfig: { ...useMockStore.getState().runConfig, attemptType: 'mock' },
        }),
    });
    try {
      withQuery(<MockStartScreen />);
      fireEvent.click(screen.getByText('Start mock'));
      expect(h.push).toHaveBeenCalledWith('/mock/runner');
      expect(screen.queryByText('Resume mock test')).toBeNull();
      expect(screen.getByText('Start mock')).toBeTruthy();
    } finally {
      useMockStore.setState({ startMock: real, phase: 'idle' });
    }
  });

  it('never limits a learner who has unlocked', () => {
    usePremiumStore.setState({ isPremium: true });
    for (let i = 0; i < 5; i++) submitMock(45);
    withQuery(<MockStartScreen />);
    expect(screen.getByText('Start mock')).toBeTruthy();
    expect(screen.queryByText(/free mock tests/)).toBeNull();
  });
});

describe('readiness', () => {
  function seedAnswers(n: number) {
    const id = startAttempt(db, 'lesson', 'seed');
    for (let i = 0; i < n; i++) {
      recordAnswer(db, id, { stepId: `s${i}`, conceptId: `c.seed.${i}`, correct: true, confidence: 'sure' });
    }
    finishAttempt(db, id, 'submitted', n, null);
  }

  it('shows free learners the band, not the number, and offers the exact score', async () => {
    seedAnswers(25);
    withQuery(<ProgressScreen />);
    await screen.findByText('See your exact score');
    expect(screen.queryByText('out of 100')).toBeNull();
    fireEvent.click(screen.getByText('See your exact score'));
    expect(h.push).toHaveBeenCalledWith({ pathname: '/premium', params: { trigger: 'readiness' } });
  });

  it('shows the number once unlocked', async () => {
    usePremiumStore.setState({ isPremium: true });
    seedAnswers(25);
    withQuery(<ProgressScreen />);
    await screen.findByText('out of 100');
    expect(screen.getByText('See breakdown')).toBeTruthy();
  });
});

describe('practice', () => {
  it('keeps weak-area practice free and offers the question bank', () => {
    render(<PracticeHubScreen />);
    fireEvent.click(screen.getByText(/topic test/i));
    fireEvent.click(screen.getByText(/mini mock/i));
    expect(h.push.mock.calls.every(([arg]) => JSON.stringify(arg).includes('/premium'))).toBe(true);
    h.push.mockClear();
    fireEvent.click(screen.getByText(/fix weak areas/i));
    expect(JSON.stringify(h.push.mock.calls)).toContain('weak');
  });
});

describe('the unlock sheet', () => {
  it('shows the store price and moves to the thank-you screen after buying', async () => {
    await usePremiumStore.getState().connect(provider());
    h.params = { trigger: 'locked_mission' };
    withQuery(<PremiumGateSheet />);
    fireEvent.click(await screen.findByText('Unlock for £7.99'));
    await waitFor(() => expect(h.replace).toHaveBeenCalledWith('/premium-success'));
    expect(getPremiumUnlockedAt(db)).not.toBeNull();
  });

  it('changes nothing when the buyer cancels', async () => {
    await usePremiumStore.getState().connect(provider({ buy: async () => ({ status: 'cancelled' }) }));
    withQuery(<PremiumGateSheet />);
    await act(async () => {
      fireEvent.click(await screen.findByText('Unlock for £7.99'));
    });
    expect(h.replace).not.toHaveBeenCalled();
    expect(usePremiumStore.getState().isPremium).toBe(false);
  });

  it('explains when there is nothing to restore', async () => {
    await usePremiumStore.getState().connect(provider());
    withQuery(<PremiumGateSheet />);
    fireEvent.click(screen.getByText('Restore purchase'));
    expect(await screen.findByText(/couldn't find an earlier purchase/i)).toBeTruthy();
  });

  it('marks an automatic offer as seen so it never repeats', () => {
    h.params = { trigger: 'streak_7' };
    withQuery(<PremiumGateSheet />);
    expect(shownAutoTriggers(db).has('streak_7')).toBe(true);
  });
});

describe('automatic offers', () => {
  function finishRoute1() {
    for (const m of getRouteMissions('route-1')) {
      ensureMissionRow(db, m.missionId, 'route-1');
      completeMission(db, m.missionId, 1);
    }
  }

  it('never appear on the day of install', () => {
    db.run(`UPDATE user_profile SET created_at = date('now')`);
    finishRoute1();
    expect(nextAutoOffer(db, false)).toBeNull();
  });

  it('appear once Route 1 is finished, but never for a learner who paid', () => {
    db.run(`UPDATE user_profile SET created_at = '2026-01-01'`);
    finishRoute1();
    expect(nextAutoOffer(db, false)).toBe('route1_complete');
    expect(nextAutoOffer(db, true)).toBeNull();
  });
});
