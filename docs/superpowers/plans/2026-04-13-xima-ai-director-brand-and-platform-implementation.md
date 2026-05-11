# Xima AI Director Brand And Platform Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 在不改动核心 Script / Assets / Director / Export 工作流的前提下，把项目默认平台切换到 `https://rebuild.xima.ai/`，并完成 `Xima AI Director` 的品牌与账户中心改造。

**Architecture:** 这次实现采用“集中品牌配置 + 集中平台配置 + 保持 AI 主调用链不重写”的方式推进。重点不是重构生成逻辑，而是收口默认 endpoint / API Key / session 的来源，并将壳层页面、账户中心、SEO 与导流内容统一替换为 Xima 语义；必要时补一个最小 endpoint 切换入口以保留 `new-api` 兼容能力。

**Tech Stack:** React 19, TypeScript, Vite, localStorage, IndexedDB, Node `node:test`, new-api proxy

## Current Status

- `Task 1` 已完成
- `Task 2` 已完成
- `Task 3` 已完成
- `Task 4` 已完成
- `Task 5` 部分完成
  - 文档同步、单元测试、UTF-8 检查、构建验证已完成
  - 本地开发启动、`/account` 登录/自信息/token 冒烟、最小 chat live request 已完成
  - 图片 / 视频 live request 仍未回填
  - “commit” 未执行
- `Real Xima Live Integration` 部分完成
  - 凭据已接入并完成真实联调
  - `/account` 认证代理兼容问题已修复并完成 live 验证
  - Xima chat 模型映射兼容已修复并完成 live 验证
  - 默认 chat model 已切换为 `gpt-5.4`，并完成 live 验证
  - `verifyApiKey / chat / chatJson / prompt compression / parseScript / quality assessment` 已完成 chat-only 冒烟
  - 实际脚本分镜链路 `generateShotList` 已完成 live 对比：`gpt-5.1` 约 `13.8s`，`gpt-5.4` 约 `23.7s`，最小 case 均返回 `4` 条分镜
  - `StageScript` 默认与推荐模型已切换为 `gpt-5.1`，用于降低脚本阶段分镜生成时延；未改动 Director 核心业务
  - 默认图片模型已完成 live 探测，但当前账号无可用 channel
  - 视频 live generation 尚未执行

> 说明：本文件最初是执行前计划。下面的 checkbox 已按当前真实执行状态回填。

---

## File Structure

### New Files

- Create: `constants/brand.ts`
  - 集中维护 `APP_NAME`、`PLATFORM_NAME`、SEO 文案、品牌资源占位与外链。
- Create: `constants/platform.ts`
  - 集中维护 `DEFAULT_NEW_API_ENDPOINT`、显示名、legacy storage key 别名和最小站点切换配置。
- Create: `services/currentPlatformService.ts`
  - 统一读写当前 endpoint、当前默认 API Key，并为 `App.tsx`、`newApiService.ts`、`modelRegistry.ts` 提供单一真相源。
- Create: `components/account-center/EndpointSwitcher.tsx`
  - 账户中心顶部的最小站点切换入口，默认展示 Xima，允许切换其他兼容 `new-api` 站点。
- Create: `tests/brandPlatformConfig.test.ts`
  - 验证品牌配置与默认 endpoint 配置。
- Create: `tests/currentPlatformService.test.ts`
  - 验证 endpoint / API Key 统一读写、legacy key 兼容、切站清理行为。
- Create: `docs/xima-branding-assets-checklist.md`
  - 记录待补的 Xima 外链与静态资源清单。

### Modified Files

- Modify: `constants/links.ts`
  - 迁移为引用 `brand.ts` / `platform.ts`，避免继续散落硬编码。
- Modify: `App.tsx`
  - 统一从 `currentPlatformService` 读取默认 endpoint / API Key，并更新 onboarding 与错误提示文案。
- Modify: `index.tsx`
  - 控制台 banner 改为 Xima 品牌，链接走集中配置。
- Modify: `index.html`
  - 替换 title / meta / og / twitter / schema 文案与链接。
- Modify: `services/newApiService.ts`
  - 改为消费集中平台配置与统一存储服务；保留 session 能力。
- Modify: `services/modelRegistry.ts`
  - 用统一 API Key 来源替代散落的 `antsk_api_key` 读写。
