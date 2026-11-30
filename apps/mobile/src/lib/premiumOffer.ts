import { router } from 'expo-router';
import type { Db } from '@/db/adapter';
import { shownAutoTriggers } from '@/db/repo/premium';
import { getProfile } from '@/db/repo/profile';
import { getRouteMissions } from '@/content';
import { getMissionState } from '@/db/repo/missions';
import { todayLocal } from '@/lib/clock';
import { dueAutoTrigger, FREE_ROUTE_ID, type AutoTrigger } from '@/lib/premium';
import { buildStats } from '@/lib/stats';

export function nextAutoOffer(db: Db, isPremium: boolean): AutoTrigger | null {
  if (isPremium) return null;
  const profile = getProfile(db);
  // nobody should meet a paywall on the day they install
  if (!profile || profile.created_at === todayLocal()) return null;
  const route1 = getRouteMissions(FREE_ROUTE_ID);
  const stats = buildStats(db);
  return dueAutoTrigger({
    isPremium,
    shown: shownAutoTriggers(db),
    route1Complete:
      route1.length > 0 &&
      route1.every((m) => getMissionState(db, m.missionId)?.status === 'completed'),
    streak: stats.streak,
    daysToTest: stats.daysToTest,
  });
}

export function openAutoOffer(db: Db, isPremium: boolean, delayMs: number): () => void {
  const offer = nextAutoOffer(db, isPremium);
  if (!offer) return () => {};
  const timer = setTimeout(() => router.push({ pathname: '/premium', params: { trigger: offer } }), delayMs);
  return () => clearTimeout(timer);
}
