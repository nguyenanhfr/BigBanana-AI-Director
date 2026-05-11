# newapiT Local HEAD Deploy Design

## Goal

固化一条从本地仓库到 `newapiT` 的可重复部署路径，要求部署源严格绑定当前 `HEAD` 提交，并且默认拒绝未提交改动。

## Constraints

- 不依赖远端仓库切换到用户 fork
- 不依赖 CI/CD
- 不改动现有 `nodein.ai -> nginx -> 127.0.0.1:3005` 链路
- 默认保留远端 `.env` 与 `.git`
- 失败时必须能定位到部署阶段，并保留最近一次远端备份

## Chosen Approach

采用 `git archive HEAD + scp + ssh`。

本地脚本负责：

- 检查当前工作区是否干净
- 读取当前 `HEAD` commit
- 打包当前 `HEAD`
- 上传归档到 `newapiT`
- 触发远端目录刷新与 `docker compose up -d --build --remove-orphans`
- 做远端本机和外部域名的健康检查

远端脚本负责：

- 备份当前部署目录
- 保留 `.git`、`.env`、`.env.local`
- 用归档内容替换当前代码
- 重建容器
- 验证 `http://127.0.0.1:3005/`

## Why This

- 比 `rsync` 更符合“只部署 HEAD”的约束
- 比远端直接拉 fork 更少依赖服务器 Git 配置
- 失败面清晰，便于后续扩展到 CI/CD
