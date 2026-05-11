import test from 'node:test';
import assert from 'node:assert/strict';

import {
  summarizeProviderError,
  toFriendlyProviderErrorMessage,
} from '../services/errorMessageService.ts';

const cloudflare502Html = `
<!DOCTYPE html>
<html>
  <body>
    <div id="cf-cloudflare-status">Cloudflare <span>Working</span></div>
    <div id="cf-host-status" class="cf-error-source">Host <span>Error</span></div>
    <a href="https://www.cloudflare.com/5xx-error-landing?utm_source=errorcode_502&#38;utm_campaign=rebuild.xima.ai">Cloudflare</a>
  </body>
</html>
`;

test('provider html error is summarized without leaking raw Cloudflare markup', () => {
  const summary = summarizeProviderError(cloudflare502Html);

  assert.match(summary || '', /视频服务网关异常/);
  assert.match(summary || '', /HTTP 502/);
  assert.match(summary || '', /源站服务返回异常/);
  assert.doesNotMatch(summary || '', /<div|<span|cf-cloudflare-status/);
});

test('friendly provider error hides raw html response', () => {
  const message = toFriendlyProviderErrorMessage(cloudflare502Html);

  assert.match(message || '', /系统已隐藏原始错误页面/);
  assert.doesNotMatch(message || '', /<html|cloudflare-status|utm_campaign/);
});
