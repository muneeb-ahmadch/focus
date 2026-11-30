import { create } from 'zustand';
import { getDb } from '@/db';
import { getPremiumUnlockedAt, setPremiumUnlocked } from '@/db/repo/premium';
import { now } from '@/lib/clock';
import { defaultPurchaseProvider, type BuyResult, type PurchaseProvider } from '@/lib/purchases';
import { queryClient } from '@/lib/queryClient';

export type RestoreResult = 'restored' | 'nothing' | 'unavailable';

interface PremiumState {
  isPremium: boolean;
  price: string | null;
  // 'preview' in Expo Go and on web, where buying is pretend
  providerKind: PurchaseProvider['kind'] | null;
  hydrate(): void;
  connect(provider?: PurchaseProvider): Promise<void>;
  refreshPrice(): Promise<void>;
  buy(): Promise<BuyResult>;
  restore(): Promise<RestoreResult>;
}

let provider: PurchaseProvider | null = null;

function grant(at: Date) {
  const db = getDb();
  if (!getPremiumUnlockedAt(db)) setPremiumUnlocked(db, at.toISOString());
  if (usePremiumStore.getState().isPremium) return;
  usePremiumStore.setState({ isPremium: true });
  void queryClient.invalidateQueries();
}

export const usePremiumStore = create<PremiumState>()((set, get) => ({
  isPremium: false,
  price: null,
  providerKind: null,

  hydrate() {
    set({ isPremium: getPremiumUnlockedAt(getDb()) !== null });
  },

  async connect(p) {
    provider = p ?? defaultPurchaseProvider();
    set({ providerKind: provider.kind });
    try {
      await provider.connect(grant);
    } catch {
      // offline or no store account: the cached unlock still applies, and
      // the paywall retries when it opens
      return;
    }
    await get().refreshPrice();
    // a purchase made on another install or before a reset comes back here
    await provider.owned();
  },

  async refreshPrice() {
    if (!provider) return;
    const price = await provider.price();
    if (price) set({ price });
  },

  async buy() {
    if (!provider) return { status: 'failed', message: 'The store isn’t ready yet. Try again in a moment.' };
    const result = await provider.buy();
    if (result.status === 'purchased') grant(now());
    return result;
  },

  async restore() {
    if (!provider) return 'unavailable';
    const has = await provider.restore();
    if (has === null) return 'unavailable';
    if (has) grant(now());
    return has ? 'restored' : 'nothing';
  },
}));
