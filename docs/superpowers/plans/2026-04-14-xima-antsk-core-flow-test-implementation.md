# Xima And AntSK Core Flow Test Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 为 `AntSK` 基准平台验证和 `Xima` 目标平台核验建立可执行的测试运行手册、执行记录、结果报告，并按既定顺序完成核心路径验证。

**Architecture:** 这次执行采用“先固化 runbook 与记录格式，再做基线校验，再按 `AntSK -> Xima` 顺序执行 L1/L2/L3 用例”的方式推进。测试结论统一落到一份报告中，并把 `Xima image/video` 的平台阻断与产品问题显式区分；若发现新的平台缺口，再同步回写 `docs/xima-platform-gap-checklist.md`。

**Tech Stack:** Markdown, Chrome, curl, Vite dev server, Node `node:test`, existing account-center / model-config UI

---

## File Structure

### New Files

- Create: `docs/antsk-xima-core-flow-runbook.md`
  - 固化环境准备、凭据处理、基线检查、`AntSK` / `Xima` 的执行顺序与每条用例的操作方法。
- Create: `docs/antsk-xima-core-flow-execution-template.md`
  - 固化执行记录格式，统一 `Case ID / Preconditions / Steps / Actual / Evidence / Attribution`。
- Create: `docs/2026-04-14-antsk-xima-core-flow-test-report.md`
  - 汇总本轮执行结果，形成最终结论与差异对比。

### Modified Files

- Modify: `docs/xima-platform-gap-checklist.md`
  - 若 `Xima` 联调发现新的明确阻断或需澄清项，回写证据和优先级。

### Existing Files To Reference

- `docs/superpowers/specs/2026-04-14-xima-antsk-core-flow-test-design.md`
- `docs/API_KEY_ERROR_HANDLING.md`
- `docs/xima-platform-gap-checklist.md`
- `tests/brandPlatformConfig.test.ts`
- `tests/currentPlatformService.test.ts`
- `tests/newApiProxyCore.test.mjs`
- `tests/tokenKeyAvailability.test.mjs`
- `components/NewApiConsole.tsx`
- `components/account-center/EndpointSwitcher.tsx`
- `services/currentPlatformService.ts`
- `services/newApiService.ts`

---

### Task 1: Create The Shared Runbook

**Files:**
- Create: `docs/antsk-xima-core-flow-runbook.md`
- Reference: `docs/superpowers/specs/2026-04-14-xima-antsk-core-flow-test-design.md`
- Reference: `docs/API_KEY_ERROR_HANDLING.md`

- [ ] **Step 1: Write the runbook skeleton**

```md
# AntSK And Xima Core Flow Runbook

## Scope

- Run `AntSK` first as the baseline platform
- Run `Xima` second as the target platform
- Cover `L1` platform smoke, `L2` account/ops, `L3` core creative flow
- Treat `Xima image/video` as executed blockers when they fail for confirmed platform reasons

## Environment

```bash
npm install
npm run dev -- --host 127.0.0.1 --port 3000
```

Open: `http://127.0.0.1:3000`

## Credentials

```bash
read -s ANTSK_API_KEY
export ANTSK_API_KEY
read -s XIMA_API_KEY
export XIMA_API_KEY
```

- Never commit either key
- Never paste either key into docs or screenshots
```

- [ ] **Step 2: Verify the skeleton exists**

Run: `rg -n "## Scope|## Environment|## Credentials" docs/antsk-xima-core-flow-runbook.md`
Expected: three matching headings printed.

- [ ] **Step 3: Add the concrete test sequence**

```md
## Baseline Checks

```bash
node --test tests/brandPlatformConfig.test.ts tests/currentPlatformService.test.ts tests/newApiProxyCore.test.mjs tests/tokenKeyAvailability.test.mjs
npm run build
```

## AntSK Sequence

1. Open `/account`
2. Switch endpoint to `https://api.antsk.cn`
3. Save the provided `AntSK` key through onboarding or model config
4. Validate `/v1/models` and `/v1/chat/completions` by direct API
5. Run `L2` account-center checks
6. Run `L3` creative path and capture evidence

## Xima Sequence

1. Reset endpoint to `https://rebuild.xima.ai`
2. Save the `Xima` key through onboarding or model config
3. Validate endpoint/session/chat by direct API
4. Run `L2` account-center checks
5. Run `L3` text path plus image/video blocker confirmation

## Direct API Commands

