# Coding Workflow

## 目的

本文档把 `ai-coding-bootstripe` 的可复用 coding 规范迁移到当前项目，并按 `Xima AI Director` 的技术栈落地。

迁移后的规则保留 bootstripe 的核心方式：

1. 先明确边界和规格。
2. 再按当前技术栈执行。
3. 小步实现、测试、对齐文档。
4. 复杂任务持续记录进度和验收。

## 当前技术栈

- React 19
- TypeScript
- Vite
- Node `node:test`
- 本地文档体系：`docs/`、`docs/superpowers/`、`docs/plans/`
- 规格骨架：`openspec/`

## 适用范围

适用于以下工作：

- 新业务能力
- UI 工作流和状态流转变化
- AI 生成链路、prompt 组装、参考图优先级等核心行为变化
- API、部署、回滚和配置变更
- 非平凡重构
- 需要验收记录或后续复盘的工程改动

以下工作通常不需要完整 coding workflow：

- 拼写修正
- 链接更新
- 不改变语义的排版调整
- 单行注释或文档微调

## 标准路径

```text
clarify
  -> design
  -> spec / plan
  -> implement
  -> verify
  -> align / archive
```

### 1. Clarify

先写清：

- 用户真正要验收什么
- 当前项目里哪些旧进度不能复用
- 本轮是否允许改代码
- 成功标准和失败标准
- 需要用真实模型、脚本、浏览器还是单元测试验证

### 2. Design

跨模块或产品行为变化优先写设计：

```text
docs/superpowers/specs/YYYY-MM-DD-<topic>-design.md
```

新长期能力或需要规格化的行为，也可以创建：

```text
openspec/changes/<change-name>/design.md
```

### 3. Plan

实施计划放在：

```text
docs/superpowers/plans/YYYY-MM-DD-<topic>-implementation.md
```

复杂验收或长任务进度放在：

```text
docs/plans/<topic>/
├─ task_plan.md
├─ findings.md
└─ progress.md
```

任务写法必须尽量绑定 verify：

```markdown
- [ ] 调整 StageDirector 参考图优先级 -> verify: targeted node:test 覆盖角色锚点先于场景图
- [ ] 强化 prompt routing -> verify: visualService 测试包含新的 referencePackType
- [ ] 运行真实验收 runner -> verify: manifest 记录模型、输入、输出和人工结论
```

### 4. Implement

实现前先做 Implementation Gate：

- 当前是否已经从方案 review 进入实现阶段。
- 用户是否明确允许现在改代码。
- 本次实现的最小边界是什么。
- 本次明确不做什么。
- 预计修改哪些文件或模块。
- 成功标准、失败标准和验证命令是什么。

未通过 Implementation Gate 时，只能继续整理方案、设计、计划、验收口径或文档。不得因为已有计划、已有 phase list、工作区干净、旧工作已提交，直接进入代码实现。

实现时遵守当前前端 stack profile：

- 组件改动贴近已有目录和状态结构
- 共享逻辑优先放入现有 `services/` 或对应 feature 目录
- 类型先更新 `types.ts` 或局部类型定义
- prompt、AI provider、asset selection 这类共享行为必须有 focused tests
- 不为一次性需求提前抽象全局框架

### 5. Verify

默认验证顺序：

1. 针对性测试：

   ```bash
   node --test <targeted-test-files>
   ```

2. UTF-8 检查：

   ```bash
   npm run check:utf8
   ```

3. 构建：

   ```bash
   npm run build
   ```

4. 需要真实生成或端到端验收时，用脚本记录输入、输出、模型、失败原因和结论。

说明：

- 不要用“测试文件存在”代替行为验收。
- AI 生成相关任务必须区分“代码路径通过”和“真实生成结果通过”。
- 真实生成验收 runner 必须和产品路径一致：复用产品同一套 service、asset routing、prompt assembly、provider/model config 和 manifest 写入逻辑，不得维护独立 prompt、独立 reference 选择、独立 fallback 或独立生成路径。
- 如果模型、平台或外部依赖不可用，记录 blocked 原因，不要把 blocked 写成 pass。

### 6. Align / Archive

完成前检查：

- README、docs、spec、plan 和代码是否一致
- 旧文档是否需要标注为历史
- 新增任务进度是否写入 `docs/plans/<topic>/progress.md`
- 是否有旧代码路径需要清理或降级
- 是否跑了与风险匹配的验证

## 与 bootstripe 的保留关系

保留：

- 默认中文解释、英文代码标识
- 非 trivial 任务先给 understanding / assumptions / plan
- 先澄清、再设计、再实现
- “任务 -> verify”的任务写法
- 小步、手术式、可验证改动
- 不伪造未经验证的工具能力

按本项目调整：

- stack profile 固定为 React / TypeScript / Vite 前端项目
- 继续兼容已有 `docs/superpowers` 和 `docs/plans`
- `openspec/` 作为未来规格骨架，不强制重写历史文档
- AI 生成验收必须记录真实模型输出和人工结论

## 成功标准

一次 coding 工作流完成时，应满足：

1. 变更边界能从 design、plan 或 OpenSpec change 追踪。
2. 实现方式符合当前前端 stack profile。
3. 验证结果能被复现或被人工审阅。
4. 文档、规格和代码没有互相矛盾。
5. 没有把一次性实验结论伪装成稳定能力。
