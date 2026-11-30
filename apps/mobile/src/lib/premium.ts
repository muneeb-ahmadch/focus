export const PREMIUM_PRODUCT_ID = 'com.focusapp.premium.lifetime';
export const FREE_ROUTE_ID = 'route-1';
export const FREE_MOCKS = 3;
export const EXAM_CLOSE_DAYS = 14;
export const STREAK_OFFER_DAYS = 7;

export type PaywallTrigger =
  | 'locked_mission'
  | 'mock_limit'
  | 'readiness'
  | 'route1_complete'
  | 'streak_7'
  | 'exam_close'
  | 'practice'
  | 'profile';

// Offers the app raises on its own are shown once per install; the rest only
// open when the learner taps something locked.
export const AUTO_TRIGGERS = ['route1_complete', 'streak_7', 'exam_close'] as const;
export type AutoTrigger = (typeof AUTO_TRIGGERS)[number];

export function isMissionFree(routeId: string, missionIndex: number): boolean {
  return routeId === FREE_ROUTE_ID || missionIndex === 0;
}

export function canOpenMission(isPremium: boolean, routeId: string, missionIndex: number): boolean {
  return isPremium || isMissionFree(routeId, missionIndex);
}

export function freeMocksLeft(isPremium: boolean, mocksTaken: number): number | null {
  if (isPremium) return null;
  return Math.max(0, FREE_MOCKS - mocksTaken);
}

export function dueAutoTrigger(p: {
  isPremium: boolean;
  shown: ReadonlySet<AutoTrigger>;
  route1Complete: boolean;
  streak: number;
  daysToTest: number | null;
}): AutoTrigger | null {
  if (p.isPremium) return null;
  if (p.route1Complete && !p.shown.has('route1_complete')) return 'route1_complete';
  if (p.streak >= STREAK_OFFER_DAYS && !p.shown.has('streak_7')) return 'streak_7';
  if (
    p.daysToTest !== null &&
    p.daysToTest >= 0 &&
    p.daysToTest <= EXAM_CLOSE_DAYS &&
    !p.shown.has('exam_close')
  ) {
    return 'exam_close';
  }
  return null;
}

export const PAYWALL_COPY: Record<PaywallTrigger, { title: string; body: string }> = {
  locked_mission: {
    title: 'Unlock every mission',
    body: 'Route 1 and the first mission of every route are free. Unlock the rest of the routes in one go.',
  },
  mock_limit: {
    title: "You've used your 3 free mocks",
    body: 'Keep practising under real test conditions with unlimited mock tests.',
  },
  readiness: {
    title: 'See your exact readiness score',
    body: 'Get your score out of 100 and what builds it, so you know what to work on next.',
  },
  route1_complete: {
    title: 'Route 1 done. Nice driving!',
    body: "You've finished the free route. Unlock the other six and keep the momentum going.",
  },
  streak_7: {
    title: '7 days in a row!',
    body: "You're building a real habit. Unlock everything and take it all the way to test day.",
  },
  exam_close: {
    title: 'Your test is coming up',
    body: 'Unlimited mocks and your exact readiness score help you go in confident.',
  },
  practice: {
    title: 'Unlock the question bank',
    body: 'Practise by topic or by route, and sit quick mini mocks whenever you like.',
  },
  profile: {
    title: 'Focus Lifetime',
    body: 'Everything in Focus, for as long as you need it.',
  },
};

export const PREMIUM_BENEFITS = [
  'All 7 routes and every mission',
  'Unlimited mock tests',
  'Your exact readiness score and breakdown',
  'Practice by topic, by route and mini mocks',
] as const;