- Modify: `services/ai/apiCore.ts`
  - 默认 base URL 改为 Xima，错误语义去品牌化或改为 Xima。
- Modify: `services/adapters/chatAdapter.ts`
  - 验证 API Key 默认 base URL 改为 Xima。
- Modify: `components/Onboarding/ApiKeyPage.tsx`
  - 文案改为 Xima，增加“当前默认站点”为 Xima 的提示。
- Modify: `components/Onboarding/index.tsx`
  - 透传 endpoint 信息，支持未来最小切换入口不破坏当前流程。
- Modify: `components/ModelConfig/GlobalSettings.tsx`
  - 替换 BigBanana / AntSK 文案，增加最小 endpoint 配置入口。
- Modify: `components/ModelManagerTab.tsx`
  - 品牌导流改为 Xima。
- Modify: `components/NewApiConsole.tsx`
  - 接入 `EndpointSwitcher`，默认围绕 Xima 展示账户中心。
- Modify: `components/Sidebar.tsx`
  - 品牌名与外链改为 Xima。
- Modify: `components/Dashboard.tsx`
  - 首页帮助 / 设置 / 社群 / 外部入口改为 Xima。
- Modify: `components/account-center/TokensPanel.tsx`
  - 默认 token 名和说明文案改为 Xima。
- Modify: `README.md`, `README_EN.md`, `README_JA.md`
  - 替换平台文案、默认接入说明、导流链接。

### Intentionally Not Modified

- `services/ai/scriptService.ts`
- `services/ai/visualService.ts`
- `services/ai/videoService.ts`
- `services/ai/shotService.ts`
- `components/StageScript/*`
- `components/StageAssets/*`
- `components/StageDirector/*`
- `components/StageExport/*`

---

### Task 1: Add Central Brand And Platform Config

**Files:**
- Create: `constants/brand.ts`
- Create: `constants/platform.ts`
- Modify: `constants/links.ts`
- Test: `tests/brandPlatformConfig.test.ts`

- [x] **Step 1: Write the failing config test**

```ts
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
```

- [x] **Step 2: Run test to verify it fails**

Run: `node --test tests/brandPlatformConfig.test.ts`
Expected: FAIL with `ERR_MODULE_NOT_FOUND` for `constants/brand.ts` or missing export.

- [x] **Step 3: Write minimal brand/platform config**

```ts
// constants/brand.ts
export const APP_NAME = 'Xima AI Director';
export const PLATFORM_NAME = 'Xima';
export const OFFICIAL_WEBSITE_URL = 'https://rebuild.xima.ai';
export const HELP_URL = 'https://rebuild.xima.ai';
export const SIGNUP_URL = 'https://rebuild.xima.ai';
export const TOPUP_URL = 'https://rebuild.xima.ai';
export const DOWNLOAD_URL = 'https://rebuild.xima.ai';
export const COMMUNITY_URL = 'https://rebuild.xima.ai';
export const SEO_TITLE = 'Xima AI Director - AI 漫剧生成平台';
export const SEO_DESCRIPTION = 'Xima AI Director 是面向 AI 漫剧与短剧生产的工作台。';
```

```ts
// constants/platform.ts
export const DEFAULT_NEW_API_ENDPOINT = 'https://rebuild.xima.ai';
export const DEFAULT_PLATFORM_NAME = 'Xima';
export const LEGACY_GLOBAL_API_KEY_STORAGE_KEY = 'antsk_api_key';
export const LEGACY_NEW_API_ENDPOINT_STORAGE_KEY = 'bigbanana_new_api_endpoint';
export const LEGACY_NEW_API_SESSION_STORAGE_KEY = 'bigbanana_new_api_session';
```

```ts
// constants/links.ts
export {
  OFFICIAL_WEBSITE_URL,
  HELP_URL as USER_MANUAL_URL,
} from './brand';
export const CREATIVE_HOME_URL = 'https://rebuild.xima.ai';
export const DIRECTOR_HUB_URL = 'https://rebuild.xima.ai';
export const APP_VERSION = '1.0.0';
export const COMPANY_NAME = 'Xima';
export const COPYRIGHT_TEXT = `© ${new Date().getFullYear()} Xima`;
```

- [x] **Step 4: Run test to verify it passes**

Run: `node --test tests/brandPlatformConfig.test.ts`
Expected: PASS with `1..1` and no failures.

