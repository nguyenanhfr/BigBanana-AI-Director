# AntSK / Xima Core Flow Test Report

## Metadata

- Branch: `codex/xima-branding-platform`
- Baseline HEAD commit SHA: `d066e41bc394fcd00b70c830349f2ede5717e8d9`
- Baseline worktree status: dirty
- Baseline dirty reason: untracked local plan file `docs/superpowers/plans/2026-04-14-xima-antsk-core-flow-test-implementation.md` was present during the verification run, and this report file was created as part of the same task
- Repository state: current working tree used for manual and live validation
- Browser: Chrome
- App URL:
  - API / earlier local runbook baseline: `http://127.0.0.1:3000`
  - 2026-04-15 pure UI validation run: `http://127.0.0.1:3001`
- Spec path: `docs/superpowers/specs/2026-04-14-xima-antsk-core-flow-test-design.md`

## Baseline

### Automated Baseline Results

| Check | Command | Result | Notes |
| --- | --- | --- | --- |
| `tests/brandPlatformConfig.test.ts` | `node --test tests/brandPlatformConfig.test.ts tests/currentPlatformService.test.ts tests/newApiProxyCore.test.mjs tests/tokenKeyAvailability.test.mjs` | Pass | Covered by the shared `node --test` invocation. |
| `tests/currentPlatformService.test.ts` | `node --test tests/brandPlatformConfig.test.ts tests/currentPlatformService.test.ts tests/newApiProxyCore.test.mjs tests/tokenKeyAvailability.test.mjs` | Pass | Covered by the shared `node --test` invocation. |
| `tests/newApiProxyCore.test.mjs` | `node --test tests/brandPlatformConfig.test.ts tests/currentPlatformService.test.ts tests/newApiProxyCore.test.mjs tests/tokenKeyAvailability.test.mjs` | Pass | Covered by the shared `node --test` invocation. |
| `tests/tokenKeyAvailability.test.mjs` | `node --test tests/brandPlatformConfig.test.ts tests/currentPlatformService.test.ts tests/newApiProxyCore.test.mjs tests/tokenKeyAvailability.test.mjs` | Pass | Covered by the shared `node --test` invocation. |
| Build verification | `npm run build` | Pass | Build completed successfully; `vite build` emitted a chunk size warning but exited 0. |

### Baseline Notes

- `node --test` reported `7` tests passed, `0` failed, `0` skipped.
- `npm run build` completed successfully after `check:utf8` and `vite build`.

## AntSK

### Scope Note

- This phase used the provided API key only.
- `/account` login, token, logs, and tasks were not executed because no AntSK account credentials were provided.
- Browser-driven UI validation was not completed in this environment, so the AntSK creative-path conclusion is based on direct API evidence rather than a full Director UI walkthrough.

### L1 Platform Smoke

| Case | Result | Evidence | Notes |
| --- | --- | --- | --- |
| `A-L1-01` | Deferred by scope | N/A | UI/shared-config endpoint switching was not executed in the API-key-only run. |
| `A-L1-03` | Pass | `GET /v1/models` returned `173` models including `gpt-5.4`, `gpt-image-1`, `sora-2`, and `veo_3_1-fast` | Confirms model discovery works with the provided key. |
| `A-L1-04` | Pass | `POST /v1/chat/completions` with `gpt-5.4` returned `OK` | Minimal direct chat probe succeeded. |
| `A-L1-05` | Pass | `POST /v1/images/generations` with `gpt-image-1` returned `data[0].b64_json` | Minimal image generation probe succeeded. |
| `A-L1-06` | Pass | `POST /v1/videos` with `sora-2` returned task IDs `task_qT9zeDEYpklgsyuHfPNJbFlAm6cGnuQK` and `task_y5wkthuHgbzyKqWFnjDgEba14neMS1du`; follow-up `GET /v1/videos/{taskId}` returned `in_progress` | Confirms video task creation and status polling are both reachable. |

### L2 Account And Ops

- Deferred in this phase because the current run had only an API key and did not include AntSK account login credentials.
- Not executed:
  - `/account` login and self profile
  - token create / enable / disable / delete
  - logs / tasks validation

### L3 Core Flow

