# newapiT Local HEAD Deploy Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 增加一个本地一键部署脚本，把当前 `HEAD` 提交安全地部署到 `newapiT`

**Architecture:** 通过 `git archive HEAD` 生成源码归档，本地上传到远端，再由远端备份现有目录、刷新文件树并执行 `docker compose up -d --build --remove-orphans`。部署结果通过远端本机 URL 和公网 URL 双重验证。

**Tech Stack:** Bash, Git, SSH/SCP, Docker Compose, curl, node:test

---

### Task 1: Add deploy script test coverage

**Files:**
- Create: `tests/deployNewapiT.test.mjs`

- [ ] **Step 1: Write the failing test**

覆盖两个行为：
- 干净仓库下 `--dry-run` 能输出 commit、host、目标路径
- 脏工作区下直接拒绝部署

- [ ] **Step 2: Run test to verify it fails**

Run: `node --test tests/deployNewapiT.test.mjs`
Expected: FAIL because `scripts/deploy-newapiT.sh` does not exist yet

- [ ] **Step 3: Write minimal implementation**

新增脚本并确保它至少支持：
- `--dry-run`
- 工作区脏检查
- HEAD commit 读取

- [ ] **Step 4: Run test to verify it passes**

Run: `node --test tests/deployNewapiT.test.mjs`
Expected: PASS

### Task 2: Implement the remote deploy workflow

**Files:**
- Create: `scripts/deploy-newapiT.sh`

- [ ] **Step 1: Add packaging and upload flow**

实现：
- `git archive --format=tar.gz HEAD`
- `scp` 上传归档到远端 `/tmp`

- [ ] **Step 2: Add remote refresh flow**

实现远端脚本逻辑：
- 备份现有部署目录
- 保留 `.git`、`.env`、`.env.local`
- 刷新远端目录
- 执行 `docker compose up -d --build --remove-orphans`

- [ ] **Step 3: Add health checks**

实现：
- 远端 `docker compose ps`
- 远端 `http://127.0.0.1:3005/` 状态校验
- 外部 `https://nodein.ai/` 状态校验

- [ ] **Step 4: Verify manually**

Run: `bash scripts/deploy-newapiT.sh --dry-run`
Expected: print the resolved deployment plan without contacting the server

### Task 3: Document and expose the entrypoint

**Files:**
- Modify: `package.json`
- Modify: `docs/README.md`
- Modify: `docs/PROJECT_OVERVIEW_ZH.md`
- Create: `docs/newapiT部署说明.md`

- [ ] **Step 1: Add npm entrypoint**

增加：
- `deploy:newapiT`
- `test:deploy`

- [ ] **Step 2: Add deployment documentation**

记录：
- 默认目标机
- 约束条件
- 使用方式
- 常见选项
- 失败排查入口

- [ ] **Step 3: Verify docs and commands**

Run:
- `npm run test:deploy`
- `bash scripts/deploy-newapiT.sh --dry-run`

Expected:
- 测试通过
- dry-run 输出完整部署计划