- [ ] **Step 5: Commit**

```bash
git add constants/brand.ts constants/platform.ts constants/links.ts tests/brandPlatformConfig.test.ts
git commit -m "refactor: centralize xima brand and platform config"
```

---

### Task 2: Unify Current Endpoint And API Key State

**Files:**
- Create: `services/currentPlatformService.ts`
- Modify: `App.tsx`
- Modify: `services/newApiService.ts`
- Modify: `services/modelRegistry.ts`
- Modify: `services/ai/apiCore.ts`
- Modify: `services/adapters/chatAdapter.ts`
- Test: `tests/currentPlatformService.test.ts`

- [x] **Step 1: Write the failing service tests**

```ts
import test from 'node:test';
import assert from 'node:assert/strict';

import {
  clearCurrentPlatformState,
  getCurrentApiKey,
  getCurrentEndpoint,
  setCurrentApiKey,
  setCurrentEndpoint,
} from '../services/currentPlatformService.ts';

class MemoryStorage {
  private store = new Map<string, string>();
  getItem(key: string) { return this.store.get(key) ?? null; }
  setItem(key: string, value: string) { this.store.set(key, value); }
  removeItem(key: string) { this.store.delete(key); }
}

test.beforeEach(() => {
  const localStorage = new MemoryStorage();
  (globalThis as any).window = { localStorage };
  (globalThis as any).localStorage = localStorage;
});

test('defaults to xima endpoint and supports legacy api key migration', () => {
  localStorage.setItem('antsk_api_key', 'sk-legacy');
  assert.equal(getCurrentEndpoint(), 'https://rebuild.xima.ai');
  assert.equal(getCurrentApiKey(), 'sk-legacy');
});

test('changing endpoint clears session-oriented state without clearing api key', () => {
  localStorage.setItem('bigbanana_new_api_session', JSON.stringify({ endpoint: 'https://api.antsk.cn' }));
  setCurrentApiKey('sk-xima');
  setCurrentEndpoint('https://custom.example');
  assert.equal(getCurrentEndpoint(), 'https://custom.example');
  assert.equal(getCurrentApiKey(), 'sk-xima');
  assert.equal(localStorage.getItem('bigbanana_new_api_session'), null);
});
```

- [x] **Step 2: Run test to verify it fails**

Run: `node --test tests/currentPlatformService.test.ts`
Expected: FAIL with missing module `services/currentPlatformService.ts`.

- [x] **Step 3: Implement the shared platform state service**

```ts
// services/currentPlatformService.ts
import {
  DEFAULT_NEW_API_ENDPOINT,
  LEGACY_GLOBAL_API_KEY_STORAGE_KEY,
  LEGACY_NEW_API_ENDPOINT_STORAGE_KEY,
  LEGACY_NEW_API_SESSION_STORAGE_KEY,
} from '../constants/platform';

const CURRENT_API_KEY_STORAGE_KEY = 'xima_api_key';
const CURRENT_ENDPOINT_STORAGE_KEY = 'xima_current_endpoint';

const normalizeEndpoint = (value: string) => String(value || '').trim().replace(/\/+$/, '');

export const getCurrentEndpoint = (): string => {
  const stored = localStorage.getItem(CURRENT_ENDPOINT_STORAGE_KEY)
    || localStorage.getItem(LEGACY_NEW_API_ENDPOINT_STORAGE_KEY);
  return normalizeEndpoint(stored || DEFAULT_NEW_API_ENDPOINT);
};

export const setCurrentEndpoint = (endpoint: string): string => {
  const normalized = normalizeEndpoint(endpoint || DEFAULT_NEW_API_ENDPOINT);
  localStorage.setItem(CURRENT_ENDPOINT_STORAGE_KEY, normalized);
  localStorage.setItem(LEGACY_NEW_API_ENDPOINT_STORAGE_KEY, normalized);
  localStorage.removeItem(LEGACY_NEW_API_SESSION_STORAGE_KEY);
  return normalized;
};

export const getCurrentApiKey = (): string => (
  localStorage.getItem(CURRENT_API_KEY_STORAGE_KEY)
  || localStorage.getItem(LEGACY_GLOBAL_API_KEY_STORAGE_KEY)
  || ''
);

export const setCurrentApiKey = (value: string): void => {
  if (!value) {
    localStorage.removeItem(CURRENT_API_KEY_STORAGE_KEY);
    localStorage.removeItem(LEGACY_GLOBAL_API_KEY_STORAGE_KEY);
    return;
  }
  localStorage.setItem(CURRENT_API_KEY_STORAGE_KEY, value);
  localStorage.setItem(LEGACY_GLOBAL_API_KEY_STORAGE_KEY, value);
};

export const clearCurrentPlatformState = (): void => {
  localStorage.removeItem(CURRENT_ENDPOINT_STORAGE_KEY);
  localStorage.removeItem(CURRENT_API_KEY_STORAGE_KEY);
  localStorage.removeItem(LEGACY_NEW_API_ENDPOINT_STORAGE_KEY);
  localStorage.removeItem(LEGACY_GLOBAL_API_KEY_STORAGE_KEY);
  localStorage.removeItem(LEGACY_NEW_API_SESSION_STORAGE_KEY);
};
```

