# AGENTS.md

## 默认沟通

- 解释、计划、总结默认使用简体中文。
- 代码、标识符、API 字段、SQL、CLI 命令、文件名保持英文。
- 对非 trivial 任务，先给出：
  1. understanding
  2. assumptions
  3. plan

## 项目定位

当前仓库是 `Xima AI Director`，面向剧本拆解、角色定妆、分镜规划、关键帧控制和视频合成等流程。

默认工程栈：

- React 19
- TypeScript
- Vite
- Node `node:test`
- 文档与规格：`docs/`、`docs/superpowers/`、`docs/plans/`、`openspec/`

## 工作方式

对业务功能、行为变更、接口变更、状态流转变更或非平凡重构，默认按以下顺序推进：

1. 先阅读当前仓库上下文、相关文档和已有实现。
2. 先澄清目标、边界、非目标和验证方式。
3. 先补设计、治理文档或规格，再进入实现。
4. 进入编码阶段时，按 `docs/governance/coding-workflow.md` 结合 `docs/stacks/frontend-web.md` 推进。
5. 保持小步、可审查、可回退。
6. 能跑测试就跑测试；不能跑时明确说明原因。
7. 完成前确认代码、文档、规格一致。

## Workflow Priority

- 本项目工作流以 `docs/governance/workflow.md` 和 `docs/governance/coding-workflow.md` 为准。
- Codex / Superpowers skills 只能作为辅助参考，不能替代本项目 workflow。
- 当外部 skill（例如 `writing-plans`）与本项目 workflow 不一致时，必须优先遵循本项目 workflow。
- 进入设计、计划、实现或验收前，必须先读取并遵循：
  - `docs/governance/workflow.md`
  - `docs/governance/coding-workflow.md`
- 不得因为使用了 `writing-plans` 就默认把计划写到 `docs/superpowers/plans/`，除非本项目 workflow 或用户明确要求。

## Workflow Check

对非 trivial 任务，进入设计、计划、实现或验收前，先显式确认：

1. 已读取 `docs/governance/workflow.md`。
2. 已读取 `docs/governance/coding-workflow.md`。
3. 本次是否需要 design / spec / plan / `docs/plans` 记录。
4. 本次成功标准、失败标准和验收方式是什么。
5. 本次是否允许现在改代码，还是需要先整理方案并等待确认。

## Implementation Gate

当任务处于纠偏、方案、设计、计划、review 或验收口径讨论阶段时，默认不允许进入产品代码实现。

从“方案/文档/排查”切换到“实现/测试/验收”前，必须先显式输出并等待用户确认：

1. 当前阶段是什么。
2. 本次要实现的最小边界是什么。
3. 本次不会做什么。
4. 会修改哪些文件或模块。
5. 成功标准、失败标准和验证命令是什么。
6. 用户是否明确允许现在改代码。

如果用户没有明确回复允许改代码，只能继续做分析、设计、计划、文档或问题拆解。不能因为工作区干净、已有 phase list、已有计划文档或提交完成，就自动进入实现。

## 执行原则

### 1. Think Before Coding

- 不静默假设；有不确定点先显式写出假设。
- 有多个合理解释时，先给默认建议和取舍。
- 如果需求方向或范围有风险，直接指出并给更小的可执行方案。

### 2. Simplicity First

- 默认采用满足当前需求的最小实现。
- 不为单次使用提前引入抽象层。
- 不预加未被需求要求的配置项、扩展点或通用能力。

### 3. Surgical Changes

- 只改与当前任务直接相关的代码和文档。
- 不顺手重构相邻模块、注释、格式或无关逻辑。
- 只清理由本次改动直接造成的无用代码。

### 4. Goal-Driven Execution

- 实现前先定义成功标准和验证方式。
- 多步骤任务尽量写成“步骤 -> verify”的形式。
- bug fix、校验、状态流转等改动，优先转成可验证测试或明确检查项。

## 规格与文档

- `docs/governance/` 说明本项目治理方式和 coding workflow。
- `docs/stacks/` 保存当前前端工程栈约定。
- `docs/superpowers/specs/` 保存已经形成的设计方案。
- `docs/superpowers/plans/` 保存已经形成的实施计划。
- `docs/plans/` 保存复杂任务的持续进度、发现和验收记录。
- `openspec/specs/` 保存稳定基线事实。
- `openspec/changes/` 保存未来功能或行为变更记录。

不要伪造未经验证的工具能力、命令、协议或配置格式。

## 验证要求

默认优先使用当前项目已有命令：

```bash
npm run check:utf8
npm run build
node --test <targeted-test-files>
```

说明：

- 修改共享逻辑、状态流转、生成链路或提示词组装时，优先补 `node:test`。
- 修改 UI/交互时，至少做构建验证；有明确流程风险时补浏览器或脚本验收。
- 修改文档时，至少检查链接、目录位置和现有 docs 约定。

## Git 协作

- 默认从当前工作分支创建 `codex/<task-name>` 分支。
- 不回退用户未提交改动。
- 不使用 destructive git 命令，除非用户明确要求。
- 默认只向用户自己的 fork 仓库 `zeromill33/BigBanana-AI-Director` 推送分支；不得向上游仓库 `GitXarmoron/BigBanana-AI-Director` 推送代码或创建 PR，除非用户明确授权。
