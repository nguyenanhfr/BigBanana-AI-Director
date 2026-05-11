# newapiT Rollback Design

## Goal

补一条本地触发的回滚链路，可以把 `newapiT` 恢复到最近一次部署备份，或者恢复到指定备份文件。

## Requirements

- 默认回滚最近一次部署备份
- 支持 `--backup <filename>` 指定具体备份
- 默认要求二次确认，除非显式传 `--yes`
- 回滚后必须重新 `docker compose up -d --build --remove-orphans`
- 必须做远端本机健康检查和外部域名健康检查

## Chosen Approach

新增独立脚本 `scripts/rollback-newapiT.sh`，不和部署脚本合并。

这样做的原因是：

- 部署和回滚属于两种不同风险动作
- 单独脚本更容易审查，也更容易给权限和日志分界
- 回滚不依赖本地 Git 工作区状态，不应复用部署脚本前置条件

## Safety Model

- 本地确认：默认要求输入 `ROLLBACK`
- 远端保护：回滚前额外保存当前部署目录到 `*-rollback-guards`
- 验证闭环：回滚后立即重建容器并检查 `127.0.0.1:3005` 与 `https://nodein.ai/`
