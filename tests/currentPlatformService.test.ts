import test from 'node:test';
import assert from 'node:assert/strict';

import {
  CURRENT_API_KEY_STORAGE_KEY,
  CURRENT_ENDPOINT_STORAGE_KEY,
  DEFAULT_NEW_API_ENDPOINT,
  LEGACY_GLOBAL_API_KEY_STORAGE_KEY,
  LEGACY_NEW_API_ENDPOINT_STORAGE_KEY,
  LEGACY_NEW_API_SESSION_STORAGE_KEY,
} from '../constants/platform.ts';
import {
  getFallbackApiKeyForEndpoint,
  getCurrentApiKey,
  getCurrentEndpoint,
  setCurrentApiKey,
  setCurrentEndpoint,
} from '../services/currentPlatformService.ts';

const ORIGINAL_API_KEY = process.env.API_KEY;
const ORIGINAL_ANTSK_API_KEY = process.env.ANTSK_API_KEY;
const ORIGINAL_XIMA_API_KEY = process.env.XIMA_API_KEY;

class MemoryStorage implements Storage {
  private readonly store = new Map<string, string>();

  get length(): number {
    return this.store.size;
  }

  clear(): void {
    this.store.clear();
  }

  getItem(key: string): string | null {
    return this.store.has(key) ? this.store.get(key)! : null;
  }

  key(index: number): string | null {
    return Array.from(this.store.keys())[index] ?? null;
  }

  removeItem(key: string): void {
    this.store.delete(key);
  }

  setItem(key: string, value: string): void {
    this.store.set(key, String(value));
  }
}

const installStorage = () => {
  const localStorage = new MemoryStorage();
  Object.defineProperty(globalThis, 'window', {
    configurable: true,
    value: { localStorage },
  });
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: localStorage,
  });
  return localStorage;
};

test.beforeEach(() => {
  installStorage();
  delete process.env.API_KEY;
  delete process.env.ANTSK_API_KEY;
  delete process.env.XIMA_API_KEY;
});

test.after(() => {
  delete (globalThis as { window?: Window }).window;
  delete (globalThis as { localStorage?: Storage }).localStorage;
  if (ORIGINAL_API_KEY === undefined) delete process.env.API_KEY;
  else process.env.API_KEY = ORIGINAL_API_KEY;
  if (ORIGINAL_ANTSK_API_KEY === undefined) delete process.env.ANTSK_API_KEY;
  else process.env.ANTSK_API_KEY = ORIGINAL_ANTSK_API_KEY;
  if (ORIGINAL_XIMA_API_KEY === undefined) delete process.env.XIMA_API_KEY;
  else process.env.XIMA_API_KEY = ORIGINAL_XIMA_API_KEY;
});

test('returns the default endpoint when storage is empty', () => {
  assert.equal(getCurrentEndpoint(), DEFAULT_NEW_API_ENDPOINT);
});

test('reads legacy endpoint and api key values for compatibility', () => {
  localStorage.setItem(LEGACY_NEW_API_ENDPOINT_STORAGE_KEY, 'https://legacy.xima.ai/');
  localStorage.setItem(LEGACY_GLOBAL_API_KEY_STORAGE_KEY, 'legacy-key');

  assert.equal(getCurrentEndpoint(), 'https://legacy.xima.ai');
  assert.equal(getCurrentApiKey(), 'legacy-key');
});

test('switching endpoint clears session but preserves api key and mirrors storage keys', () => {
  localStorage.setItem(CURRENT_API_KEY_STORAGE_KEY, 'xima-key');
  localStorage.setItem(LEGACY_GLOBAL_API_KEY_STORAGE_KEY, 'xima-key');
  localStorage.setItem(LEGACY_NEW_API_SESSION_STORAGE_KEY, JSON.stringify({ token: 'session-1' }));

  const endpoint = setCurrentEndpoint('https://next.xima.ai/');

  assert.equal(endpoint, 'https://next.xima.ai');
  assert.equal(getCurrentApiKey(), 'xima-key');
  assert.equal(localStorage.getItem(LEGACY_NEW_API_SESSION_STORAGE_KEY), null);
  assert.equal(localStorage.getItem(CURRENT_ENDPOINT_STORAGE_KEY), 'https://next.xima.ai');
  assert.equal(localStorage.getItem(LEGACY_NEW_API_ENDPOINT_STORAGE_KEY), 'https://next.xima.ai');
});

test('setting api key syncs current and legacy storage keys and supports clearing', () => {
  setCurrentApiKey('new-key');

  assert.equal(getCurrentApiKey(), 'new-key');
  assert.equal(localStorage.getItem(CURRENT_API_KEY_STORAGE_KEY), 'new-key');
  assert.equal(localStorage.getItem(LEGACY_GLOBAL_API_KEY_STORAGE_KEY), 'new-key');

  setCurrentApiKey('');

  assert.equal(getCurrentApiKey(), '');
  assert.equal(localStorage.getItem(CURRENT_API_KEY_STORAGE_KEY), null);
  assert.equal(localStorage.getItem(LEGACY_GLOBAL_API_KEY_STORAGE_KEY), null);
});

test('uses endpoint-specific env api keys without cross-platform fallback', () => {
  process.env.ANTSK_API_KEY = 'antsk-env-key';
  process.env.XIMA_API_KEY = 'xima-env-key';

  assert.equal(getFallbackApiKeyForEndpoint('https://rebuild.xima.ai/'), 'xima-env-key');
  assert.equal(getFallbackApiKeyForEndpoint('https://api.antsk.cn/'), 'antsk-env-key');
});

test('does not reuse the AntSK env key for the Xima endpoint', () => {
  process.env.ANTSK_API_KEY = 'antsk-env-key';

  assert.equal(getFallbackApiKeyForEndpoint('https://rebuild.xima.ai/'), '');
});

test('uses generic API_KEY only for unknown endpoints', () => {
  process.env.API_KEY = 'generic-env-key';

  assert.equal(getFallbackApiKeyForEndpoint('https://custom.example.com/'), 'generic-env-key');
});
