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

let viteServer: ViteDevServer | undefined;

const loadModules = async () => {
  if (!viteServer) {
    viteServer = await createServer({
      appType: 'custom',
      logLevel: 'error',
      server: { middlewareMode: true },
    });
  }

  const [shotService, visualService, apiCore, modelRegistry] = await Promise.all([
    viteServer.ssrLoadModule('/services/ai/shotService.ts'),
    viteServer.ssrLoadModule('/services/ai/visualService.ts'),
    viteServer.ssrLoadModule('/services/ai/apiCore.ts'),
    viteServer.ssrLoadModule('/services/modelRegistry.ts'),
  ]);

  return {
    buildNineGridImageRequest: shotService.buildNineGridImageRequest as (...args: any[]) => any,
    generateImage: visualService.generateImage as (...args: any[]) => Promise<string>,
    setGlobalApiKey: apiCore.setGlobalApiKey as (key: string) => void,
    setActiveModel: modelRegistry.setActiveModel as (type: string, modelId: string) => boolean,
  };
};

test.after(async () => {
  await viteServer?.close();
});

test('storyboard-grid reference prompt preserves layout, no-text, and all panel actions after compaction', async () => {
  const storage = new MemoryStorage();
  const previousWindow = (globalThis as any).window;
  const previousLocalStorage = (globalThis as any).localStorage;
  const previousFetch = globalThis.fetch;
  const capturedPrompts: string[] = [];

  (globalThis as any).localStorage = storage;
  (globalThis as any).window = {
    ...(previousWindow || {}),
    localStorage: storage,
    location: { origin: 'https://rebuild.xima.ai' },
  };

  globalThis.fetch = (async (_url: string | URL | Request, init?: RequestInit) => {
    const body = JSON.parse(String(init?.body || '{}'));
    capturedPrompts.push(String(body?.contents?.[0]?.parts?.[0]?.text || ''));
    return new Response(JSON.stringify({
      candidates: [{
        content: {
          parts: [{
            inlineData: {
              mimeType: 'image/png',
              data: Buffer.from('storyboard-grid').toString('base64'),
            },
          }],
        },
      }],
    }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  }) as typeof fetch;

  try {
    const {
      buildNineGridImageRequest,
      generateImage,
      setActiveModel,
      setGlobalApiKey,
    } = await loadModules();
    setGlobalApiKey('test-image-key');
    setActiveModel('image', 'gemini-3.1-flash-image-preview');

    const longGuard = [
      '角色：小兽',
      '- 准备状态：角色定妆已锁定',
      '- identityShapeGuardVersion: 1',
      '- summary: 小兽必须保持低矮球型、圆角团子、贴地横向轮廓、头身一体、短小粉色爪。',
      `- mustPreserve: ${Array.from({ length: 80 }, (_, index) => `形体守卫细节${index + 1}`).join('；')}`,
      `- mustAvoid: ${Array.from({ length: 80 }, (_, index) => `禁止漂移项${index + 1}`).join('；')}`,
      'OFFICIAL CASTING ACCEPTANCE: The mint-green fluffy Xiaoshou character must stay identical across all panels.',
    ].join('\n');
    const panels = Array.from({ length: 9 }, (_, index) => ({
      index,
      shotSize: index % 3 === 0 ? 'wide' : index % 3 === 1 ? 'medium' : 'close-up',
      cameraAngle: `camera angle ${index + 1}`,
      description: `The mint-green plush creature performs story action ${index + 1} beside the old bridge while keeping the same identity.`,
    }));
    const request = buildNineGridImageRequest(
      panels,
      ['data:image/png;base64,official-source'],
      '3d-animation',
      '16:9',
      {
        hasTurnaround: true,
        panelCount: 9,
        promptPrefix: longGuard,
        referencePackType: 'character-pack-lock',
      }
    );

    assert.ok(Array.from(request.prompt).length > 5000, 'test fixture must exercise long storyboard prompt compaction');

    const imageUrl = await generateImage(
      request.prompt,
      request.referenceImages,
      request.aspectRatio,
      false,
      request.hasTurnaround,
      request.negativePrompt,
      request.options
    );

    assert.match(imageUrl, /^data:image\/png;base64,/);
    assert.equal(capturedPrompts.length, 1);
    const providerPrompt = capturedPrompts[0];

    assert.ok(Array.from(providerPrompt).length <= 5000);
    assert.match(providerPrompt, /UNLABELED STORYBOARD GRID/i);
    assert.match(providerPrompt, /3 rows x 3 columns/i);
    assert.match(providerPrompt, /ZERO readable text/i);
    assert.match(providerPrompt, /no panel labels/i);
    assert.match(providerPrompt, /corner code/i);
    assert.match(providerPrompt, /Top-Left/i);
    assert.match(providerPrompt, /Bottom-Right/i);
    assert.match(providerPrompt, /story action 1/i);
    assert.match(providerPrompt, /story action 9/i);
    assert.doesNotMatch(providerPrompt, /\bP[1-9]\b/);
    assert.doesNotMatch(providerPrompt, /Panel\s+1\s*\(/i);
  } finally {
    globalThis.fetch = previousFetch;
    (globalThis as any).localStorage = previousLocalStorage;
    (globalThis as any).window = previousWindow;
  }
});
