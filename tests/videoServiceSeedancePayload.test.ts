import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer, type ViteDevServer } from 'vite';

class MemoryStorage {
  private store = new Map<string, string>();

  getItem(key: string) {
    return this.store.has(key) ? this.store.get(key)! : null;
  }

  setItem(key: string, value: string) {
    this.store.set(String(key), String(value));
  }

  removeItem(key: string) {
    this.store.delete(String(key));
  }

  clear() {
    this.store.clear();
  }
}

class TestFileReader {
  result: string | null = null;
  onloadend: (() => void) | null = null;
  onerror: ((error: unknown) => void) | null = null;

  async readAsDataURL(blob: Blob) {
    try {
      const buffer = Buffer.from(await blob.arrayBuffer());
      this.result = `data:${blob.type || 'application/octet-stream'};base64,${buffer.toString('base64')}`;
      this.onloadend?.();
    } catch (error) {
      this.onerror?.(error);
    }
  }
}

let viteServer: ViteDevServer | undefined;
let videoServiceModule: any;

const loadVideoService = async () => {
  if (!viteServer) {
    viteServer = await createServer({
      appType: 'custom',
      logLevel: 'error',
      server: { middlewareMode: true },
    });
  }

  if (!videoServiceModule) {
    videoServiceModule = await viteServer.ssrLoadModule('/services/ai/videoService.ts');
  }

  return videoServiceModule as {
    buildSeedanceOfficialVideoPayload: (input: any) => any;
    optimizeSeedanceOfficialVideoReferencesForSubmit: (references: any[], options?: any) => Promise<any>;
    generateVideo: (prompt: string, options: any) => Promise<string>;
  };
};

test.after(async () => {
  await viteServer?.close();
});

test('builds Seedance first and last frame roles for keyframe video requests', async () => {
  const { buildSeedanceOfficialVideoPayload } = await loadVideoService();
  const payload = buildSeedanceOfficialVideoPayload({
    model: 'xima/doubao-seedance-2-0-260128',
    prompt: '小兽从旧木桥前走向浅溪，保持官方角色身份。',
    aspectRatio: '16:9',
    duration: 5,
    references: [
      {
        role: 'first_frame',
        image: 'data:image/png;base64,start-frame',
        sourceAssetId: 'shot-1:start',
        reviewStatus: 'approved',
      },
      {
        role: 'last_frame',
        image: 'end-frame',
        sourceAssetId: 'shot-1:end',
        reviewStatus: 'approved',
      },
    ],
  });

  assert.equal(payload.model, 'xima/doubao-seedance-2-0-260128');
  assert.equal(payload.duration, 5);
  assert.equal(payload.ratio, '16:9');
  assert.equal(payload.resolution, '720p');
  assert.equal(payload.watermark, false);
  assert.equal(payload.return_last_frame, true);
  assert.deepEqual(
    payload.content.map((item: any) => item.role).filter(Boolean),
    ['first_frame', 'last_frame']
  );
  assert.equal(payload.content[0].type, 'text');
  assert.equal(payload.content[1].image_url.url, 'data:image/png;base64,start-frame');
  assert.equal(payload.content[2].image_url.url, 'data:image/png;base64,end-frame');
  assert.equal((payload as any).input_reference, undefined);
});

test('builds Seedance reference_image role for storyboard-grid video requests', async () => {
  const { buildSeedanceOfficialVideoPayload } = await loadVideoService();
  const payload = buildSeedanceOfficialVideoPayload({
    model: 'xima/doubao-seedance-2-0-260128',
    prompt: 'Read the 3x3 storyboard left-to-right, top-to-bottom; output one continuous video, not a collage.',
    aspectRatio: '16:9',
    duration: 15,
    references: [
      {
        role: 'reference_image',
        image: 'storyboard-grid',
        sourceAssetId: 'shot-1:nine-grid',
        reviewStatus: 'approved',
      },
    ],
  });

  assert.equal(payload.duration, 15);
  assert.equal(payload.ratio, 'adaptive');
  assert.deepEqual(
    payload.content.map((item: any) => item.role).filter(Boolean),
    ['reference_image']
  );
  assert.equal(payload.content[1].image_url.url, 'data:image/png;base64,storyboard-grid');
  assert.equal((payload as any).first_frame, undefined);
  assert.equal((payload as any).last_frame, undefined);
  assert.equal((payload as any).input_reference, undefined);
});

