# Seedance 官方视频连续性任务计划

## 目标

使用用户提供的 Seedance 官方 API key，按官方视频生成任务 API 直接验证小兽视频连续性。

本任务从旧 `video-generation-official-pack-continuity` 中拆出，作为新的独立任务记录。旧任务中的 gateway `/v1/videos`、AntSK、Apiflow 和历史失败产物只作为背景，不再混入本任务的验收结论。

## Workflow Check

- 已读取 `docs/governance/workflow.md`。
- 已读取 `docs/governance/coding-workflow.md`。
- 当前阶段：`task recording only`。
- 本轮只创建任务记录，不实现 runner，不调用 provider，不消耗额度。
- 用户已提供 Seedance 官方 API key；该 key 只允许作为运行时凭据使用，不写入任何仓库文件、manifest、日志或最终报告。

## Understanding

- 用户要验证的是：使用 Seedance 官方视频生成 API，而不是当前项目已有 `/v1/videos` gateway route。
- 用户要求两类生成方式：
  - 首尾帧方式：按官方 `content[]` 图片 `role: "first_frame"` / `role: "last_frame"` 发送。
  - 九格方式：使用已验收九格图作为视觉参考，让模型按九格阅读顺序生成连续视频。
- 验收目标不是“任务创建成功”，而是真实视频抽帧中 Xiaoshou 是否保持同一角色身份。

## Assumptions

- 运行时凭据名称暂定为 `SEEDANCE_OFFICIAL_API_KEY`，只在命令环境中临时注入。
- 官方任务 API 使用 `contents/generations/tasks` create/get 流程。
- 官方文档确认首尾帧 role 为 `first_frame` / `last_frame`。
- 官方文档未确认 `storyboard_sequence` 作为合法 role，因此九格路线默认使用官方已确认的图片参考结构，不自造未验证 role。
- 如果官方 API 对 data URL、TOS URL 或公网 URL 有限制，先记录 blocked，不把 blocked 写成 fail。

## Non-goals

- 不修改产品主链路。
- 不把实验 route 迁移到 `services/ai/videoService.ts`。
- 不继续使用 AntSK/Xima `/v1/videos` 作为本任务的官方验证。
- 不写入或提交用户提供的真实 API key。
- 不用 deterministic 2D、canvas、像素复用或非视频模型方案。

## Success Criteria

- 每个 run 都记录：
  - request route type
  - model
  - input assets path/hash
  - request body summary without secret
  - task id
  - final status
  - output video path/hash
  - extracted review frames
  - contact sheet
  - manual verdict
- 至少完成以下两条真实视频 run：
  - Seedance official Y same-frame first/last litmus。
  - Seedance official W storyboard-grid reference run。
- 只有真实视频抽帧保持 approved Xiaoshou 身份，才允许写 `pass`。

## Failure Criteria

- 角色被重设计、物种变化、脸部结构变化、身体比例变化、丢失关键配件或构图严重偏离。
- 只返回 task id 或 video URL，但没有抽帧和人工 verdict。
- 使用 `/v1/videos` gateway route 冒充官方 API。
- 任何 secret 出现在仓库文件、manifest 或最终总结中。

## Acceptance Inputs

当前默认输入：

- `targetPanel08`: `docs/plans/video-generation-official-pack-continuity/artifacts-video-quality-research/target-pack-v1/target-panel-08.png`
- `targetPanel09`: `docs/plans/video-generation-official-pack-continuity/artifacts-video-quality-research/target-pack-v1/target-panel-09.png`
- `targetStoryboard`: `docs/plans/video-generation-official-pack-continuity/artifacts-video-quality-research/target-pack-v1/target-storyboard.png`
- baseline verdict: `docs/plans/video-generation-official-pack-continuity/artifacts-keyframe-pivot/phase-alpha-prime/target-pack-baseline-verdict.json`

## Task List

- [x] 创建新的独立任务目录 -> verify: `docs/plans/seedance-official-video-continuity/`
- [x] 清理旧任务中的误导性运行口径 -> verify: targeted `rg` 不再命中旧任务非 artifact 文档中的旧命名
- [ ] 定义 official request runner 最小边界 -> verify: Implementation Gate 明确文件、命令和 secret 处理
- [ ] 实现 Seedance official research-only runner -> verify: dry-run 输出 sanitized request summary，且不包含 key
- [ ] Y same-frame 首尾帧 run -> verify: same `targetPanel08` as `first_frame` and `last_frame`，生成 MP4、抽帧、contact sheet、manual verdict
- [ ] Y panel08-to09 首尾帧 run -> verify: `targetPanel08` as `first_frame` and `targetPanel09` as `last_frame`，生成 MP4、抽帧、contact sheet、manual verdict
- [ ] W 九格参考 run -> verify: `targetStoryboard` 作为官方图片参考，prompt 明确 left-to-right/top-to-bottom、一格一镜、输出不能是拼贴图，生成 MP4、抽帧、boundary frames、contact sheet、manual verdict
- [ ] 汇总结论 -> verify: `progress.md` 和 `findings.md` 记录 pass/fail/blocked 及下一步

## Implementation Gate

当前阶段：`task recording only`。

本次最小边界：

- 创建新的任务记录。
- 清理旧任务中误导性的旧命名运行口径。
- 明确后续官方 Seedance 验证的成功/失败标准。

本次不会做：

- 不实现脚本。
- 不调用 Seedance provider。
- 不消耗额度。
- 不写入 API key。
- 不修改产品代码。

后续进入实现前必须再次确认：

- 当前 phase。
- 要新增或修改哪些脚本和测试。
- 运行时如何注入 API key 且不落盘。
- 成功标准、失败标准和验证命令。
- 是否允许现在调用真实 provider。