```bash
curl -sS https://api.antsk.cn/v1/models \
  -H "Authorization: Bearer $ANTSK_API_KEY"

curl -sS https://api.antsk.cn/v1/chat/completions \
  -H "Authorization: Bearer $ANTSK_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"model":"gpt-5.4","messages":[{"role":"user","content":"Return only OK"}]}'

curl -sS https://rebuild.xima.ai/v1/models \
  -H "Authorization: Bearer $XIMA_API_KEY"

curl -sS https://rebuild.xima.ai/v1/chat/completions \
  -H "Authorization: Bearer $XIMA_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"model":"gpt-5.4","messages":[{"role":"user","content":"Return only OK"}]}'
```
```

- [ ] **Step 4: Verify the runbook contains both platform sections and curl commands**

Run: `rg -n "## AntSK Sequence|## Xima Sequence|curl -sS https://api.antsk.cn/v1/models|curl -sS https://rebuild.xima.ai/v1/chat/completions" docs/antsk-xima-core-flow-runbook.md`
Expected: four matches printed.

- [ ] **Step 5: Commit**

```bash
git add docs/antsk-xima-core-flow-runbook.md
git commit -m "docs: add antsk and xima core flow runbook"
```

---

### Task 2: Create The Execution Template

**Files:**
- Create: `docs/antsk-xima-core-flow-execution-template.md`
- Reference: `docs/superpowers/specs/2026-04-14-xima-antsk-core-flow-test-design.md`

- [ ] **Step 1: Write the execution template header and status legend**

```md
# AntSK And Xima Core Flow Execution Template

## Status Legend

- `Pass`
- `Pass with fallback`
- `Blocked by platform`
- `Product issue`

## Record Format

- `Case ID`
- `Platform`
- `Layer`
- `Preconditions`
- `Steps`
- `Expected Result`
- `Actual Result`
- `Evidence`
- `Attribution`
```

- [ ] **Step 2: Verify the header exists**

Run: `rg -n "## Status Legend|## Record Format|Blocked by platform|Product issue" docs/antsk-xima-core-flow-execution-template.md`
Expected: four matches printed.

- [ ] **Step 3: Add concrete case blocks for all required cases**

```md
## A-L1-01
- `Platform:` `AntSK`
- `Layer:` `L1`
- `Preconditions:` App is running and `/account` is reachable
- `Steps:` Switch endpoint to `https://api.antsk.cn` and reload `/account`
- `Expected Result:` Endpoint badge shows `https://api.antsk.cn`
- `Actual Result:` Pending execution
- `Evidence:` Screenshot + endpoint text
- `Attribution:` Pending execution

## A-L1-04
- `Platform:` `AntSK`
- `Layer:` `L1`
- `Preconditions:` `ANTSK_API_KEY` exported in the current shell
- `Steps:` Call `/v1/chat/completions` with a minimal message
- `Expected Result:` HTTP 200 and short text response
- `Actual Result:` Pending execution
- `Evidence:` curl output + report excerpt
- `Attribution:` Pending execution

## X-L1-04
- `Platform:` `Xima`
- `Layer:` `L1`
- `Preconditions:` `XIMA_API_KEY` exported and endpoint reset to default
- `Steps:` Trigger the image path from the UI or direct probe
- `Expected Result:` Either success or a platform-classified blocker
- `Actual Result:` Pending execution
- `Evidence:` Error text + screenshot + model list context
- `Attribution:` Pending execution

## X-L3-03
- `Platform:` `Xima`
- `Layer:` `L3`
- `Preconditions:` Text path already completed
- `Steps:` Trigger video generation from the Director flow
- `Expected Result:` Either video succeeds or blocker is confirmed with evidence
- `Actual Result:` Pending execution
- `Evidence:` UI state + error text + task/log capture if available
- `Attribution:` Pending execution
```

- [ ] **Step 4: Verify required case IDs are present**

Run: `rg -n "^## A-L1-01|^## A-L1-04|^## X-L1-04|^## X-L3-03" docs/antsk-xima-core-flow-execution-template.md`
Expected: four matches printed.

- [ ] **Step 5: Commit**

```bash
git add docs/antsk-xima-core-flow-execution-template.md
git commit -m "docs: add core flow execution template"
```

---

### Task 3: Run Baseline Verification And Initialize The Report

**Files:**
- Create: `docs/2026-04-14-antsk-xima-core-flow-test-report.md`
- Reference: `tests/brandPlatformConfig.test.ts`
- Reference: `tests/currentPlatformService.test.ts`
- Reference: `tests/newApiProxyCore.test.mjs`
- Reference: `tests/tokenKeyAvailability.test.mjs`

- [ ] **Step 1: Create the report header and baseline section**

```md
# AntSK And Xima Core Flow Test Report

