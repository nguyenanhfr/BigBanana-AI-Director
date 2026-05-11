import test from 'node:test';
import assert from 'node:assert/strict';

import {
  getShowGenerationAuditHints,
  setShowGenerationAuditHints,
  USER_PREFERENCES_STORAGE_KEY,
} from '../services/userPreferencesService.ts';

const createMemoryStorage = (initial?: Record<string, string>): Storage => {
  const values = new Map(Object.entries(initial || {}));
  return {
    get length() {
      return values.size;
    },
    clear() {
      values.clear();
    },
    getItem(key: string) {
      return values.has(key) ? values.get(key)! : null;
    },
    key(index: number) {
      return Array.from(values.keys())[index] || null;
    },
    removeItem(key: string) {
      values.delete(key);
    },
    setItem(key: string, value: string) {
      values.set(key, value);
    },
  };
};

test('generation audit hints default to visible when no preference exists', () => {
  const storage = createMemoryStorage();

  assert.equal(getShowGenerationAuditHints(storage), true);
});

test('generation audit hints preference persists as a UI-only setting', () => {
  const storage = createMemoryStorage();

  setShowGenerationAuditHints(false, storage);

  assert.equal(getShowGenerationAuditHints(storage), false);
  assert.deepEqual(JSON.parse(storage.getItem(USER_PREFERENCES_STORAGE_KEY) || '{}'), {
    showGenerationAuditHints: false,
  });

  setShowGenerationAuditHints(true, storage);
  assert.equal(getShowGenerationAuditHints(storage), true);
});

test('generation audit hints bad stored data falls back to visible', () => {
  const storage = createMemoryStorage({
    [USER_PREFERENCES_STORAGE_KEY]: '{bad json',
  });

  assert.equal(getShowGenerationAuditHints(storage), true);
});