| Case | Result | Evidence | Notes |
| --- | --- | --- | --- |
| `A-L3-01` | Pass with fallback | `gpt-5.4` generated a reusable cinematic shot prompt; the same prompt then produced a valid image payload via `gpt-image-1` and a queued video task via `sora-2` | Validates a service-level equivalent of `text -> image -> video task`, but not the full Director UI path. |

### AntSK Notes

- Generated shot prompt:
  - `Close-up cinematic product shot of a ripe yellow banana resting on a studio table, soft directional key light, subtle shadow falloff, clean backdrop, shallow depth of field, 85mm lens, ultra-detailed texture.`
- Image probe result:
  - returned `hasData=true`
  - returned `hasB64=true`
- Video probe result:
  - task creation returned `queued`
  - task status query returned `in_progress`
- Current conclusion:
  - the provided AntSK key is sufficient for direct model discovery, chat, image generation, and video task creation
  - this is enough to establish AntSK as a valid baseline platform for the API-layer core flow

## Xima

### Scope Note

- This phase used the locally configured `XIMA_API_KEY` only.
- `/account` login, token, logs, and tasks were not executed because this phase did not include Xima account credentials.
- A Playwright-driven pure UI validation run was completed on 2026-04-15 against the local Director app at `http://127.0.0.1:3001`.
- That UI run injected the locally configured `XIMA_API_KEY` into browser localStorage to simulate a user who had already configured the current Xima API key in the product.
- The UI conclusion below therefore includes both direct API evidence and a real browser walkthrough for the Stage 01 creative path.
- A later live re-check on 2026-04-14 confirmed that the current Xima key now exposes several `doubao` image/video models. The updated findings below supersede the earlier “no image/video models visible” conclusion.

### L1 Platform Smoke

| Case | Result | Evidence | Notes |
| --- | --- | --- | --- |
| `X-L1-01` | Pass | Default endpoint under test was `https://rebuild.xima.ai` | Confirms the expected Xima endpoint was used for all API-key-only probes. |
| `X-L1-02` | Pass | The locally configured `XIMA_API_KEY` authenticated successfully against the current Xima endpoint | Verified indirectly by successful `models` and `chat` responses. |
| `X-L1-03` | Pass | `GET /v1/models` returned `19` models, including `azure/gpt-5.4` and multiple `doubao` entries | Confirms the current key can reach Xima chat capability and now sees `doubao` image/video-family models. |
| `X-L1-04` | Pass | `POST /v1/images/generations` for `doubao-seedream-5-0-260128` succeeded with `size=2048x2048` and `size=2560x1440`, both returning an image URL | Confirms the current default Xima image route can be aligned to a live `doubao` model when size constraints are respected. |
| `X-L1-05` | Pass | `POST /v1/videos` for `doubao-seedance-1-5-pro-251215` and `doubao-seedance-2-0-260128` both returned queued task IDs; `GET /v1/videos/{taskId}` returned `in_progress` for the new default `doubao-seedance-2-0-260128` probe | Confirms the current default Xima video route can be aligned to a live `doubao` model on the existing `/v1/videos` path. |

### L2 Account And Ops

- Deferred in this phase because the current run used only an API key and did not include Xima account login credentials.
- Not executed:
  - `/account` login and self profile
  - token create / enable / disable / delete
  - logs / tasks validation

### L3 Core Flow