- [x] **Step 4: Rewire runtime consumers to the shared service**

```ts
// App.tsx
import {
  getCurrentApiKey,
  setCurrentApiKey,
} from './services/currentPlatformService';

useEffect(() => {
  const storedKey = getCurrentApiKey();
  if (storedKey) {
    setApiKeyState(storedKey);
    setGlobalApiKey(storedKey);
  }
  if (shouldShowOnboarding()) setShowOnboarding(true);
}, []);

const handleSaveApiKey = (key: string) => {
  setCurrentApiKey(key);
  setApiKeyState(key);
  setGlobalApiKey(key);
};
```

```ts
// services/newApiService.ts
import { DEFAULT_NEW_API_ENDPOINT } from '../constants/platform';
import { getCurrentEndpoint, setCurrentEndpoint } from './currentPlatformService';

export const getNewApiEndpoint = (): string => getCurrentEndpoint();
export const setNewApiEndpoint = (endpoint: string): string => setCurrentEndpoint(endpoint);
```

```ts
// services/modelRegistry.ts
import { getCurrentApiKey, setCurrentApiKey } from './currentPlatformService';
const API_KEY_STORAGE_KEY = 'unused_replaced_by_current_platform_service';
globalApiKey: getCurrentApiKey() || undefined,
export const getGlobalApiKey = (): string | undefined => getCurrentApiKey() || undefined;
export const setGlobalApiKey = (apiKey: string): void => {
  setCurrentApiKey(apiKey);
  // keep existing registry persistence logic intact
};
```

```ts
// services/ai/apiCore.ts
import { DEFAULT_NEW_API_ENDPOINT } from '../constants/platform';
const DEFAULT_API_BASE = DEFAULT_NEW_API_ENDPOINT;
```

```ts
// services/adapters/chatAdapter.ts
import { DEFAULT_NEW_API_ENDPOINT } from '../../constants/platform';
const url = baseUrl || DEFAULT_NEW_API_ENDPOINT;
```

- [x] **Step 5: Run tests and smoke checks**

Run:

```bash
node --test tests/currentPlatformService.test.ts
npm run build
```

Expected:
- `tests/currentPlatformService.test.ts` PASS
- `npm run build` exits 0

- [ ] **Step 6: Commit**

```bash
git add services/currentPlatformService.ts App.tsx services/newApiService.ts services/modelRegistry.ts services/ai/apiCore.ts services/adapters/chatAdapter.ts tests/currentPlatformService.test.ts
git commit -m "refactor: unify xima platform endpoint and api key state"
```

---

### Task 3: Apply Xima Branding Across Shell, Onboarding, Config, And Account

**Files:**
- Modify: `index.tsx`
- Modify: `index.html`
- Modify: `App.tsx`
- Modify: `components/Dashboard.tsx`
- Modify: `components/Sidebar.tsx`
- Modify: `components/Onboarding/ApiKeyPage.tsx`
- Modify: `components/ModelConfig/GlobalSettings.tsx`
- Modify: `components/ModelManagerTab.tsx`
- Modify: `components/NewApiConsole.tsx`
- Modify: `components/account-center/TokensPanel.tsx`
- Create: `components/account-center/EndpointSwitcher.tsx`
- Test: `tests/brandPlatformConfig.test.ts`

- [x] **Step 1: Extend the brand config test with shell assertions**