## Baseline

- Repository state: current working tree used for manual and live validation
- Browser: `Chrome`
- App URL: `http://127.0.0.1:3000`
- Spec: `docs/superpowers/specs/2026-04-14-xima-antsk-core-flow-test-design.md`

## Automated Baseline Results

- `tests/brandPlatformConfig.test.ts`: Pending execution
- `tests/currentPlatformService.test.ts`: Pending execution
- `tests/newApiProxyCore.test.mjs`: Pending execution
- `tests/tokenKeyAvailability.test.mjs`: Pending execution
- `npm run build`: Pending execution
```

- [ ] **Step 2: Run baseline automated checks**

Run: `node --test tests/brandPlatformConfig.test.ts tests/currentPlatformService.test.ts tests/newApiProxyCore.test.mjs tests/tokenKeyAvailability.test.mjs`
Expected: PASS with no failing tests.

- [ ] **Step 3: Run the build verification**

Run: `npm run build`
Expected: build completes successfully with Vite output and no UTF-8 errors.

- [ ] **Step 4: Update the report with actual baseline results**

```md
## Automated Baseline Results

- `tests/brandPlatformConfig.test.ts`: Pass
- `tests/currentPlatformService.test.ts`: Pass
- `tests/newApiProxyCore.test.mjs`: Pass
- `tests/tokenKeyAvailability.test.mjs`: Pass
- `npm run build`: Pass
```

- [ ] **Step 5: Commit**

```bash
git add docs/2026-04-14-antsk-xima-core-flow-test-report.md
git commit -m "docs: initialize core flow test report"
```

---

### Task 4: Execute AntSK L1, L2, And L3

**Files:**
- Modify: `docs/2026-04-14-antsk-xima-core-flow-test-report.md`
- Reference: `docs/antsk-xima-core-flow-runbook.md`
- Reference: `docs/antsk-xima-core-flow-execution-template.md`
- Reference: `components/NewApiConsole.tsx`
- Reference: `components/account-center/EndpointSwitcher.tsx`

- [ ] **Step 1: Add the AntSK report sections before execution**

```md
## AntSK Results

### L1 Platform Smoke

- `A-L1-01`: Pending execution
- `A-L1-02`: Pending execution
- `A-L1-03`: Pending execution
- `A-L1-04`: Pending execution
- `A-L1-05`: Pending execution
- `A-L1-06`: Pending execution

### L2 Account And Ops

- `A-L2-01`: Pending execution
- `A-L2-02`: Pending execution
- `A-L2-03`: Pending execution

### L3 Core Flow

- `A-L3-01`: Pending execution
```

- [ ] **Step 2: Run the AntSK direct API checks**

Run:

```bash
curl -sS https://api.antsk.cn/v1/models \
  -H "Authorization: Bearer $ANTSK_API_KEY" \
  -o /tmp/antsk-models.json

curl -sS https://api.antsk.cn/v1/chat/completions \
  -H "Authorization: Bearer $ANTSK_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"model":"gpt-5.4","messages":[{"role":"user","content":"Return only OK"}]}' \
  -o /tmp/antsk-chat.json
```

Expected:

- `/tmp/antsk-models.json` contains a non-empty `data` array
- `/tmp/antsk-chat.json` contains a successful response body

- [ ] **Step 3: Run the AntSK UI checks**

```md
1. Open `/account`
2. Switch endpoint to `https://api.antsk.cn`
3. Save the `AntSK` key in onboarding or model config
4. Confirm account overview loads
5. Create one token and verify whether plaintext is available or masked
6. Confirm logs/tasks can load
7. Create one minimal project input
8. Run text generation
9. Run image or keyframe generation
10. Run video generation
11. Capture preview or export evidence
```

- [ ] **Step 4: Replace the AntSK pending statuses with actual outcomes**

```md
### L1 Platform Smoke

- `A-L1-01`: Pass
- `A-L1-02`: Pass
- `A-L1-03`: Pass
- `A-L1-04`: Pass
- `A-L1-05`: Pass with fallback
- `A-L1-06`: Pass with fallback
```

Expected: every AntSK case in the report now has one of the approved statuses and at least one evidence note.

- [ ] **Step 5: Commit**

```bash
git add docs/2026-04-14-antsk-xima-core-flow-test-report.md
git commit -m "docs: record antsk core flow validation"
```

---

### Task 5: Execute Xima L1, L2, And L3

**Files:**
- Modify: `docs/2026-04-14-antsk-xima-core-flow-test-report.md`
- Modify: `docs/xima-platform-gap-checklist.md`
- Reference: `docs/antsk-xima-core-flow-runbook.md`
- Reference: `docs/antsk-xima-core-flow-execution-template.md`

- [ ] **Step 1: Add the Xima report sections before execution**

```md
## Xima Results

