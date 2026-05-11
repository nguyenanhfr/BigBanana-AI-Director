import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const read = (relativePath: string) =>
  fs.readFileSync(path.join(process.cwd(), relativePath), 'utf8');

test('art direction generation is bounded and falls back instead of blocking the whole script stage', () => {
  const source = read('services/ai/visualService.ts');

  assert.match(source, /const ART_DIRECTION_TIMEOUT_MS = 45000/);
  assert.match(source, /const ART_DIRECTION_RETRY_ATTEMPTS = 1/);
  assert.match(source, /const requestController = new AbortController\(\)/);
  assert.match(source, /setTimeout\(\(\) => requestController\.abort\(\), ART_DIRECTION_TIMEOUT_MS\)/);
  assert.match(source, /chatCompletion\(prompt, model, 0\.4, 4096, 'json_object', ART_DIRECTION_TIMEOUT_MS, requestController\.signal\)/);
  assert.match(source, /timedOut \? '美术指导文档生成超时，将使用默认风格继续。'/);
});
