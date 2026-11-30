import { AUTO_TRIGGERS, type AutoTrigger } from '@/lib/premium';
import type { Db } from '../adapter';
import { getMeta, setMeta } from './meta';

const UNLOCKED_KEY = 'premium_unlocked_at';
const shownKey = (trigger: AutoTrigger) => `paywall_shown_${trigger}`;

// A local copy of what the store says the learner owns, so the unlock works
// offline. Written on purchase or restore and never removed by a launch check:
// a store query that comes back empty by mistake must not lock out a buyer.
export function getPremiumUnlockedAt(db: Db): string | null {
  return getMeta(db, UNLOCKED_KEY) ?? null;
}

export function setPremiumUnlocked(db: Db, unlockedAt: string): void {
  setMeta(db, UNLOCKED_KEY, unlockedAt);
}

// A mock only uses up a free paper once it has been submitted; walking away
// from one part-way through costs nothing.
export function countMocksTaken(db: Db): number {
  return (
    db.get<{ n: number }>(
      `SELECT COUNT(*) AS n FROM attempt
       WHERE attempt_type = 'mock' AND status IN ('submitted','auto_submitted')`,
    )?.n ?? 0
  );
}

export function shownAutoTriggers(db: Db): Set<AutoTrigger> {
  return new Set(AUTO_TRIGGERS.filter((t) => getMeta(db, shownKey(t)) !== undefined));
}

export function markAutoTriggerShown(db: Db, trigger: AutoTrigger, at: string): void {
  setMeta(db, shownKey(trigger), at);
}