| Case | Result | Evidence | Notes |
| --- | --- | --- | --- |
| `X-L3-01` | Pass | `azure/gpt-5.4` generated a reusable cinematic shot prompt for the same banana test case | Confirms the text-generation portion of the creative path is currently available on Xima. |
| `X-L3-02` | Pass | After switching the product defaults to `doubao`, the same API-key-only environment generated an image successfully via `doubao-seedream-5-0-260128` with the new default `16:9 -> 2560x1440` mapping | Confirms the image portion of the default Xima creative path is now aligned with the live platform capability. |
| `X-L3-03` | Pass | After switching the product defaults to `doubao`, a chained `chat -> image -> video task create + status poll` probe succeeded using `azure/gpt-5.4`, `doubao-seedream-5-0-260128`, and `doubao-seedance-2-0-260128` | Confirms the API-layer default Xima core path is now viable for the tested key/group. |
| `X-L3-04` | Pass | A Playwright-driven browser run completed `home -> new project -> episode editor -> model config -> generate storyboard` and observed a real `POST /v1/chat/completions` returning `200` plus in-app generation progress text | Confirms the Stage 01 Director UI path is now wired to the live Xima backend and not blocked by the new `doubao` defaults. |
| `X-L3-05` | Pass | A later Playwright run filled a real script, completed Stage 01 to persisted storyboard data, wrote an episode with `shots=6`, `characters=1`, `scenes=4`, `props=1`, and then successfully opened both `Stage 03 / 导演工作台` and `Stage 04 / 成片与导出` | Confirms the Xima browser path is no longer limited to “generation started”; Stage 01 can finish to usable shot data and the downstream Stage 03 / Stage 04 shells are reachable with real project state. |
| `X-L3-06` | Pass | In `Stage 03 / 导演工作台`, a browser-driven run switched `SHOT 001` to `首尾帧` mode, generated a real start keyframe, observed `POST /v1/images/generations` returning `200`, and saw the generated image rendered in the workbench | Confirms the first executable media step inside Stage 03 is live for the current Xima key/group. |
| `X-L3-07` | Pass | After fixing the async video API-base drift in `services/ai/videoService.ts` and restarting the local Vite runtime, a fresh Playwright browser run completed `Stage 01 -> Stage 03 -> 首尾帧 -> 起始帧生成 -> 视频生成` and observed `POST https://rebuild.xima.ai/v1/videos` returning `200`, followed by `GET /v1/videos/{taskId}` returning `status=in_progress`, `progress=50` | Confirms the Stage 03 browser-side video action is now routed through the intended Xima `/v1/videos` path instead of the old direct Volcengine browser call. |
| `X-L3-08` | Pass | A later 2026-04-17 browser run completed the full `Stage 01 -> Stage 03 -> Stage 04` closure for `SHOT 001`: it generated a real start keyframe, observed `POST /v1/videos` with HTTP `200`, later observed `GET /v1/videos/{taskId}/content` with HTTP `200`, saw the first-shot state become `videoStatus=completed` with a persisted OPFS `videoUrl`, and finally downloaded a real `segments-zip` export file (`/tmp/第 1 集_segments.zip`, `2560374` bytes) | Confirms the remaining blocker is no longer Stage 04 export closure for the tested browser path. The minimal real export loop is now verified end-to-end. |
| `X-L3-09` | Pass with test harness | A follow-up 2026-04-17 browser run validated the `Stage 04` `master-video` encoder path using a synthetic-but-legal completed project state: a real generated Xima MP4 clip was duplicated across all `12` shots in a fresh episode, the UI showed `100%` ready, and clicking `下载母版视频（WEBM）` produced a real download (`/tmp/Master Export Synthetic Validation_master.webm`, `42053590` bytes) | Confirms the browser-side master stitching/export engine works when the project is fully completed. This is an export-engine validation, not a claim that `12` distinct shots were all rendered end-to-end through the normal creative flow. |

### Xima Notes

- Model list result:
  - returned `19` visible models
  - returned models included `azure/gpt-5.4`
  - returned `doubao` image/video-family models:
    - `doubao-seed-2-0-mini-260215`
    - `doubao-seedance-1-0-pro-fast-251015`
    - `doubao-seedance-1-5-pro-251215`
    - `doubao-seedance-2-0-260128`
    - `doubao-seedance-2-0-fast`
    - `doubao-seedream-4-5-251128`
    - `doubao-seedream-5-0-260128`
- Chat probe result:
  - `azure/gpt-5.4` returned `OK`
- Generated shot prompt:
  - `Close-up cinematic shot of a ripe yellow banana resting on a matte studio table, soft diffused key light, subtle shadows, shallow depth of field, clean minimalist backdrop, 50mm lens, ultra-realistic texture.`
- Updated image probe:
  - `doubao-seedream-5-0-260128` succeeded when `size=2048x2048`
  - `doubao-seedream-5-0-260128` also succeeded when `size=2560x1440`
  - `1024x1024` failed with upstream `InvalidParameter` because the model requires at least `3686400` pixels
  - the older `gemini-3-pro-image-preview` probe still returned `model_not_found`
- Updated video probe:
  - `doubao-seedance-1-5-pro-251215` returned a queued task ID
  - `doubao-seedance-2-0-260128` returned a queued task ID
  - `GET /v1/videos/{taskId}` for the new default `doubao-seedance-2-0-260128` probe returned `status=in_progress`, `progress=50`
  - the older `doubao-seedance-2-0-fast` probe returned `InvalidEndpointOrModel.NotFound`
  - the older `sora-2` probe still returned `model_not_found`
