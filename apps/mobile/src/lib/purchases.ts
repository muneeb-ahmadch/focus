import Constants from 'expo-constants';
import { Platform } from 'react-native';
import { PREMIUM_PRODUCT_ID } from '@/lib/premium';
import { fromEpochMs, now } from '@/lib/clock';

export type BuyResult =
  | { status: 'purchased' }
  | { status: 'cancelled' }
  | { status: 'pending' }
  | { status: 'failed'; message: string };

export interface PurchaseProvider {
  kind: 'store' | 'preview';
  // onGranted fires for every completed purchase of the unlock, including ones
  // that finish while the app wasn't waiting (Ask to Buy, a replay at launch)
  connect(onGranted: (purchasedAt: Date) => void): Promise<void>;
  price(): Promise<string | null>;
  // null when the store couldn't be asked
  owned(): Promise<boolean | null>;
  buy(): Promise<BuyResult>;
  restore(): Promise<boolean | null>;
}

// Expo Go has no store module, so it gets a stand-in that unlocks on tap. Only
// real builds talk to the App Store or Google Play.
const previewProvider: PurchaseProvider = {
  kind: 'preview',
  connect: async () => {},
  price: async () => '£7.99',
  owned: async () => null,
  buy: () => new Promise((resolve) => setTimeout(() => resolve({ status: 'purchased' }), 600)),
  restore: async () => null,
};

type Iap = typeof import('expo-iap');
type IapPurchase = Parameters<Parameters<Iap['purchaseUpdatedListener']>[0]>[0];

function createStoreProvider(): PurchaseProvider {
  let ready: Promise<Iap> | null = null;
  let waiter: ((r: BuyResult) => void) | null = null;
  let granted: (at: Date) => void = () => {};

  const settle = (r: BuyResult) => {
    const w = waiter;
    waiter = null;
    w?.(r);
  };

  const isUnlock = (p: IapPurchase) =>
    p.productId === PREMIUM_PRODUCT_ID && p.purchaseState === 'purchased';

  const finish = async (iap: Iap, purchase: IapPurchase) => {
    // Google refunds a purchase that isn't acknowledged within 3 days
    if ('isAcknowledgedAndroid' in purchase && purchase.isAcknowledgedAndroid) return;
    await iap.finishTransaction({ purchase, isConsumable: false }).catch(() => {});
  };

  const connect = (): Promise<Iap> => {
    ready ??= (async () => {
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const iap: Iap = require('expo-iap');
      await iap.initConnection();
      iap.purchaseUpdatedListener((purchase) => {
        if (purchase.productId !== PREMIUM_PRODUCT_ID) return;
        if (purchase.purchaseState === 'pending') {
          settle({ status: 'pending' });
          return;
        }
        if (!isUnlock(purchase)) return;
        granted(purchase.transactionDate ? fromEpochMs(purchase.transactionDate) : now());
        settle({ status: 'purchased' });
        void finish(iap, purchase);
      });
      iap.purchaseErrorListener((error) => {
        if (error.code === iap.ErrorCode.UserCancelled) settle({ status: 'cancelled' });
        else if (error.code === iap.ErrorCode.AlreadyOwned) {
          void owned().then((has) =>
            settle(has ? { status: 'purchased' } : { status: 'failed', message: error.message }),
          );
        } else settle({ status: 'failed', message: error.message });
      });
      return iap;
    })();
    ready.catch(() => {
      ready = null;
    });
    return ready;
  };

  const owned = async (): Promise<boolean | null> => {
    try {
      const iap = await connect();
      const purchases = await iap.getAvailablePurchases();
      const unlock = purchases.find(isUnlock);
      if (!unlock) return false;
      granted(unlock.transactionDate ? fromEpochMs(unlock.transactionDate) : now());
      void finish(iap, unlock);
      return true;
    } catch {
      return null;
    }
  };

  return {
    kind: 'store',
    connect: async (onGranted) => {
      granted = onGranted;
      await connect();
    },
    price: async () => {
      try {
        const iap = await connect();
        const products = await iap.fetchProducts({ skus: [PREMIUM_PRODUCT_ID], type: 'in-app' });
        const product = (products ?? []).find((p) => p.id === PREMIUM_PRODUCT_ID);
        return product?.displayPrice ?? null;
      } catch {
        return null;
      }
    },
    owned,
    buy: async () => {
      let iap: Iap;
      try {
        iap = await connect();
      } catch {
        return { status: 'failed', message: "Couldn't reach the store. Check your connection and try again." };
      }
      settle({ status: 'cancelled' });
      const result = new Promise<BuyResult>((resolve) => {
        waiter = resolve;
      });
      try {
        await iap.requestPurchase({
          request: {
            apple: { sku: PREMIUM_PRODUCT_ID },
            google: { skus: [PREMIUM_PRODUCT_ID] },
          },
          type: 'in-app',
        });
      } catch (e) {
        settle({ status: 'failed', message: e instanceof Error ? e.message : 'The purchase didn’t start.' });
      }
      return result;
    },
    restore: async () => {
      try {
        const iap = await connect();
        await iap.restorePurchases();
      } catch {
        return null;
      }
      return owned();
    },
  };
}

// the same lookup expo's requireOptionalNativeModule does, without pulling expo into tests
function hasNativeModule(name: string): boolean {
  const g = globalThis as { expo?: { modules?: Record<string, unknown> } };
  return g.expo?.modules?.[name] != null;
}

export function defaultPurchaseProvider(): PurchaseProvider {
  if (Platform.OS === 'web') return previewProvider;
  const env = Constants.executionEnvironment as string | undefined;
  // store and TestFlight builds always buy for real, whatever else is true
  if (env === 'standalone') return createStoreProvider();
  // Expo Go reports 'storeClient' on iPhone but 'bare' on Android, so beyond
  // that go by whether the native store module is in the app at all
  if (env === 'storeClient' || !hasNativeModule('ExpoIap')) return previewProvider;
  return createStoreProvider();
}

export const PREVIEW_PROVIDER = previewProvider;