```ts
test('brand config uses xima-facing copy', () => {
  assert.equal(APP_NAME, 'Xima AI Director');
  assert.equal(PLATFORM_NAME, 'Xima');
  assert.match(SEO_TITLE, /Xima AI Director/);
});
```

- [x] **Step 2: Run the brand test first**

Run: `node --test tests/brandPlatformConfig.test.ts`
Expected: PASS before UI changes, establishing the config baseline.

- [x] **Step 3: Replace shell-level brand strings**

```ts
// index.tsx
import { APP_NAME, OFFICIAL_WEBSITE_URL } from './constants/brand';
console.log(
  `%c ${APP_NAME} v${APP_VERSION} %c\n` +
  `  🎬 Xima AI 漫剧生成平台\n` +
  `  🏠 官网: ${OFFICIAL_WEBSITE_URL}\n`
);
```

```tsx
// App.tsx
<h1 className="text-2xl font-bold text-[var(--text-primary)] mb-2">Xima AI Director</h1>
if (event.error?.message?.includes('API Key missing') || event.error?.message?.includes('Xima API Key')) {
  setShowModelConfig(true);
}
```

```tsx
// components/Sidebar.tsx
<h1 className="text-sm font-bold text-[var(--text-primary)] tracking-wider">Xima</h1>
title="Xima 创作主页"
```

- [x] **Step 4: Replace onboarding, config, and account-center copy**

```tsx
// components/Onboarding/ApiKeyPage.tsx
<p className="text-[var(--text-tertiary)] text-sm mb-6 max-w-xs">
  连接 Xima 平台后即可使用 AI 生成功能
</p>
<input placeholder="输入你的 Xima API Key..." />
<a href="https://rebuild.xima.ai" target="_blank" rel="noreferrer">前往 Xima 平台</a>
```

```tsx
// components/ModelConfig/GlobalSettings.tsx
<h3 className="text-base font-bold text-[var(--text-primary)] mb-1">推荐使用 Xima 平台</h3>
<p className="text-xs text-[var(--text-tertiary)] mb-3 leading-relaxed">
  默认接入 Xima 聚合模型平台，同时保留兼容其他 new-api 站点的能力。
</p>
```

```tsx
// components/account-center/EndpointSwitcher.tsx
export function EndpointSwitcher({ value, onSave }: { value: string; onSave: (value: string) => void }) {
  const [draft, setDraft] = useState(value);
  return (
    <div className="flex items-center gap-2">
      <input value={draft} onChange={(e) => setDraft(e.target.value)} className="..." />
      <button onClick={() => onSave(draft)}>切换站点</button>
    </div>
  );
}
```

```tsx
// components/NewApiConsole.tsx
const createDefaultTokenForm = (): TokenFormState => ({
  name: 'Xima',
  unlimitedQuota: true,
  creditsLimit: '1',
  expiredAt: '',
});
```

```tsx
// components/account-center/TokensPanel.tsx
如果你准备把它直接用于当前项目，建议创建一个便于识别的令牌，例如 “Xima-创作主 Key”。
```

- [x] **Step 5: Replace metadata and structured data**

```html
<!-- index.html -->
<title>Xima AI Director - AI 漫剧生成平台</title>
<meta name="title" content="Xima AI Director - AI 漫剧生成平台" />
<meta name="description" content="Xima AI Director 是面向 AI 漫剧与短剧制作的工作台。" />
<meta property="og:site_name" content="Xima AI Director" />
<meta name="application-name" content="Xima AI Director" />
```

- [x] **Step 6: Run verification**

Run:

```bash
node --test tests/brandPlatformConfig.test.ts
npm run build
```

Expected:
- brand config test PASS
- build PASS

- [ ] **Step 7: Commit**

```bash
git add index.tsx index.html App.tsx components/Dashboard.tsx components/Sidebar.tsx components/Onboarding/ApiKeyPage.tsx components/ModelConfig/GlobalSettings.tsx components/ModelManagerTab.tsx components/NewApiConsole.tsx components/account-center/TokensPanel.tsx components/account-center/EndpointSwitcher.tsx
git commit -m "feat: rebrand shell and account center for xima"
```

---

### Task 4: Replace Links, Docs, And Brand Asset Checklist

