import test from 'node:test';
import assert from 'node:assert/strict';

import {
  getSignedMediaUrlExpiryMs,
  isExpiredSignedMediaUrl,
  summarizeMediaUrlForLog,
} from '../services/signedMediaUrl.ts';

test('parses TOS signed media url expiry timestamps', () => {
  const url =
    'https://example.com/a.png?X-Tos-Date=20260422T024743Z&X-Tos-Expires=86400&X-Tos-Signature=secret';

  assert.equal(
    getSignedMediaUrlExpiryMs(url),
    Date.UTC(2026, 3, 23, 2, 47, 43)
  );
});

test('marks expired TOS signed media urls as expired', () => {
  const url =
    'https://example.com/a.png?X-Tos-Date=20260422T024743Z&X-Tos-Expires=86400&X-Tos-Signature=secret';

  assert.equal(isExpiredSignedMediaUrl(url, Date.UTC(2026, 3, 24, 7, 0, 0)), true);
  assert.equal(isExpiredSignedMediaUrl(url, Date.UTC(2026, 3, 22, 7, 0, 0)), false);
});

test('parses AWS-style signed media urls too', () => {
  const url =
    'https://example.com/a.png?X-Amz-Date=20260424T071718Z&X-Amz-Expires=60&X-Amz-Signature=secret';

  assert.equal(
    getSignedMediaUrlExpiryMs(url),
    Date.UTC(2026, 3, 24, 7, 18, 18)
  );
});

test('summarizeMediaUrlForLog strips query secrets', () => {
  const url =
    'https://example.com/assets/a.png?X-Tos-Date=20260422T024743Z&X-Tos-Signature=secret';

  assert.equal(
    summarizeMediaUrlForLog(url),
    'https://example.com/assets/a.png'
  );
});