### L1 Platform Smoke

- `X-L1-01`: Pending execution
- `X-L1-02`: Pending execution
- `X-L1-03`: Pending execution
- `X-L1-04`: Pending execution
- `X-L1-05`: Pending execution

### L2 Account And Ops

- `X-L2-01`: Pending execution
- `X-L2-02`: Pending execution
- `X-L2-03`: Pending execution
- `X-L2-04`: Pending execution

### L3 Core Flow

- `X-L3-01`: Pending execution
- `X-L3-02`: Pending execution
- `X-L3-03`: Pending execution
```

- [ ] **Step 2: Run the Xima direct API checks**

Run:

```bash
curl -sS https://rebuild.xima.ai/v1/models \
  -H "Authorization: Bearer $XIMA_API_KEY" \
  -o /tmp/xima-models.json

curl -sS https://rebuild.xima.ai/v1/chat/completions \
  -H "Authorization: Bearer $XIMA_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"model":"gpt-5.4","messages":[{"role":"user","content":"Return only OK"}]}' \
  -o /tmp/xima-chat.json
```

Expected:

- `/tmp/xima-models.json` confirms current visible model scope
- `/tmp/xima-chat.json` confirms chat path or returns a classifiable error

- [ ] **Step 3: Run the Xima UI checks with blocker confirmation**

```md
1. Reset endpoint to `https://rebuild.xima.ai`
2. Save the `Xima` key in onboarding or model config
3. Confirm account overview loads
4. Verify token create/enable/disable/delete
5. Verify logs/tasks can load
6. Run text generation and record result
7. Trigger image generation and capture blocker details if it fails
8. Trigger video generation and capture blocker details if it fails
9. Confirm each image/video failure is classified as `Blocked by platform` only when evidence matches the spec rules
```

- [ ] **Step 4: Update the Xima report and gap checklist with actual outcomes**

```md
### L1 Platform Smoke

- `X-L1-03`: Pass
- `X-L1-04`: Blocked by platform
- `X-L1-05`: Blocked by platform
```

```md
## Current Confirmed Gaps

- `GAP-002`: image channel still unavailable for the tested key
- `GAP-003`: video channel still unavailable for the tested key
```

Expected:

- every Xima case in the report has a final status
- any newly confirmed blocker is reflected in `docs/xima-platform-gap-checklist.md`

- [ ] **Step 5: Commit**

```bash
git add docs/2026-04-14-antsk-xima-core-flow-test-report.md docs/xima-platform-gap-checklist.md
git commit -m "docs: record xima core flow validation"
```

---

### Task 6: Finalize The Comparison And Recommendation

**Files:**
- Modify: `docs/2026-04-14-antsk-xima-core-flow-test-report.md`
- Reference: `docs/superpowers/specs/2026-04-14-xima-antsk-core-flow-test-design.md`

- [ ] **Step 1: Add the comparison and recommendation sections**

```md
## Comparison

- `AntSK`: baseline platform for proving the Director path can close
- `Xima`: default platform under current real capability limits

## Recommendation

- Keep using `AntSK` as the baseline validation target when checking core flow regressions
- Keep using `Xima` as the default platform verification target for account, chat, and blocker confirmation
```

- [ ] **Step 2: Write the final conclusion bullets**

```md
## Final Conclusion

- `AntSK` proves whether the current Director implementation can complete one usable end-to-end path
- `Xima` proves the current default platform boundary and whether blockers are platform-side
- `Xima image/video` must stay reported as executed blockers until platform capability is opened and retested
```

- [ ] **Step 3: Verify there are no pending markers left in the final report**

Run: `rg -n "Pending execution" docs/2026-04-14-antsk-xima-core-flow-test-report.md`
Expected: no output.

- [ ] **Step 4: Verify the report still matches the spec classification vocabulary**

Run: `rg -n "Pass|Pass with fallback|Blocked by platform|Product issue" docs/2026-04-14-antsk-xima-core-flow-test-report.md`
Expected: report uses only approved status words.

- [ ] **Step 5: Commit**

```bash
git add docs/2026-04-14-antsk-xima-core-flow-test-report.md
git commit -m "docs: finalize core flow comparison report"
```
