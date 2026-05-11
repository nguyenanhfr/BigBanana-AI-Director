import test from 'node:test';
import assert from 'node:assert/strict';
import { Readable } from 'node:stream';

import { createNewApiProxyHandler } from '../server/newApiProxyCore.mjs';

const createJsonResponse = (status, payload, headers = {}) => {
  const headerMap = new Map(
    Object.entries(headers).map(([key, value]) => [key.toLowerCase(), value]),
  );

  return {
    ok: status >= 200 && status < 300,
    status,
    headers: {
      get(name) {
        return headerMap.get(String(name).toLowerCase()) ?? null;
      },
    },
    async text() {
      return JSON.stringify(payload);
    },
  };
};

const createRequest = (method, url, body = undefined, headers = {}) => {
  const request = body === undefined
    ? Readable.from([])
    : Readable.from([JSON.stringify(body)]);

  request.method = method;
  request.url = url;
  request.headers = headers;
  request.socket = {};

  return request;
};

const createResponse = () => {
  const response = {
    statusCode: 200,
    headers: {},
    body: '',
    setHeader(name, value) {
      this.headers[name] = value;
    },
    end(chunk) {
      if (chunk !== undefined) {
        this.body += Buffer.isBuffer(chunk) ? chunk.toString('utf8') : String(chunk);
      }
    },
  };

  return response;
};

test('authed new-api requests send X-Xima-User while preserving New-Api-User', async () => {
  const originalFetch = globalThis.fetch;
  const fetchCalls = [];

  globalThis.fetch = async (input, init = {}) => {
    fetchCalls.push({
      input: String(input),
      init: {
        ...init,
        headers: init.headers ? { ...init.headers } : undefined,
      },
    });

    if (String(input).endsWith('/api/user/login')) {
      return createJsonResponse(200, {
        success: true,
        message: 'success',
        data: { id: 'user-123', username: 'alice' },
      });
    }

    if (String(input).endsWith('/api/user/self')) {
      return createJsonResponse(200, {
        success: true,
        message: '',
        data: { id: 'user-123', username: 'alice' },
      });
    }

    throw new Error(`Unexpected upstream request: ${String(input)}`);
  };

  try {
    const handler = createNewApiProxyHandler();

    const loginRes = createResponse();
    await handler(
      createRequest('POST', '/api/new-api/session/login', {
        username: 'alice',
        password: 'secret',
      }),
      loginRes,
    );

    const cookie = loginRes.headers['Set-Cookie'];
    assert.ok(cookie, 'login should set a local session cookie');

    const selfRes = createResponse();
    await handler(
      createRequest('GET', '/api/new-api/self', undefined, { cookie }),
      selfRes,
    );

    assert.equal(fetchCalls.length, 2);
    const authedCall = fetchCalls[1];
    assert.equal(authedCall.input, '/api/user/self');
    assert.equal(authedCall.init.headers['X-Xima-User'], 'user-123');
    assert.equal(authedCall.init.headers['New-Api-User'], 'user-123');

    const payload = JSON.parse(selfRes.body);
    assert.equal(payload.success, true);
    assert.equal(payload.data.id, 'user-123');
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('token key route proxies plaintext key lookup for the current session', async () => {
  const originalFetch = globalThis.fetch;
  const fetchCalls = [];

  globalThis.fetch = async (input, init = {}) => {
    fetchCalls.push({
      input: String(input),
      init: {
        ...init,
        headers: init.headers ? { ...init.headers } : undefined,
      },
    });

    if (String(input).endsWith('/api/user/login')) {
      return createJsonResponse(200, {
        success: true,
        message: 'success',
        data: { id: 15, username: 'alice' },
      });
    }

    if (String(input).endsWith('/api/token/15/key')) {
      return createJsonResponse(200, {
        success: true,
        message: '',
        data: { key: 'sk-plaintext-token' },
      });
    }

    throw new Error(`Unexpected upstream request: ${String(input)}`);
  };

  try {
    const handler = createNewApiProxyHandler();

    const loginRes = createResponse();
    await handler(
      createRequest('POST', '/api/new-api/session/login', {
        username: 'alice',
        password: 'secret',
      }),
      loginRes,
    );

    const cookie = loginRes.headers['Set-Cookie'];
    assert.ok(cookie, 'login should set a local session cookie');

    const keyRes = createResponse();
    await handler(
      createRequest('POST', '/api/new-api/tokens/15/key', {}, { cookie }),
      keyRes,
    );

    assert.equal(fetchCalls.length, 2);
    assert.equal(fetchCalls[1].input, '/api/token/15/key');
    assert.equal(fetchCalls[1].init.method, 'POST');

    const payload = JSON.parse(keyRes.body);
    assert.equal(payload.success, true);
    assert.deepEqual(payload.data, { key: 'sk-plaintext-token' });
  } finally {
    globalThis.fetch = originalFetch;
  }
});
