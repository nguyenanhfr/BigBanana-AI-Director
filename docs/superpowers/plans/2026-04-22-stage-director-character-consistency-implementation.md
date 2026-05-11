# StageDirector Character Consistency Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 收紧角色阶段完成标准与导演工作台角色输入，使“上传了角色参考图”的项目在 `网络分镜` 与后续生成链路里具备更强的角色身份一致性，显著降低跨 shot 角色漂移。

**Architecture:** 本轮按“先补角色阶段状态与风险提示，再补导演工作台角色 identity brief，最后调整九宫格出图参考图优先级”的顺序推进。这样既能解决前置产品误导，也能增强后续分镜生成的角色身份约束，并把真实项目复测纳入最后验收。

**Tech Stack:** React, TypeScript, existing `StageAssets` / `StageDirector` modules, Markdown, Node `node:test`, local exported project JSON for manual regression

---

## File Structure

### New Files

- Create: `tests/stageDirectorCharacterConsistency.test.ts`
  - 覆盖角色完成状态判断、导演工作台风险提示触发条件、九宫格角色 identity brief 构建和角色参考图优先级。

### Modified Files

- Modify: `components/StageAssets/index.tsx`
  - 角色上传后的状态收口、角色完成等级判断、为进入导演工作台提供最小质量门槛信息。
- Modify: `components/StageAssets/CharacterCard.tsx`
  - 补充角色准备状态表达，例如“仅有参考图 / 已补角色提示词 / 已完成造型九宫格”。
- Modify: `components/StageDirector/index.tsx`
  - 进入 `网络分镜` 前的角色风险提示，九宫格生成时改用结构化角色 identity brief。
- Modify: `components/StageDirector/utils.ts`
  - 角色参考图收集优先级规则；在参考图数量受限时优先保留角色身份相关图。
- Modify: `services/ai/shotService.ts`
  - `generateNineGridPanels()` 从仅接收角色名称升级为接收角色 identity brief，并将其写入 prompt。
- Modify: `services/ai/visualService.ts`
  - 在 `referencePackType = shot` 情况下加强角色身份约束说明。

### Existing Files To Reference

- `docs/superpowers/specs/2026-04-22-stage-director-character-consistency-design.md`
- `components/StageAssets/index.tsx`
- `components/StageAssets/CharacterCard.tsx`
- `components/StageDirector/index.tsx`
- `components/StageDirector/utils.ts`
- `services/ai/shotService.ts`
- `services/ai/visualService.ts`
- `types.ts`

---

### Task 1: Define Character Readiness Levels

**Files:**
- Modify: `components/StageAssets/index.tsx`
- Modify: `components/StageAssets/CharacterCard.tsx`
- Create: `tests/stageDirectorCharacterConsistency.test.ts`

- [ ] **Step 1: Add readiness helpers**

新增角色准备状态判断逻辑，至少区分：
- `basic`: 仅有 `referenceImage`
- `recommended`: `referenceImage + visualPrompt`
- `high_consistency`: `referenceImage + visualPrompt + turnaround`

并保证判断只依赖现有项目数据结构，不引入新后端字段。

- [ ] **Step 2: Expose status in the character card**

在角色卡片上增加清晰的状态表达，避免“有图即完成”的误导。默认文案：
- `仅有参考图`
- `已补角色提示词`
- `已完成造型九宫格`

- [ ] **Step 3: Add unit tests**

覆盖至少以下状态组合：
- 只有 `referenceImage`
- `referenceImage + visualPrompt`
- `referenceImage + visualPrompt + turnaround.status=completed`

- [ ] **Step 4: Verify tests pass**

Run:
```bash
node --test tests/stageDirectorCharacterConsistency.test.ts
```

Expected:
- 角色准备状态相关测试通过

---

### Task 2: Add StageDirector Entry Risk Prompt

**Files:**
- Modify: `components/StageDirector/index.tsx`
- Create: `tests/stageDirectorCharacterConsistency.test.ts`

- [ ] **Step 1: Detect low-readiness characters before nine-grid generation**

在进入 `网络分镜` 或触发九宫格生成前，识别满足以下条件的角色：
- `referenceImage = true`
- `visualPrompt = empty`
- `turnaround = empty`

- [ ] **Step 2: Show non-blocking warning**

当存在这类角色时，显示明确提示：
- 当前角色仅有基础参考图
- 分镜和视频阶段可能出现角色漂移
- 建议先补角色提示词，必要时生成造型九宫格

本轮保持：
- 提示但不硬阻断

- [ ] **Step 3: Add tests**

覆盖：
- 低准备度角色触发提示
- `recommended` 或 `high_consistency` 角色不触发提示

- [ ] **Step 4: Verify tests pass**

Run:
```bash
node --test tests/stageDirectorCharacterConsistency.test.ts
```

