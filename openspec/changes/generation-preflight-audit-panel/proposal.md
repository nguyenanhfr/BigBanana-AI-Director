# Change Proposal: generation-preflight-audit-panel

## Why

Audit 最初解决的是九宫格图片和视频生成不可见的问题：系统内部做了 prompt assembly、reference routing、model capability routing 和 fallback，但用户看不到最终发给 provider 的内容。

最新产品复盘确认：当前 Audit 仍偏工程排查窗口，真人创作者难以用它完成审计。它暴露了 `identityReference`、`frameRoute`、provider field、JSON 等工程事实，却没有清楚回答：

- 本次是否可以继续生成？
- 哪些输入是用户可以修改的？
- 哪些内容是系统固定规则或自动追加约束？
- 哪些参考图真的传给 provider？
- 哪些只是 prompt 文案、候选资源或被丢弃？
- 如果有风险，用户应在哪里处理？

同时，现有 Audit 覆盖也不完整。可见入口主要只有导演工作台里的九宫格图片和视频生成；`剧本与故事`、`角色与场景`、关键帧、配音和多个文本辅助流程尚未形成统一 audit 能力。

## Product Goal

把 Audit 从“AI 编程工程师的 bug 渠道”升级为“创作者可理解的生成准备与验收辅助能力”。

核心原则：

> Audit 只解释风险和证据，不额外阻断生成主流程；用户必须能看懂最终 provider 输入从哪里来、自己能改哪里、系统自动加了什么、哪些内容会影响后续验收。

## Scope

本 change 的完整目标包含四层能力。

1. **产品纠偏**
   - Audit 不再被设计为新的审批 gate。
   - 顶部状态从工程 `READY / WARNINGS / BLOCKED` 翻译成人类 readiness：`可生成` / `有风险，仍可生成` / `缺少必要输入`。
   - warning 默认不阻断生成，但结果需要人工复核，且不能直接作为官方验收依据。
   - Audit 只解释已有生成请求，不修改主流程 prompt 模板、拼接顺序、reference routing、model/provider 选择或 fallback。
   - UI 只用 compact indicator 和按需 drawer 承载 Audit，不把每个流程入口都变成审计入口。
   - Settings 提供全局开关隐藏主流程中的非必要 Audit 提示，但不关闭后台审计记录。

2. **Prompt 来源拆解**
   - 按 `用户可修改`、`项目配置`、`系统固定规则`、`自动追加约束`、`实际发送给 provider` 拆解 prompt。
   - 不把内部模板规则伪装成 provider-level `system prompt`。
   - 只有 provider payload 真实含 `role: system` 时，才显示 `System message`。

3. **全流程覆盖规划**
   - `剧本与故事`：剧本输入、结构解析、视觉提示词补全、分镜列表生成、续写/改写、风格图推断。
   - `角色与场景`：角色/场景/道具图生成、角色标准图上传解析、角色定妆九宫、official pack、素材库复用。
   - `导演工作台`：九宫 panel 文案、九宫图片、关键帧、视频。
   - `成片与导出`：配音、manifest/export summary。

4. **实现闭环**
   - 继续保留 prepared request boundary，确保 audit 和真实 provider payload 同源。
   - 生成产物写入 compact audit summary，用于后续人工验收、manifest 和工程排查。
   - 高风险路径优先完整 Audit；文本辅助路径使用轻量 Prompt 来源记录；配音/导出使用参数摘要。

## Non-Goals

本 change 不包含：

1. 修复九宫格分镜语义或视频角色漂移。
2. 承诺 provider 支持多图角色参考。
3. 新增动作资产生产体系。
4. 重写现有 prompt 模板系统。
5. 借 Audit 优化顺手增强产品侧 prompt 能力、prompt wording、拼接方式或 provider payload 语义。
6. 把所有辅助按钮都改成重型审计弹窗。
7. 在方案整理阶段进入产品代码实现。
8. 用 Settings 开关关闭 metadata、manifest 或 artifact review 所需的后台审计记录。

## Expected Impact

完成后：

- 用户能在生成前看懂“本次会怎么生成”，而不是只看到工程字段。
- 用户不需要在主流程中持续看到 Audit；默认只看到轻量入口，高级详情按需打开。
- 不想看 Audit 的用户可以在 Settings 关闭主流程提示，同时保留验收和排查记录。
- 用户能区分 reference 是 `sent as reference`、`prompt-only`、`candidate-only`、`dropped` 还是 `ignored by route`。
- 用户能看到 prompt 哪些段落来自自己的描述，哪些来自项目配置，哪些是系统固定规则或自动追加约束。
- 角色、场景、道具、定妆包、关键帧、视频的生成产物都能追踪来源和验收风险。
- 剧本解析、视觉提示词补全、分镜生成等结构化 pipeline 能留下可审阅的输入摘要、输出 diff 和下游影响。
- 技术排查仍可通过高级详情查看 provider payload、sourceAssetId、digest 和 sanitized JSON。

## Verification Intent

工程验证：

- targeted `node:test` 覆盖 audit snapshot / prompt section / provider payload 同源。
- targeted tests 或 source scan 证明 Audit 改动没有改变主流程 prompt / reference / model / provider options 语义。
- source scan 覆盖 StageScript、StageAssets、StageDirector 的新 audit 接入点。
- `npm run check:utf8`、`npm run build` 通过。

产品验收：

- 非工程用户不展开 JSON，也能回答：能不能生成、风险是什么、我能改哪里、哪些参考图实际发送。
- 在 `剧本与故事` 阶段，用户能看到结构化输出由哪些输入、模型和配置产生。
- 在 `角色与场景` 阶段，用户能看到角色/场景/道具图、定妆九宫和 official pack 的来源、prompt、参考图和验收状态。
- 在 `导演工作台` 阶段，九宫图、关键帧、视频都能解释最终 provider 输入和官方保真风险。