**Files:**
- Modify: `README.md`
- Modify: `README_EN.md`
- Modify: `README_JA.md`
- Create: `docs/xima-branding-assets-checklist.md`
- Modify: `constants/links.ts`
- Test: none beyond build and text grep

- [x] **Step 1: Write the asset checklist document**

```md
# Xima Branding Assets Checklist

- [ ] Official website URL
- [ ] Signup / login URL
- [ ] Top-up URL
- [ ] Help center URL
- [ ] Community QR code
- [ ] Logo
- [ ] Favicon
- [ ] OG share image
- [ ] Download URL
- [ ] Company display name
```

- [x] **Step 2: Replace README branding and default platform language**

```md
## 项目定位

Xima AI Director 是一个 AI 漫剧与短剧生成工作台，默认接入 `https://rebuild.xima.ai/`。

## 平台说明

默认推荐使用 Xima 聚合模型平台；如有需要，仍可切换到其他兼容 `new-api` 站点。
```

- [x] **Step 3: Remove old outward-facing AntSK / BigBanana links**

Run:

```bash
rg -n "api\\.antsk\\.cn|BigBanana API|立即购买|bigbanana\\.tree456|tree456\\.com" README.md README_EN.md README_JA.md index.html components
```

Expected before edit: multiple matches.

Apply replacements so only intentional legacy/internal identifiers remain, not outward-facing product copy.

- [x] **Step 4: Run verification grep and build**

Run:

```bash
rg -n "api\\.antsk\\.cn|BigBanana API|BigBanana Team" README.md README_EN.md README_JA.md index.html components/Onboarding components/ModelConfig components/NewApiConsole.tsx components/Sidebar.tsx
npm run build
```

Expected:
- `rg` returns no user-facing legacy branding matches in the listed files
- `npm run build` exits 0

- [ ] **Step 5: Commit**

```bash
git add README.md README_EN.md README_JA.md constants/links.ts docs/xima-branding-assets-checklist.md
git commit -m "docs: update xima links and branding checklist"
```

---

### Task 5: Final Regression Pass And Handoff

**Files:**
- Modify: `docs/PROJECT_OVERVIEW_ZH.md`
- Modify: `docs/superpowers/specs/2026-04-13-xima-ai-director-brand-and-platform-design.md`
- Test: manual smoke matrix + build

- [x] **Step 1: Update overview/spec docs to match implementation reality**

```md
- 当前默认 endpoint: `https://rebuild.xima.ai/`
- 当前平台状态统一来源: `services/currentPlatformService.ts`
- `/account` 已提供最小 endpoint 切换入口
```

- [x] **Step 2: Run full verification**

Run:

```bash
node --test tests/brandPlatformConfig.test.ts tests/currentPlatformService.test.ts
npm run check:utf8
npm run build
```

Expected:
- all tests PASS
- UTF-8 guardrail PASS
- build PASS

- [ ] **Step 3: Manual smoke test**

Open the app and verify:

```text
1. 首页标题显示 Xima AI Director
2. onboarding 默认连接 Xima
3. Model Config 默认站点为 Xima
4. /account 默认读取 Xima，且可以切换自定义 endpoint
5. 在 /account 设置默认 API Key 后，主流程读取同一份 key
6. Script / Assets / Director / Export 基本路由可进入
```

- [ ] **Step 4: Commit**

```bash
git add docs/PROJECT_OVERVIEW_ZH.md docs/superpowers/specs/2026-04-13-xima-ai-director-brand-and-platform-design.md
```

---

### Task 6: Real Xima Live Integration

**Goal:**
- 用真实 Xima 凭据验证当前改造后的默认平台是否真的打通

- [ ] **Step 1: Prepare live credentials**
- [x] **Step 1: Prepare live credentials**

需要至少一种：

- 可用的 `Xima API Key`
- 或可登录的 Xima 账户（用于 `/account`）

- [x] **Step 2: Verify API Key against live Xima endpoint**

Run:

```bash
# browser flow or local runtime verification
```

Expected:
- `verifyApiKey` 成功
- 默认 endpoint 命中 `https://rebuild.xima.ai`

实际结果：