test('builds Seedance nine reference_image roles for storyboard-grid video requests', async () => {
  const { buildSeedanceOfficialVideoPayload } = await loadVideoService();
  const references = Array.from({ length: 9 }, (_, index) => ({
    role: 'reference_image',
    image: `storyboard-panel-${index + 1}`,
    sourceAssetId: `shot-1:nine-grid:panel-${index + 1}`,
    reviewStatus: 'approved',
  }));

  const payload = buildSeedanceOfficialVideoPayload({
    model: 'xima/doubao-seedance-2-0-260128',
    prompt: 'Read nine storyboard references in order and output one continuous full-screen video.',
    aspectRatio: '16:9',
    duration: 15,
    references,
  });

  assert.deepEqual(
    payload.content.map((item: any) => item.role).filter(Boolean),
    Array.from({ length: 9 }, () => 'reference_image')
  );
  assert.equal(payload.content[1].image_url.url, 'data:image/png;base64,storyboard-panel-1');
  assert.equal(payload.content[9].image_url.url, 'data:image/png;base64,storyboard-panel-9');
  assert.equal(payload.ratio, 'adaptive');
  assert.equal((payload as any).first_frame, undefined);
  assert.equal((payload as any).last_frame, undefined);
  assert.equal((payload as any).input_reference, undefined);
});

test('rejects mixed Seedance first-last and reference_image modes', async () => {
  const { buildSeedanceOfficialVideoPayload } = await loadVideoService();
  assert.throws(() => buildSeedanceOfficialVideoPayload({
    model: 'xima/doubao-seedance-2-0-260128',
    prompt: 'invalid mixed request',
    aspectRatio: '16:9',
    duration: 5,
    references: [
      { role: 'first_frame', image: 'start', sourceAssetId: 'shot-1:start' },
      { role: 'reference_image', image: 'grid', sourceAssetId: 'shot-1:nine-grid' },
    ],
  }), /cannot mix first\/last frame roles with reference_image/i);
});

test('requires first_frame before Seedance last_frame', async () => {
  const { buildSeedanceOfficialVideoPayload } = await loadVideoService();
  assert.throws(() => buildSeedanceOfficialVideoPayload({
    model: 'xima/doubao-seedance-2-0-260128',
    prompt: 'invalid last-only request',
    aspectRatio: '16:9',
    duration: 5,
    references: [
      { role: 'last_frame', image: 'end', sourceAssetId: 'shot-1:end' },
    ],
  }), /last_frame requires first_frame/i);
});

test('optimizes nine Seedance reference images to a submit payload budget', async () => {
  const { optimizeSeedanceOfficialVideoReferencesForSubmit } = await loadVideoService();
  const largePanel = `data:image/png;base64,${'a'.repeat(360_000)}`;
  const compactPanel = `data:image/jpeg;base64,${'b'.repeat(62_000)}`;
  const references = Array.from({ length: 9 }, (_, index) => ({
    role: 'reference_image',
    image: largePanel,
    sourceAssetId: `shot-1:nine-grid:panel-${index + 1}`,
    reviewStatus: 'approved',
  }));

  const result = await optimizeSeedanceOfficialVideoReferencesForSubmit(references, {
    maxTotalPayloadChars: 800_000,
    maxImagePayloadChars: 100_000,
    imageOptimizer: async () => compactPanel,
  });

  assert.equal(result.references.length, 9);
  assert.deepEqual(result.references.map((reference: any) => reference.role), Array.from({ length: 9 }, () => 'reference_image'));
  assert.ok(result.report.totalPayloadChars <= 800_000);
  assert.equal(result.report.referencePayloads.length, 9);
  assert.ok(result.report.referencePayloads.every((item: any) => item.optimized));
  assert.ok(result.references.every((reference: any) => reference.image === compactPanel));
});

test('blocks nine Seedance references when optimized payload still exceeds budget', async () => {
  const { optimizeSeedanceOfficialVideoReferencesForSubmit } = await loadVideoService();
  const largePanel = `data:image/png;base64,${'a'.repeat(240_000)}`;
  const references = Array.from({ length: 9 }, (_, index) => ({
    role: 'reference_image',
    image: largePanel,
    sourceAssetId: `shot-1:nine-grid:panel-${index + 1}`,
    reviewStatus: 'approved',
  }));

  await assert.rejects(
    () => optimizeSeedanceOfficialVideoReferencesForSubmit(references, {
      maxTotalPayloadChars: 800_000,
      maxImagePayloadChars: 100_000,
      imageOptimizer: async (image: string) => image,
    }),
    /九宫参考图片过大|payload budget/i
  );
});

