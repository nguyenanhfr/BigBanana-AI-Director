import test from 'node:test';
import assert from 'node:assert/strict';

import {
  APP_NAME,
  PLATFORM_NAME,
  OFFICIAL_WEBSITE_URL,
  SEO_TITLE,
} from '../constants/brand.ts';
import { DEFAULT_NEW_API_ENDPOINT } from '../constants/platform.ts';

test('xima brand config exposes the expected defaults', () => {
  assert.equal(APP_NAME, 'Xima AI Director');
  assert.equal(PLATFORM_NAME, 'Xima');
  assert.match(OFFICIAL_WEBSITE_URL, /^https:\/\/rebuild\.xima\.ai/);
  assert.match(SEO_TITLE, /Xima AI Director/);
  assert.equal(DEFAULT_NEW_API_ENDPOINT, 'https://rebuild.xima.ai');
});