Expected:
- 风险提示相关测试通过

---

### Task 3: Upgrade Nine-Grid Identity Input

**Files:**
- Modify: `components/StageDirector/index.tsx`
- Modify: `services/ai/shotService.ts`
- Create: `tests/stageDirectorCharacterConsistency.test.ts`

- [ ] **Step 1: Define a structured identity brief**

为九宫格分镜文案生成构造角色 identity brief，至少包含：
- `name`
- `visualPrompt`
- `hasReferenceImage`
- `hasTurnaround`
- `selectedVariationName`
- `selectedVariationPrompt`

- [ ] **Step 2: Replace `characterNames`-only usage**

将 `generateNineGridPanels()` 从只接收角色名字，改成接收 identity brief 列表；保留必要兼容层，避免影响无角色镜头。

- [ ] **Step 3: Update prompt assembly**

在 `shotService` 的九宫格 prompt 中明确注入：
- 当前角色是具体角色，而非抽象类别
- 若存在参考图 / turnaround，应优先遵循其外观信息
- 若存在变体，应使用该变体

- [ ] **Step 4: Add tests**

验证：
- identity brief 在有角色参考图但无 prompt 时仍能输出 `hasReferenceImage = true`
- 有变体时优先使用变体信息
- 无角色镜头仍能正常工作

- [ ] **Step 5: Verify tests pass**

Run:
```bash
node --test tests/stageDirectorCharacterConsistency.test.ts
```

Expected:
- identity brief 和 prompt 拼装测试通过

---

### Task 4: Prioritize Character References In Nine-Grid Image Generation

**Files:**
- Modify: `components/StageDirector/utils.ts`
- Modify: `services/ai/visualService.ts`
- Create: `tests/stageDirectorCharacterConsistency.test.ts`

- [ ] **Step 1: Rework shot reference prioritization**

调整 `getRefImagesForShot()` 的优先级策略：
1. 场景参考图
2. 角色参考图
3. 角色 turnaround
4. 道具参考图

在参考图数量受限时，确保角色相关图不会被普通道具图挤掉。

- [ ] **Step 2: Strengthen shot-mode prompt guidance**

在 `referencePackType = shot` 时，明确：
- 角色身份一致性高于普通风格一致性
- 若出现角色，必须优先匹配角色参考图与角色描述
- 若存在 turnaround，应优先匹配当前机位角度

- [ ] **Step 3: Add tests**

至少覆盖：
- 场景图 + 多角色图 + 多道具图时，角色图优先保留
- 有 turnaround 时，`hasTurnaround` 与最终参考包行为正确
- 参考图数量裁剪后，角色相关图仍保留

- [ ] **Step 4: Verify tests pass**

Run:
```bash
node --test tests/stageDirectorCharacterConsistency.test.ts
```

Expected:
- 参考图优先级和角色约束测试通过

---

### Task 5: Real Project Regression Verification

**Files:**
- Reference: `/Users/zzh/Downloads/bigbanana_project_sproj_mo83wrav_htlt_2026-04-22T03-23-09-277Z.json`
- Modify if needed: `task_plan.md`
- Modify if needed: `findings.md`
- Modify if needed: `progress.md`

- [ ] **Step 1: Prepare the real sample project**

使用当前真实问题样本项目验证：
- 角色 `小兽` 有 `referenceImage`
- `visualPrompt` 为空
- `turnaround` 为空

- [ ] **Step 2: Verify entry warning**

在 UI 中触发 `网络分镜` 前，确认风险提示符合预期。

- [ ] **Step 3: Verify improved identity input**

补齐角色 `visualPrompt` 或使用修复后的 identity brief，重新生成 `网络分镜`，观察：
- 分镜中的角色不再只是“泛化的小狗/小兽”
- 同一角色跨 shot 的稳定性明显提升

- [ ] **Step 4: Compare against the old behavior**

至少记录：
- 修复前：角色高漂移
- 修复后：角色一致性显著提升
- 场景一致性未明显下降

- [ ] **Step 5: Final verification**

Run:
```bash
node --test tests/stageDirectorCharacterConsistency.test.ts
npm run build
```

Expected:
- 测试通过
- 构建通过
- 真实项目验证结果符合设计目标

---

## Done Criteria

以下条件全部满足，才算这轮完成：

1. 角色阶段存在明确的准备状态分级。
2. 低准备度角色进入 `网络分镜` 前会出现明确风险提示。
3. `generateNineGridPanels()` 不再只依赖角色名字，而是使用结构化 identity brief。
4. `网络分镜` 出图阶段的参考图优先级明确偏向角色身份一致性。
5. 自动化测试通过，构建通过。
6. 在真实问题样本上复测，角色一致性相较当前版本明显改善。
