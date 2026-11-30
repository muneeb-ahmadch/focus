import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Db } from '@/db/adapter';
import { migrate } from '@/db/migrations';
import { countMocksTaken, getPremiumUnlockedAt } from '@/db/repo/premium';
import { openTestDb } from '@/db/testing/adapter.node';
import type { BuyResult, PurchaseProvider } from '@/lib/purchases';
import { usePremiumStore } from './premiumStore';

const h = vi.hoisted(() => ({ db: null as unknown }));
vi.mock('@/db', () => ({ getDb: () => h.db as Db }));

function fakeStore(over: Partial<PurchaseProvider> = {}) {
  let onGranted: (at: Date) => void = () => {};
  const provider: PurchaseProvider = {
    kind: 'store',
    connect: async (cb) => {
      onGranted = cb;
    },
    price: async () => '£7.99',
    owned: async () => false,
    buy: async (): Promise<BuyResult> => ({ status: 'purchased' }),
    restore: async () => false,
    ...over,
  };
  return { provider, grantLater: (at: Date) => onGranted(at) };
}

let db: Db;

beforeEach(() => {
  db = openTestDb();
  migrate(db);
  h.db = db;
  usePremiumStore.setState({ isPremium: false, price: null, providerKind: null });
});

describe('premium store', () => {
  it('starts locked on a fresh install', () => {
    usePremiumStore.getState().hydrate();
    expect(usePremiumStore.getState().isPremium).toBe(false);
  });

  it('loads the store price on connect', async () => {
    await usePremiumStore.getState().connect(fakeStore().provider);
    expect(usePremiumStore.getState().price).toBe('£7.99');
  });

  it('unlocks and remembers a purchase across launches', async () => {
    await usePremiumStore.getState().connect(fakeStore().provider);
    const result = await usePremiumStore.getState().buy();
    expect(result.status).toBe('purchased');
    expect(usePremiumStore.getState().isPremium).toBe(true);
    expect(getPremiumUnlockedAt(db)).not.toBeNull();

    usePremiumStore.setState({ isPremium: false });
    usePremiumStore.getState().hydrate();
    expect(usePremiumStore.getState().isPremium).toBe(true);
  });

  it('stays locked when the buyer cancels', async () => {
    await usePremiumStore
      .getState()
      .connect(fakeStore({ buy: async () => ({ status: 'cancelled' }) }).provider);
    expect((await usePremiumStore.getState().buy()).status).toBe('cancelled');
    expect(usePremiumStore.getState().isPremium).toBe(false);
    expect(getPremiumUnlockedAt(db)).toBeNull();
  });

  it('unlocks when an approval arrives later (Ask to Buy)', async () => {
    const fake = fakeStore({ buy: async () => ({ status: 'pending' }) });
    await usePremiumStore.getState().connect(fake.provider);
    expect((await usePremiumStore.getState().buy()).status).toBe('pending');
    expect(usePremiumStore.getState().isPremium).toBe(false);
    fake.grantLater(new Date('2026-12-01T10:00:00Z'));
    expect(usePremiumStore.getState().isPremium).toBe(true);
  });

  it('restores an earlier purchase', async () => {
    await usePremiumStore.getState().connect(fakeStore({ restore: async () => true }).provider);
    expect(await usePremiumStore.getState().restore()).toBe('restored');
    expect(usePremiumStore.getState().isPremium).toBe(true);
  });

  it('says so when there is nothing to restore', async () => {
    await usePremiumStore.getState().connect(fakeStore().provider);
    expect(await usePremiumStore.getState().restore()).toBe('nothing');
    expect(usePremiumStore.getState().isPremium).toBe(false);
  });

  it('keeps a paid unlock when the store can’t be reached', async () => {
    await usePremiumStore.getState().connect(fakeStore().provider);
    await usePremiumStore.getState().buy();
    usePremiumStore.setState({ isPremium: false });
    usePremiumStore.getState().hydrate();
    await usePremiumStore.getState().connect(
      fakeStore({
        connect: async () => {
          throw new Error('offline');
        },
      }).provider,
    );
    expect(usePremiumStore.getState().isPremium).toBe(true);
  });
});

describe('free mock count', () => {
  it('counts only mocks that were handed in', () => {
    const add = (type: string, status: string) =>
      db.run(
        `INSERT INTO attempt (attempt_type, content_id, status, started_at) VALUES (?, 'mock', ?, '2026-11-30')`,
        [type, status],
      );
    add('mock', 'submitted');
    add('mock', 'auto_submitted');
    add('mock', 'abandoned');
    add('mock', 'in_progress');
    add('practice', 'submitted');
    expect(countMocksTaken(db)).toBe(2);
  });
});
