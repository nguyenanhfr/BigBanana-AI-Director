# Workflow

## 适用范围

本工作流适用于：

- 业务功能开发
- API 设计与变更
- 生成链路、状态流转和资源引用优先级调整
- 非平凡重构
- 需要测试、验收或归档留痕的工作

## 执行原则

这套工作流默认叠加四条执行原则：

1. `Think Before Coding`
   先显式假设、歧义和取舍，不静默猜测。
2. `Simplicity First`
   先做满足当前需求的最小实现，不提前过度工程。
3. `Surgical Changes`
   只改必须改的范围，只清理由本次改动造成的无用内容。
4. `Goal-Driven Execution`
   先定义成功标准，再通过测试或检查循环验证。

## 标准流程

### Step 1: Clarify

先明确：

- 背景
- 目标
- 非目标
- 边界
- 验收方式
- 当前假设
- 当前不确定点

如果任务不清晰，先做澄清和设计，不直接写代码。

### Step 2: Design

先形成设计结论，再进入实现。

对于模糊、跨模块、有风险或会影响边界的工作，优先写入：

- `docs/superpowers/specs/<date>-<topic>-design.md`
- 或 `openspec/changes/<change-name>/design.md`

设计里至少回答：

- 为什么做
- 做到哪里
- 明确不做什么
- 有哪些方案可选
- 默认推荐哪种方案
- 风险在哪里
- 为什么当前方案比更复杂的方案更合适

### Step 3: Spec / Plan

当设计稳定后，再固化执行事实：

- 已沿用 `docs/superpowers` 的任务，继续使用 `docs/superpowers/plans/`
- 需要持续记录验收和发现的任务，使用 `docs/plans/<topic>/`
- 新的长期行为事实，优先写入 `openspec/specs/`
- 新的增量行为变更，优先写入 `openspec/changes/<change-name>/`

说明：

- 如果工具配置和命令尚未验证，就先用文档说明和目录结构承接职责。
- 不要伪造未验证的配置格式或工具行为。

### Step 4: Implement

进入实现前必须先通过 Implementation Gate。

Implementation Gate 要求：

- 当前工作已经完成必要的 clarify / design / spec / plan。
- 已明确本次实现的最小边界和非目标。
- 已明确成功标准、失败标准和验证方式。
- 已列出预计修改的文件或模块。
- 用户已经明确允许现在改代码。

如果用户仍在 review 方案、纠偏产品定义、讨论验收口径或要求“先整理方案”，不得进入实现。不能因为工作区干净、已有分支、已有计划文档或刚完成一次提交，就自动开始编码。

实现阶段要求：

- 按已确认设计推进
- 先读取当前项目的 stack profile：[frontend-web.md](../stacks/frontend-web.md)
- 小步提交
- 不随意扩大范围
- 优先让改动保持可审查和可回退
- 不顺手重构无关模块、注释或格式
- 如果发现无关问题，可以记录，但不要借机扩大 diff

编码阶段的具体执行方式见 [coding-workflow.md](coding-workflow.md)。

### Step 5: Verify

验证要求：

- 实现前先想清楚成功标准
- 运行当前技术栈下适当的测试或检查
- 如果当前工作没有可运行代码，或验证条件暂不具备，明确说明原因
- 将验证结果写入进度记录或最终说明
- 对 bug fix、校验和状态流转变更，优先给出可复现或可断言的检查方式

当前项目常用验证：

```bash
npm run check:utf8
npm run build
node --test <targeted-test-files>
```

### Step 6: Align and Archive

完成前确认：

- 代码与规格一致
- 文档与实现一致
- 边界没有偷偷扩大
- 后续可继续追踪
- 重要验收结论已写入 `docs/plans/<topic>/progress.md` 或对应报告