- 真实 `Xima API Key` 已在本地 `.env` 注入
- `GET /api/new-api/status?endpoint=https://rebuild.xima.ai` 返回真实 `Xima AI` 状态
- `gpt-5.2` 经 Xima 兼容映射后解析为 `azure/gpt-5.4`
- 默认 chat model 已从 `gpt-5.2` 调整为 `gpt-5.4`
- 使用映射后的请求模型直连 `https://rebuild.xima.ai/v1/chat/completions` 成功返回 `OK`

- [ ] **Step 3: Verify /account live flows**

Open `/account` and verify:

```text
1. status 接口成功
2. 登录成功
3. token 列表可读
4. token 可设为当前项目 API Key
5. 切换 endpoint 后 session 正常清理
```

当前结果：

- 已验证 `status`、`register`、`login`、`self`、`token create`、`token list`
- 为修复 Xima 已登录链路，代理层已补发 `X-Xima-User`，同时保留 `New-Api-User`
- `token 设为当前项目 API Key` 已确认当前 Xima 接口受限：`create token` 返回 `data=null`，`token list` 仅返回脱敏 `key`，暂时无法从账户中心一键复制或回填项目 Key；前端已改为明确提示该平台缺口，避免误报成功
- “切换 endpoint 后 session 清理” 已在当前前端状态层验证：切站会清空当前 new-api session；浏览器级自动化验证仍待补
- `topup/info`、`amount`、`logs`、`logs/stat`、`tasks`、`token disable/enable/delete` 已完成 live 审计，均返回成功
- 在线充值初始化已完成 live 验证：`alipay` / `wxpay` 均能返回支付网关 URL 与表单参数；订阅套餐当前为 `0`，前端不会显示套餐购买按钮

- [ ] **Step 4: Verify minimal generation chain**

```text
1. 跑一次最小 chat 请求
2. 跑一次最小图片生成
3. 跑一次最小视频生成（如果当前账号和额度允许）
```

当前结果：

- 最小 chat request 已完成，并返回 `OK`
- 默认图片模型 `gemini-3-pro-image-preview` 已对 Xima 上游做 live request，返回 `model_not_found`
- 视频生成未执行

- [x] **Step 5: Record compatibility findings**

输出：

- 完全兼容项
- 字段差异
- UI 或代理层需要补的兼容逻辑
- 是否允许进入下一轮功能开发

当前兼容性结论：

- 已兼容项
  - 默认 endpoint / 品牌切换
  - `/account` 的登录态、自信息、token 创建与 token 列表
  - Xima chat 模型请求的最小兼容映射
  - `StageScript` 默认模型已针对 Xima chat 能力做性能优化
- 已修复差异
  - Xima authenticated routes 需要 `X-Xima-User`
  - Xima 可用 chat 模型命名空间为 `azure/*`
  - 脚本阶段默认使用 `gpt-5.1` 比 `gpt-5.4` 更适合当前 Xima 分镜生成时延
- 当前平台缺口
  - Xima token 接口暂未返回可用于复制或项目回填的明文 token，账户中心已保留入口并改为显式告知限制
- 尚未验证
  - 图片模型替换或 Xima 账号 image channel 开通后的再次联调
  - 视频模型 live request
  - 有效兑换码链路仍待带真实 code 验证；当前无效 code 探针命中了上游 `429`，不足以判断兑换按钮本身是否存在产品级问题
  - “设为当前项目 API Key” 的完整前端联动
```

---

## Self-Review

### Spec coverage

- 默认平台切换：Task 1 + Task 2
- 品牌集中配置：Task 1
- `/account` Xima 化：Task 3
- 缺失资源清单：Task 4
- 文档回写与验收：Task 5

### Placeholder scan

- 没有 `TODO` / `TBD`
- 每个代码步骤都给出明确文件与示例代码
- 每个任务都包含运行命令和提交边界

### Type consistency

- 统一使用 `currentPlatformService` 作为 endpoint / API Key 收口点
- `brand.ts` / `platform.ts` 作为文本与默认平台配置来源
- `EndpointSwitcher` 明确只作为 UI 层入口，不持有平台真相源

## Execution Handoff

Plan complete and saved to `docs/superpowers/plans/2026-04-13-xima-ai-director-brand-and-platform-implementation.md`. Two execution options:

**1. Subagent-Driven (recommended)** - I dispatch a fresh subagent per task, review between tasks, fast iteration

**2. Inline Execution** - Execute tasks in this session using executing-plans, batch execution with checkpoints

**Which approach?**
