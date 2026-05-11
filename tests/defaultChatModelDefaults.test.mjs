import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const read = (relativePath) =>
  fs.readFileSync(path.join(process.cwd(), relativePath), 'utf8');

test('uses gpt-5.4 as the default chat model in source defaults', () => {
  const typeSource = read('types/model.ts');
  const modelConfigSource = read('services/modelConfigService.ts');

  assert.match(typeSource, /DEFAULT_ACTIVE_MODELS:\s*ActiveModels\s*=\s*\{[\s\S]*chat:\s*'gpt-5\.4'/);
  assert.match(modelConfigSource, /chatModel:\s*\{[\s\S]*modelName:\s*'gpt-5\.4'/);
});