- Default-switch verification on 2026-04-14:
  - product-side default image model was switched to `xima-doubao-seedream-5-0-260128`
  - product-side default video model was switched to `xima-doubao-seedance-2-0-260128`
  - legacy active-model migrations were added for old Xima defaults `gemini-3-pro-image-preview` and `sora-2`
  - local regression tests passed:
    - `node --test tests/ximaDefaultMediaModels.test.ts`
    - `node --test tests/brandPlatformConfig.test.ts tests/currentPlatformService.test.ts tests/modelIdUtils.test.ts tests/defaultChatModelDefaults.test.mjs tests/tokenKeyAvailability.test.mjs`
    - `npm run build`
  - a live chained probe against `https://rebuild.xima.ai` completed successfully:
    - chat: `azure/gpt-5.4` returned a reusable cinematic prompt
    - image: `doubao-seedream-5-0-260128` returned an image URL on the new default `2560x1440` size
    - video: `doubao-seedance-2-0-260128` returned a task ID and subsequent status poll returned `in_progress`
- Pure UI validation on 2026-04-15:
  - local Director UI loaded successfully at `http://127.0.0.1:3001`
  - the browser run completed:
    - home page load
    - `新建项目`
    - `点第一集开始创作`
    - Stage 01 editor open
    - `模型配置` drawer open
  - the UI explicitly showed the new active defaults:
    - image model: `Xima Doubao Seedream 5.0`
    - video model: `Xima Doubao Seedance 2.0`
  - the same browser run injected the configured Xima API key into localStorage and then clicked `生成分镜脚本`
  - the browser observed a real `POST https://rebuild.xima.ai/v1/chat/completions` response with HTTP `200`
  - after the click, the page entered real generation state and displayed progress text including:
    - `开始解析剧本结构`
    - `正在生成角色/场景/道具视觉提示词`
    - `正在生成全局美术指导文档`
    - `正在生成分镜列表`
    - `开始生成分镜：分镜 1-12/12`
  - while Stage 01 generation was still running, clicking `阶段 02 / 角色与场景` triggered a leave-confirmation dialog warning that switching pages would lose current generation data
  - this is treated as expected workflow protection, not as a Stage 02 navigation failure
  - a later Stage-completion probe used a fresh browser state, selected `30秒 (广告)`, filled a short real script, and clicked `生成分镜脚本`
  - that run completed in about `2.3m` and produced:
    - `shots=6`
    - `characters=1`
    - `scenes=4`
    - `props=1`
  - the same run observed `12` successful `POST https://rebuild.xima.ai/v1/chat/completions` responses with HTTP `200`
  - after Stage 01 completed, the browser successfully opened:
    - `Stage 03 / 导演工作台`
    - `Stage 04 / 成片与导出`
  - inside `Stage 03`, the UI rendered real storyboard cards from the generated episode:
    - `SHOT 001` through `SHOT 006`
    - visible quality badges such as `评分 98 · 通过` and `评分 100 · 通过`
    - a toolbar status of `0 / 6 完成`, which is consistent with “storyboard generated but no keyframes/videos rendered yet”
  - this means the previous Stage 03 empty-state conclusion has been superseded for the tested path: once Stage 01 is allowed to finish, Stage 03 can open with real shot data
  - `Stage 04` also opened successfully with the same generated episode, so its remaining gap is no longer page entry but downstream render/export completion
  - a later Stage 03 media probe on 2026-04-15 confirmed:
    - `SHOT 001` can generate a real start keyframe in the browser workbench
    - the browser observed `POST /v1/images/generations` with HTTP `200`
    - the generated start-frame image was rendered back into the `起始帧` panel
  - a later repair-and-retest run on 2026-04-16 identified and fixed the remaining browser-side video blocker:
    - root cause: `generateVideo()` correctly resolved the Xima alias model, but `generateVideoAsync()` recalculated `apiBase` from the raw request model `doubao-seedance-2-0-260128`, which drifted the browser call back to direct `Volcengine Ark`
    - symptom before fix: browser-side `POST https://ark.cn-beijing.volces.com/v1/videos` failed with CORS and surfaced `视频生成失败: Failed to fetch`
    - fix: keep the already resolved Xima `apiBase` when async video generation uses a `doubao` API model name
    - after restarting the local Vite runtime and rerunning the same browser path, the UI observed:
      - `POST https://rebuild.xima.ai/v1/videos` with HTTP `200`
      - returned task id `task_7FyAMcU8cDD89Eg059tneN8o86VRRqjC`
      - follow-up `GET https://rebuild.xima.ai/v1/videos/task_7FyAMcU8cDD89Eg059tneN8o86VRRqjC` returned `status=in_progress`, `progress=50`
    - during the successful rerun, the persisted first-shot state showed:
      - `videoModel = xima-doubao-seedance-2-0-260128`
      - `videoStatus = generating`
  - an earlier Stage 04 closure attempt on 2026-04-17 initially looked stuck:
    - the browser created `task_KJpyJZPrfMEO8DyNnN42xpzUFitLmyh8`
    - repeated `GET /v1/videos/{taskId}` responses stayed at `status=in_progress`, `progress=50`, `metadata.url=""` during that observation window
    - at that point the browser-side episode state still showed:
      - `firstShot.videoStatus = generating`
      - `firstShot.videoUrl = null`
  - a follow-up 2026-04-17 browser run kept the same flow alive long enough to close the export loop:
    - `Stage 01` completed with `shots=12`
    - `SHOT 001` switched to `首尾帧`
    - `POST https://rebuild.xima.ai/v1/images/generations` returned `200`
    - the first-shot start frame persisted and the browser then triggered video generation
    - `POST https://rebuild.xima.ai/v1/videos` returned `200`
    - returned task id `task_2s4M3wI4ltMgB0rWwpHJCuhQIqWn0EMM`
    - the browser observed repeated `GET /v1/videos/task_2s4M3wI4ltMgB0rWwpHJCuhQIqWn0EMM` polls before the same session later received:
      - `GET /v1/videos/task_2s4M3wI4ltMgB0rWwpHJCuhQIqWn0EMM/content` with HTTP `200`
    - local episode state then transitioned to:
      - `firstShot.videoStatus = completed`
      - `firstShot.videoUrl = opfs://video/...shot-1...mp4`
    - with that persisted `videoUrl`, the browser opened `Stage 04`, switched export mode to `segments-zip`, and completed a real download:
      - `/tmp/第 1 集_segments.zip`
      - file size `2560374` bytes
  - a separate 2026-04-17 export-engine validation then covered the `master-video` path:
    - a real generated Xima MP4 clip was first downloaded out-of-band from `/v1/videos/{taskId}/content`
    - a fresh episode was created in the browser and patched to a fully completed legal state with `12` shots, each pointing at that same real video clip
    - after reloading, `Stage 04` showed:
      - `100%`
      - `预览视频 (12/12)`
      - enabled `下载母版视频（WEBM）`
    - clicking the master export button completed a real browser download:
      - `/tmp/Master Export Synthetic Validation_master.webm`
      - file size `42053590` bytes
    - this validates the master stitching/export engine itself without having to wait for `12` independent video renders
  - the only residual platform-side observation from that successful run is status-field semantics:
    - a direct API probe during the same task still returned `status=in_progress`, `progress=50`, `completed_at` populated, and `metadata.url=""`
    - despite that, the browser later received `/content` successfully and completed the export loop
    - this should now be treated as a status-semantics clarification point rather than a core-flow blocker
