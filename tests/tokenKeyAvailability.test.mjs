import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const read = (relativePath) =>
  fs.readFileSync(path.join(process.cwd(), relativePath), 'utf8');

test('keeps token copy/use entry aligned with AntSK while the plaintext gap is tracked separately', () => {
  const utilsSource = read('components/account-center/utils.ts');
  const consoleSource = read('components/NewApiConsole.tsx');
  const panelSource = read('components/account-center/TokensPanel.tsx');
  const serviceSource = read('services/newApiService.ts');
  const proxySource = read('server/newApiProxyCore.mjs');

  assert.match(utilsSource, /export const hasTokenPlaintextKey = \(key: string \| undefined \| null\) => \{/);
  assert.match(utilsSource, /!value\.includes\('\*'\)/);
  assert.doesNotMatch(consoleSource, /当前 Xima 接口仅返回脱敏后的令牌值，暂时无法一键复制/);
  assert.doesNotMatch(consoleSource, /当前 Xima 接口仅返回脱敏后的令牌值，暂时无法设为项目 API Key/);
  assert.doesNotMatch(panelSource, /当前平台只返回脱敏后的令牌值，复制或一键设为项目 Key 需要等待平台补全明文 token 返回能力/);
  assert.match(consoleSource, /const plaintextKey = await getNewApiTokenKey\(token\.id\);/);
  assert.match(consoleSource, /await navigator\.clipboard\.writeText\(plaintextKey\);/);
  assert.match(serviceSource, /export const getNewApiTokenKey = async \(tokenId: number\): Promise<string> => \{/);
  assert.match(serviceSource, /\/api\/new-api\/tokens\/\$\{tokenId\}\/key/);
  assert.match(serviceSource, /method: 'POST'/);
  assert.ok(proxySource.includes("const tokenKeyMatch = pathname.match(/^\\/api\\/new-api\\/tokens\\/(\\d+)\\/key$/);"));
  assert.ok(proxySource.includes("if (tokenKeyMatch && req.method === 'POST') {"));
  assert.ok(proxySource.includes("await proxyAuthed(req, res, `/api/token/${tokenKeyMatch[1]}/key`, { method: 'POST' });"));
  assert.doesNotMatch(consoleSource, /await navigator\.clipboard\.writeText\(`sk-\$\{token\.key\}`\);/);
  assert.doesNotMatch(consoleSource, /const fullKey = `sk-\$\{token\.key\}`;/);
});
