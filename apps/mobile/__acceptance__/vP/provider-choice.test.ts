// Which purchase provider each runtime gets. A store build must never get the
// pretend unlock; Expo Go must never try the real store (Android Expo Go says 'bare').
import { afterEach, describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => ({ env: undefined as string | undefined, os: 'android' }));
vi.mock('expo-constants', () => ({ default: { get executionEnvironment() { return h.env; } } }));
vi.mock('react-native', () => ({ Platform: { get OS() { return h.os; } } }));

const g = globalThis as { expo?: { modules?: Record<string, unknown> } };
afterEach(() => {
  delete g.expo;
  h.os = 'android';
});

async function kind(env: string | undefined, iapModule: boolean) {
  h.env = env;
  if (iapModule) g.expo = { modules: { ExpoIap: {} } };
  const { defaultPurchaseProvider } = await import('@/lib/purchases');
  return defaultPurchaseProvider().kind;
}

describe('defaultPurchaseProvider', () => {
  it('store builds always buy for real, even if the module lookup fails', async () => {
    expect(await kind('standalone', true)).toBe('store');
    expect(await kind('standalone', false)).toBe('store');
  });
  it('Expo Go is pretend on both phones', async () => {
    expect(await kind('storeClient', false)).toBe('preview');
    expect(await kind('bare', false)).toBe('preview');
  });
  it('a dev build with the store module buys for real', async () => {
    expect(await kind('bare', true)).toBe('store');
  });
  it('web is pretend', async () => {
    h.os = 'web';
    expect(await kind('standalone', true)).toBe('preview');
  });
});