- Residual UI observation:
  - `bigbanana_model_registry` already reflected the new active `doubao` defaults during the browser run
  - `bigbanana_model_config` text content did not yet obviously contain the same `doubao` identifiers in that browser snapshot
  - this did not block the real UI generation path, but it is worth keeping in mind as a minor state-consistency follow-up
- Current conclusion:
  - the current Xima key supports model discovery and chat generation
  - the current Xima key now exposes usable `doubao` image and video models in the same API-key-only environment
  - the product-side default Xima image/video mappings have now been switched to those live `doubao` models
  - the pure UI Stage 01 path is now also verified against the live Xima backend
  - Stage 01 is now verified not only to start, but to finish to usable storyboard data for the tested script path
  - Stage 03 and Stage 04 page entry are also verified against a real generated episode
  - Stage 03 keyframe generation is verified live
  - Stage 03 browser-side video task creation is also verified through the intended Xima `/v1/videos` path
  - the remaining gaps for Xima are therefore no longer model-default alignment, basic stage navigation, Stage 03 video creation, Stage 04 `segments-zip` closure, or the browser-side `master-video` stitching engine
  - the remaining work is now:
    - account/login-dependent product paths
    - a full natural-path validation where multiple distinct shot videos are all rendered through the normal creative flow and then exported as one master
    - platform confirmation of video-task status semantics when `/content` becomes available later than the status payload suggests

