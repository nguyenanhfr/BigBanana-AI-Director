import test from 'node:test';
import assert from 'node:assert/strict';

import { buildModelRequestUrl, shouldUseDevModelProxy } from '../services/modelRequestUrl.ts';

test('localhost dev origin proxies cross-origin model requests', () => {
  const appOrigin = 'http://127.0.0.1:3001';
  const requestUrl = buildModelRequestUrl('https://rebuild.xima.ai', '/v1/images/edits', appOrigin);

  assert.equal(
    requestUrl,
    'http://127.0.0.1:3001/api/model-proxy?base=https%3A%2F%2Frebuild.xima.ai&endpoint=%2Fv1%2Fimages%2Fedits'
  );
  assert.equal(shouldUseDevModelProxy(appOrigin, 'https://rebuild.xima.ai'), true);
});

test('localhost dev origin keeps same-origin model requests direct', () => {
  const appOrigin = 'http://127.0.0.1:3001';
  const requestUrl = buildModelRequestUrl('http://127.0.0.1:3001', '/v1/images/edits', appOrigin);

  assert.equal(requestUrl, 'http://127.0.0.1:3001/v1/images/edits');
  assert.equal(shouldUseDevModelProxy(appOrigin, 'http://127.0.0.1:3001'), false);
});

test('non-local app origin keeps direct upstream URL', () => {
  const requestUrl = buildModelRequestUrl(
    'https://rebuild.xima.ai/',
    'v1/images/generations',
    'https://app.xima.ai'
  );

  assert.equal(requestUrl, 'https://rebuild.xima.ai/v1/images/generations');
  assert.equal(shouldUseDevModelProxy('https://app.xima.ai', 'https://rebuild.xima.ai'), false);
});

test('localhost dev origin proxies nested video task endpoints', () => {
  const appOrigin = 'http://127.0.0.1:3001';
  const requestUrl = buildModelRequestUrl(
    'https://rebuild.xima.ai/',
    '/v1/videos/task_123/content',
    appOrigin
  );

  assert.equal(
    requestUrl,
    'http://127.0.0.1:3001/api/model-proxy?base=https%3A%2F%2Frebuild.xima.ai&endpoint=%2Fv1%2Fvideos%2Ftask_123%2Fcontent'
  );
});
