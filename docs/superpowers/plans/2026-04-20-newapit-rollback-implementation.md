# newapiT Rollback Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 增加一个本地一键回滚脚本，把 `newapiT` 恢复到最近一次部署备份或指定备份

**Architecture:** 新增独立 `rollback-newapiT.sh`，由本地解析目标服务器和备份选择、做确认，再通过 SSH 在远端完成目录恢复、容器重建和健康检查。为避免单向破坏，回滚前额外生成一份回滚保护备份。

**Tech Stack:** Bash, SSH, Docker Compose, curl, node:test

---

### Task 1: Add rollback script test coverage

**Files:**
- Create: `tests/rollbackNewapiT.test.mjs`

- [ ] **Step 1: Write the failing test**

覆盖：
- `--dry-run --backup` 打印目标主机和目标备份
- 不带 `--yes` 时要求确认并可取消

- [ ] **Step 2: Run test to verify it fails**

Run: `node --test tests/rollbackNewapiT.test.mjs`
Expected: FAIL because `scripts/rollback-newapiT.sh` does not exist yet

- [ ] **Step 3: Write minimal implementation**

新增支持：
- `--dry-run`
- `--yes`
- `--backup`

- [ ] **Step 4: Run test to verify it passes**

Run: `node --test tests/rollbackNewapiT.test.mjs`
Expected: PASS

### Task 2: Implement remote rollback flow

**Files:**
- Create: `scripts/rollback-newapiT.sh`

- [ ] **Step 1: Add backup resolution and confirmation**

实现：
- 默认解析远端最近备份
- 支持指定备份
- 默认要求输入 `ROLLBACK`

- [ ] **Step 2: Add remote restore logic**

实现：
- 回滚前生成 rollback guard 备份
- 解包目标备份
- 保留 `.git`、`.env`、`.env.local`
- 恢复远端目录

- [ ] **Step 3: Add rebuild and health checks**

实现：
- `docker compose up -d --build --remove-orphans`
- `docker compose ps`
- 远端 `127.0.0.1:3005`
- 外部 `https://nodein.ai/`

### Task 3: Document and expose rollback entrypoint

**Files:**
- Modify: `package.json`
- Modify: `docs/newapiT部署说明.md`

- [ ] **Step 1: Add npm entrypoint**

增加：
- `rollback:newapiT`
- `test:rollback`

- [ ] **Step 2: Document rollback workflow**

记录：
- 默认行为
- 二次确认
- 指定备份
- rollback guard 目录

- [ ] **Step 3: Verify commands**

Run:
- `npm run test:rollback`
- `bash scripts/rollback-newapiT.sh --dry-run --backup 20260420T140000Z-abc1234.tar.gz`

Expected:
- 测试通过
- dry-run 输出目标备份与主机信息