## Comparison

| Area | AntSK | Xima |
| --- | --- | --- |
| Model discovery | Pass, `173` visible models | Pass, `19` visible models |
| Chat | Pass | Pass |
| Image | Pass | Pass |
| Video | Pass at task creation + status polling level | Pass at task creation + status polling level |
| Pure UI path | Not executed in this phase | Pass through `home -> project -> episode -> Stage 01 generate -> Stage 03 -> Stage 04`, with real storyboard data observed; Stage 03 keyframe generation and Stage 04 `segments-zip` export closure pass on the normal path, and `master-video` export is separately validated through a synthetic completed-project harness backed by a real generated clip |
| Account/login-dependent checks | Not executed in this API-key-only phase | Not executed in this API-key-only phase |
| Core-flow conclusion | API-layer core flow is viable | API-layer plus browser-side `Stage 01 -> Stage 03 -> Stage 04` flow are viable for the tested key/group after switching to `doubao` defaults, including browser-side video task creation through Xima `/v1/videos`, a real `segments-zip` export download, and a separately validated `master-video` stitching/export path |

## Recommendation

- Keep `AntSK` as the current baseline platform when validating API-layer core-flow regressions.
- Use `Xima` in this report as the verification target for chat-path validation and for confirming whether the current key/group exposes the newly added `doubao` models.
- Keep the current Xima default image/video mappings on the verified `doubao` models.
- Treat the remaining Xima work as account-path verification plus broader ops coverage and a future all-shots natural-path export soak, not as a Stage 01 model-routing, Stage 03 keyframe, Stage 03 video-task creation, `segments-zip`, or browser-side `master-video` engine blocker.

## Progress Snapshot

- Done
  - Xima default image/video routing was switched to verified `doubao` models.
  - API-layer `chat -> image -> video task create + status poll` is verified for both AntSK and Xima.
  - Xima pure UI path is verified through:
    - `Stage 01` storyboard generation
    - `Stage 03` start-frame generation
    - `Stage 03` browser-side video task creation
    - `Stage 04` real `segments-zip` export download
  - `Stage 04` browser-side `master-video` stitching/export engine is verified with a real-media harness.
  - `/account` token flow has been refined: both `Copy` and `Set as project key` now fetch the plaintext token via `POST /api/token/:id/key` before copying or writing the local project API key. Manual platform copy is now a fallback path only.

## TODO

- Product / integration
  - Verify `/account` login-state path end-to-end with real Xima account credentials.
  - Run one longer natural-path soak where multiple distinct shots each finish their own video render before a final master export.
- Platform follow-up
  - Confirm whether token list responses should continue returning masked `key` values now that `POST /api/token/:id/key` is the intended reveal path for both copy and project-key actions.
  - Confirm video-task status semantics when `/content` becomes available later than the task status payload suggests.

## Final Conclusion

- The current AntSK API key is sufficient to prove an API-layer equivalent of `text -> image -> video task creation + status polling` can run successfully.
- The current Xima API key is sufficient to prove model discovery, chat generation, `doubao` image generation, `doubao` video task creation, status polling, a real Stage 01 browser generation path, successful browser entry into Stage 03 / Stage 04 with real storyboard data, and live Stage 03 keyframe generation for the tested key/group.
- The strongest current comparison is therefore:
  - `AntSK`: usable as the baseline capability platform
  - `Xima`: now exposes `doubao` image/video capability, the product-side default mapping has been aligned, Stage 01 can finish to storyboard output, Stage 03 browser-side keyframe and video generation are live, the tested browser path reaches a real `Stage 04 segments-zip` download, and the `master-video` export engine is also validated with a real-media harness; the current remaining gaps are primarily login/account-dependent product flow, platform task-status semantics, and a future all-shots natural-path soak
