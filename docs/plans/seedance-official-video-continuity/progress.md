# Seedance 官方视频连续性进度

## 2026-05-06

### Task Created

- 新任务已创建：`docs/plans/seedance-official-video-continuity/`。
- 任务目标：使用 Seedance 官方视频生成任务 API，按官方首尾帧和九格参考方式生成真实视频，并人工判断 Xiaoshou 是否偏移。
- 当前只记录任务，不运行 provider。

### Secret Handling

- 用户已在对话中提供 Seedance 官方 API key。
- 该 key 不写入任何仓库文件。
- 后续实现和运行时只允许通过临时环境变量注入。
- 任何 request manifest、response manifest、progress、findings、final summary 都不得包含 key。

### Scope Reset

- 本任务不再沿用 `/v1/videos` gateway route 作为官方验证。
- 本任务不再使用 AntSK/Xima gateway 结果作为 pass/fail 依据。
- 旧任务中的历史失败产物仍可作为背景，但不会决定本任务 verdict。

### Current Status

- 新任务记录：complete。
- 旧任务误导性运行口径清理：complete。
- Seedance official runner：not started。
- 真实视频生成：not started。
- Product Gate：closed。

### Verification

- targeted secret / legacy naming scan：无命中。
- `npm run check:utf8`：通过，968 files checked。
- `git diff --check`：通过。
- 后续实现时补 targeted `node:test`。
