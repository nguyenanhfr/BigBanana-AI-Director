# Change Proposals

当前目录用于保存增量变更。

每个 change 应有独立目录，用于保存该变更的：

- `proposal.md`
- `design.md`
- `tasks.md`
- `specs/`

只有在某个功能、行为或结构变更被明确后，才创建对应的 change；不要为了占位而创建空的或伪造的变更目录。

## Recommended Task Style

`tasks.md` 建议尽量写成“任务 -> verify”的形式，让执行和验收直接对应。

例如：

- `[ ] 调整 StageDirector 参考图优先级 -> verify: 角色锚点在 slot 受限时仍优先于场景图`
- `[ ] 修复角色定妆状态判断 -> verify: referenceImage alone 不显示官方定妆完成`
- `[ ] 调整 DTO 校验 -> verify: 非法输入测试通过`

## Before Coding

进入代码实现前，先结合当前前端 stack profile 阅读：

- [workflow.md](../../docs/governance/workflow.md)
- [coding-workflow.md](../../docs/governance/coding-workflow.md)
- [frontend-web.md](../../docs/stacks/frontend-web.md)

说明：

- design/spec 固定要做什么。
- stack profile 决定如何实现和如何验证。
- 不要把一次性验收产物当成稳定基线。
