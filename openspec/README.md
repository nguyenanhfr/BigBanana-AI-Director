# OpenSpec Skeleton

当前目录用于承载仓库内的规格事实。

本仓库已经存在 `docs/superpowers/` 和 `docs/plans/`，这些历史设计、计划和验收记录继续有效。`openspec/` 用于未来更稳定的基线事实和增量变更记录。

## Structure

```text
openspec/
├─ README.md
├─ specs/
└─ changes/
```

## Directory Responsibilities

- `specs/`
  - 保存稳定的基线事实
  - 用于描述系统长期成立的约束、能力和行为

- `changes/`
  - 保存增量变更
  - 用于描述某次功能、行为或结构调整的 proposal/design/tasks/spec

## Why `config.yaml` Is Not Added Yet

当前尚未验证实际 `OpenSpec` CLI 初始化命令和配置格式。

为了避免伪造不准确的 schema，本阶段先只建立目录和职责说明。后续在验证真实工具行为后，再补：

- `openspec/config.yaml`
- change 模板
- 具体 CLI 使用说明
