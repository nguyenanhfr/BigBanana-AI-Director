import test from 'node:test';
import assert from 'node:assert/strict';

import {
  DEFAULT_CHAT_VERIFY_MODEL,
  normalizeChatModelId,
  resolveChatModelIdForEndpoint,
  resolveChatVerifyModelForEndpoint,
} from '../services/modelIdUtils.ts';

test('keeps the generic verify model id unchanged before endpoint-specific mapping', () => {
  assert.equal(DEFAULT_CHAT_VERIFY_MODEL, 'gpt-5.2');
});

test('normalizeChatModelId only applies generic aliases', () => {
  assert.equal(normalizeChatModelId('gpt-5.2'), 'gpt-5.2');
  assert.equal(normalizeChatModelId('gpt-5.4'), 'gpt-5.4');
  assert.equal(normalizeChatModelId('gpt-5.1'), 'gpt-5.1');
  assert.equal(normalizeChatModelId('gpt-41'), 'gpt-5.4');
});

test('resolveChatModelIdForEndpoint maps built-in ids to Xima-compatible models', () => {
  assert.equal(resolveChatModelIdForEndpoint('gpt-5.2', 'https://rebuild.xima.ai'), 'azure/gpt-5.4');
  assert.equal(resolveChatModelIdForEndpoint('gpt-5.4', 'https://rebuild.xima.ai/'), 'azure/gpt-5.4');
  assert.equal(resolveChatModelIdForEndpoint('gpt-5.1', 'https://rebuild.xima.ai'), 'azure/gpt-5.1');
  assert.equal(resolveChatModelIdForEndpoint('gpt-41', 'https://rebuild.xima.ai'), 'azure/gpt-5.4');
});

test('resolveChatModelIdForEndpoint preserves non-Xima endpoints', () => {
  assert.equal(resolveChatModelIdForEndpoint('gpt-5.2', 'https://api.example.com'), 'gpt-5.2');
  assert.equal(resolveChatModelIdForEndpoint('gpt-41', 'https://api.example.com'), 'gpt-5.4');
});

test('resolveChatVerifyModelForEndpoint upgrades the verify model only for Xima', () => {
  assert.equal(resolveChatVerifyModelForEndpoint('https://rebuild.xima.ai'), 'azure/gpt-5.4');
  assert.equal(resolveChatVerifyModelForEndpoint('https://api.example.com'), 'gpt-5.2');
});
