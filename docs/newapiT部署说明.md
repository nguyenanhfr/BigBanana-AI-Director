# newapiT 本地一键部署说明

这份文档描述当前仓库到 `newapiT` 测试服务器的默认部署方式。

## 目标

- 部署源：当前本地仓库的 `HEAD` 提交
- 目标主机：`newapiT`
- 目标目录：`/home/ubuntu/BigBanana-AI-Director`
- 对外入口：`https://nodein.ai/`

## 一键回滚

如果最近一次部署有问题，可以执行：

```bash
npm run rollback:newapiT
```

默认行为：

- 自动选择远端最近一次部署备份
- 本地二次确认，必须输入 `ROLLBACK`
- 回滚后立即执行 `docker compose up -d --build --remove-orphans`
- 自动检查远端 `http://127.0.0.1:3005/` 和外部 `https://nodein.ai/`

常用选项：

```bash
npm run rollback:newapiT -- --dry-run
npm run rollback:newapiT -- --yes
npm run rollback:newapiT -- --backup 20260420T140000Z-abc1234.tar.gz
```

说明：

- `--backup` 可传备份文件名，也可传远端绝对路径
- 回滚前会额外生成一份“回滚保护备份”，目录为：

```bash
/home/ubuntu/BigBanana-AI-Director-rollback-guards
```

## 默认行为

- 只部署 `HEAD`，不会部署未提交改动
- 如果工作区有未提交文件或未跟踪文件，脚本直接退出
- 远端部署前会先备份当前部署目录
- 远端使用 `docker compose up -d --build --remove-orphans`
- 部署完成后做两层健康检查：
  - 远端 `http://127.0.0.1:3005/`
  - 外部 `https://nodein.ai/`

## 使用方式

推荐直接执行：

```bash
npm run deploy:newapiT
```

等价命令：

```bash
bash scripts/deploy-newapiT.sh
```

回滚入口：

```bash
bash scripts/rollback-newapiT.sh
```

## 常用选项

仅查看将要执行什么，不真正上传和部署：

```bash
npm run deploy:newapiT -- --dry-run
```

跳过外部域名检查：

```bash
npm run deploy:newapiT -- --skip-external-check
```

## 环境覆盖

脚本支持通过环境变量覆盖默认值：

```bash
DEPLOY_HOST=newapiT \
DEPLOY_APP_DIR=/home/ubuntu/BigBanana-AI-Director \
DEPLOY_PUBLIC_URL=https://nodein.ai/ \
DEPLOY_LOCAL_HEALTH_URL=http://127.0.0.1:3005/ \
npm run deploy:newapiT
```

## 部署步骤概览

脚本内部会按下面顺序执行：

1. 校验当前目录是 Git 仓库
2. 校验工作区干净
3. 读取当前 `HEAD` 的 commit SHA
4. 用 `git archive HEAD` 打包源码
5. 上传归档到 `newapiT:/tmp`
6. 在服务器上备份当前部署目录
7. 保留 `.git`、`.env`、`.env.local`，用归档内容刷新远端目录
8. 运行 `docker compose up -d --build --remove-orphans`
9. 检查远端 `docker compose ps`
10. 检查远端 `http://127.0.0.1:3005/` 返回 `200`
11. 检查外部 `https://nodein.ai/` 返回 `200`

## 失败处理

如果脚本失败，优先看两处：

- 本地终端输出的失败阶段
- 服务器上最近一次备份归档

默认备份目录：

```bash
/home/ubuntu/BigBanana-AI-Director-backups
```

备份文件名格式：

```bash
<UTC timestamp>-<short sha>.tar.gz
```

## 建议流程

```bash
git status
git add .
git commit -m "feat: your change"
npm run deploy:newapiT
```

如果你想先确认部署计划，再真正上线：

```bash
npm run deploy:newapiT -- --dry-run
npm run deploy:newapiT
```
