# Project Governance

## 目标

为 `Xima AI Director` 建立一套从需求、规格、实现到验证的 AI Coding 工作方式，使后续 coding 工作不只依赖临时会话上下文。

## 治理范围

当前治理覆盖：

- 项目级 agent 行为
- 设计文档、实施计划和任务进度记录
- 前端工程栈下的实现与验证
- 功能、接口、状态流转和非平凡重构

当前不覆盖：

- 企业中央规范仓库
- 多仓协同规则
- 未经验证的 OpenSpec CLI 配置

## 治理层次

### 1. Project Layer

位置：`AGENTS.md`

职责：

- 定义默认沟通语言和交付方式
- 定义非 trivial 工作的必经流程
- 定义当前项目共通的执行原则

### 2. Governance Docs Layer

位置：`docs/governance/`

职责：

- 解释项目治理方式
- 解释工作流闸门
- 解释编码阶段如何按当前技术栈执行和验证

### 3. Stack Profile Layer

位置：`docs/stacks/`

职责：

- 保存当前 React / TypeScript / Vite 项目的默认工程约定
- 将技术栈专属约束与通用治理规则分离

### 4. Existing Design Layer

位置：

- `docs/superpowers/specs/`
- `docs/superpowers/plans/`
- `docs/plans/`

职责：

- 保存已经形成的设计方案、实施计划和复杂任务进度
- 承接当前项目已有的任务组织方式

### 5. Spec Layer

位置：`openspec/`

职责：

- `openspec/specs/` 保存稳定基线事实
- `openspec/changes/` 保存未来增量变更事实

说明：

- 当前先建立目录职责，不伪造未验证的 OpenSpec CLI schema。
- 已存在的 `docs/superpowers` 不迁移、不删除；未来新变更可逐步用 `openspec/changes/` 固化事实。

## 必须走完整流程的工作

以下工作默认走完整治理流程：

- 新业务功能
- 修改已有业务行为
- 接口变更
- 状态流转变更
- 生成链路、prompt routing、资源引用优先级等核心逻辑变更
- 非平凡重构
- 影响验收或可追溯性的改动

完整流程进入编码阶段时，使用 [coding-workflow.md](coding-workflow.md) 将设计、规格、实现计划和验证步骤串起来。

## 可以轻量处理的工作

以下工作通常可以轻量处理，但仍需说明影响面：

- 文档修订
- 拼写修正
- 非行为性注释优化
- 不改变运行行为的格式调整

## 核心原则

1. 先澄清，再设计，再实现。
2. 文档与规格优先于复杂实现。
3. 小步、可审查、可验证优先。
4. 通用规则与单次任务记录保持分离。
5. 未验证的工具能力不猜测、不伪造。