test('generateVideo preserves plain-text provider submit errors', async () => {
  const { generateVideo } = await loadVideoService();
  const storage = new MemoryStorage();
  const previousWindow = (globalThis as any).window;
  const previousLocalStorage = (globalThis as any).localStorage;
  const previousFetch = globalThis.fetch;
  const previousXimaKey = process.env.XIMA_API_KEY;

  (globalThis as any).localStorage = storage;
  (globalThis as any).window = {
    ...(previousWindow || {}),
    localStorage: storage,
    location: { origin: 'https://rebuild.xima.ai' },
  };
  process.env.XIMA_API_KEY = 'test-xima-key';
  globalThis.fetch = (async () => new Response(
    'Post "https://provider.example/v1/videos": context deadline exceeded',
    {
      status: 504,
      headers: { 'Content-Type': 'text/plain' },
    }
  )) as typeof fetch;

  try {
    await assert.rejects(
      () => generateVideo('小兽保持身份穿过旧木桥。', {
        model: 'xima-doubao-seedance-2-0-260128',
        aspectRatio: '16:9',
        duration: 5,
        references: [
          { role: 'reference_image', image: 'data:image/png;base64,storyboard-panel', sourceAssetId: 'shot-1:panel-1' },
        ],
      }),
      (error: any) => {
        assert.match(error.message, /context deadline exceeded/);
        assert.doesNotMatch(error.message, /Body is unusable/);
        return true;
      }
    );
  } finally {
    globalThis.fetch = previousFetch;
    process.env.XIMA_API_KEY = previousXimaKey;
    (globalThis as any).localStorage = previousLocalStorage;
    (globalThis as any).window = previousWindow;
  }
});

test('generateVideo sends Seedance 2.0 official role JSON instead of input_reference', async () => {
  const { generateVideo } = await loadVideoService();
  const storage = new MemoryStorage();
  const previousWindow = (globalThis as any).window;
  const previousLocalStorage = (globalThis as any).localStorage;
  const previousFileReader = (globalThis as any).FileReader;
  const previousFetch = globalThis.fetch;
  const previousSetTimeout = globalThis.setTimeout;
  const previousXimaKey = process.env.XIMA_API_KEY;
  const fetchCalls: Array<{ url: string; init?: RequestInit }> = [];

  (globalThis as any).localStorage = storage;
  (globalThis as any).window = {
    ...(previousWindow || {}),
    localStorage: storage,
    location: { origin: 'https://rebuild.xima.ai' },
  };
  (globalThis as any).FileReader = TestFileReader;
  process.env.XIMA_API_KEY = 'test-xima-key';
  (globalThis as any).setTimeout = (callback: (...args: unknown[]) => void) => {
    callback();
    return 0;
  };
  globalThis.fetch = (async (url: string | URL | Request, init?: RequestInit) => {
    const requestUrl = String(url);
    fetchCalls.push({ url: requestUrl, init });

    if (init?.method === 'POST' && requestUrl.endsWith('/v1/videos')) {
      return new Response(JSON.stringify({ id: 'task-1' }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    if (requestUrl.endsWith('/v1/videos/task-1')) {
      return new Response(JSON.stringify({ status: 'succeeded', video_url: 'https://media.example/video.mp4' }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    return new Response(new Blob(['video-bytes'], { type: 'video/mp4' }), {
      status: 200,
      headers: { 'Content-Type': 'video/mp4' },
    });
  }) as typeof fetch;

  try {
    const videoData = await generateVideo('小兽保持身份穿过旧木桥。', {
      model: 'xima-doubao-seedance-2-0-260128',
      aspectRatio: '16:9',
      duration: 5,
      references: [
        { role: 'first_frame', image: 'data:image/png;base64,start-frame', sourceAssetId: 'shot-1:start' },
        { role: 'last_frame', image: 'data:image/png;base64,end-frame', sourceAssetId: 'shot-1:end' },
      ],
      returnLastFrame: true,
    });

    assert.match(videoData, /^data:video\/mp4;base64,/);
    const createCall = fetchCalls.find((call) => call.init?.method === 'POST' && call.url.endsWith('/v1/videos'));
    assert.ok(createCall, 'expected a /v1/videos create request');
    assert.equal((createCall!.init?.headers as any)?.['Content-Type'], 'application/json');
    const body = JSON.parse(String(createCall!.init?.body || '{}'));
    assert.equal(body.model, 'xima/doubao-seedance-2-0-260128');
    assert.deepEqual(
      body.content.map((item: any) => item.role).filter(Boolean),
      ['first_frame', 'last_frame']
    );
    assert.equal(body.input_reference, undefined);
    assert.equal(body.first_frame, undefined);
    assert.equal(body.last_frame, undefined);
  } finally {
    globalThis.fetch = previousFetch;
    (globalThis as any).setTimeout = previousSetTimeout;
    process.env.XIMA_API_KEY = previousXimaKey;
    (globalThis as any).FileReader = previousFileReader;
    (globalThis as any).localStorage = previousLocalStorage;
    (globalThis as any).window = previousWindow;
  }
});
