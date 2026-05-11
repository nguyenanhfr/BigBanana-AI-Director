# Task Plan: Xima 最终成片导出打通

## 目标
用用户提供的项目备份持续推进 `第 1 集 -> 导演工作台 -> 网格分镜/首帧/视频生成 -> 成片与导出`，拿到一个真实可导出的最终成片，并在关键节点导出可恢复备份。

## 当前阶段
已完成

## 各阶段

### 阶段 1：任务记录与恢复基线
- [x] 明确最终目标是 `10s 视频生成成功`
- [x] 明确问题记录优先级低于主链推进
- [x] 建立持久化任务文件，防止 compact / 中断丢失
- **状态：** complete

### 阶段 2：Stage 03 网格分镜问题排查
- [x] 复现用户提供项目中的 `网络分镜` 问题
- [x] 定位并修复远程参考图 `https` 无法转 `File` 的根因
- [x] 验证 `SHOT 001` 四宫格分镜可生成成功
- [x] 导出 `stage3-grid-completed` 检查点
- **状态：** complete

### 阶段 3：单镜头视频主链推进
- [x] 基于 `stage3-grid-completed` / `stage3-deip-video-ready` 备份继续推进
- [x] 确认首帧选择 / 视频输入模式
- [x] 触发 `10s` 视频生成
- [x] 捕获任务创建、轮询与最终产物
- **状态：** complete

### 阶段 4：项目配置链路核验
- [x] 复核项目内实际生效的 API key / endpoint / 模型配置
- [x] 确认视频生成使用的模型与配置来源
- [x] 记录配置链是否存在误配或回退
- **状态：** complete

### 阶段 5：多镜头补齐与成片导出
- [x] 补齐 `SHOT 002 ~ SHOT 005` 的首帧与视频结果
- [x] 进入 `Stage 04` 执行最终成片导出
- [x] 导出包含最终成片结果的新项目备份
- [x] 更新 findings.md / progress.md
- [x] 输出当前真实完成度、阻塞项和下一步建议
- **状态：** complete

### 阶段 6：交付与备份
- [x] 导出包含成功视频结果的新项目备份
- [x] 更新 findings.md / progress.md
- [x] 输出单镜头阶段的真实完成度、阻塞项和下一步建议
- **状态：** complete

## 关键问题
1. `10s` 视频生成当前默认使用哪条输入模式，是否依赖“整图首帧”先被明确写入项目状态？
   - 已确认：`storyboard-grid`，并且整图首帧已明确写入项目状态。
2. 视频链的主要风险是在前端状态切换、上游任务耗时，还是在项目配置未真实生效？
   - 已确认：本轮成功，无配置回退；剩余风险主要是平台审核与任务耗时。

## 已做决策
| 决策 | 理由 |
|------|------|
| 先记录问题，不优先修体验细节 | 用户明确要求先打通主链，优化项后评估 |
| 每到关键节点都导出新备份 | 防止 compact / 中断后重新从原始项目开始 |
| 当前主链基线先使用 `stage3-grid-completed`，后升级为 `stage3-deip-video-ready` | 先完成去敏派生，再从已设首帧的检查点直接推进 `10s` 视频 |
| 去敏重跑只改内容与参考资产，不改平台协议和产品功能 | 先保住 `10s` 成功目标，优化项后置 |

## 遇到的错误
| 错误 | 尝试次数 | 解决方案 |
|------|---------|---------|
| `参考图格式无效，请重新上传后重试` | 1 | 已定位为远程 `https` 参考图未转 `File`，已修复 |
| 使用 `.env` 中旧 key 时 `/v1/images/edits` 返回 `401` | 1 | 改用 Chrome 本地真实生效 key 复测 |
| 浏览器里看起来像“卡死” | 1 | 已确认不是死锁，`/v1/images/edits` 在 46s 左右返回，需更长等待窗口 |
| 自动化脚本误点到“提示词管理 高级” | 1 | 改成精确选择导演工作台内部 `高级` 按钮 |

## 当前可恢复检查点
- 初始用户项目备份：
  - `/Users/zzh/Downloads/bigbanana_project_sproj_mo77kke5_u9a1_2026-04-20T13-50-11-187Z.json`
- 已生成四宫格后的项目备份：
  - `/Users/zzh/Downloads/bigbanana_project_sproj_mo77kke5_u9a1_stage3-grid-completed_2026-04-20T15-14-37-294Z.json`
- 已设置整图首帧、可直接重试视频的备份：
  - `/Users/zzh/Downloads/bigbanana_project_sproj_mo77kke5_u9a1_stage3-video-ready_2026-04-20T15-34-17-683Z.json`
- 去敏派生初始备份：
  - `/Users/zzh/Downloads/bigbanana_project_sproj_mo77kke5_u9a1_stage3-deip-initial_2026-04-20T15-44-00-000Z.json`
- 去敏派生四宫格完成备份：
  - `/Users/zzh/Downloads/bigbanana_project_sproj_mo77kke5_u9a1_stage3-deip-grid-completed_2026-04-20T15-56-37-498Z.json`
- 去敏派生视频就绪备份：
  - `/Users/zzh/Downloads/bigbanana_project_sproj_mo77kke5_u9a1_stage3-deip-video-ready_2026-04-20T15-58-31-144Z.json`
- 去敏派生 `10s` 视频成功备份：
  - `/Users/zzh/Downloads/bigbanana_project_sproj_mo77kke5_u9a1_stage3-deip-video-success_2026-04-20T16-05-20-904Z.json`
- `SHOT 002` 起始帧就绪备份：
  - `/Users/zzh/Downloads/bigbanana_project_sproj_mo77kke5_u9a1_stage4-shot002-start-ready_2026-04-20T16-26-33-293Z.json`
- `SHOT 002` 视频完成备份：
  - `/Users/zzh/Downloads/bigbanana_project_sproj_mo77kke5_u9a1_stage4-shot002-video-completed_2026-04-20T16-27-11-942Z.json`
- `SHOT 003` 视频完成备份：
  - `/Users/zzh/Downloads/bigbanana_project_sproj_mo77kke5_u9a1_stage4-shot003-video-completed_2026-04-20T16-31-43-172Z.json`
- `SHOT 004` 视频完成备份：
  - `/Users/zzh/Downloads/bigbanana_project_sproj_mo77kke5_u9a1_stage4-shot004-video-completed_2026-04-20T16-41-55-727Z.json`
- `SHOT 005` 视频完成备份：
  - `/Users/zzh/Downloads/bigbanana_project_sproj_mo77kke5_u9a1_stage4-shot005-video-completed_2026-04-20T16-51-31-232Z.json`
- 全镜头视频就绪备份：
  - `/Users/zzh/Downloads/bigbanana_project_sproj_mo77kke5_u9a1_stage4-all-shots-video-ready_2026-04-20T16-51-31-507Z.json`
- 最终导出前备份：
  - `/Users/zzh/Downloads/bigbanana_project_sproj_mo77kke5_u9a1_stage4-final-export-ready_2026-04-20T16-51-59-949Z.json`

## 当前主线结果
- `10秒` 时长当前只有 `Xima Doubao Seedance 2.0` 符合目标。
- 基于去敏派生项目，`SHOT 001` 已真实打通：
  - `POST https://rebuild.xima.ai/v1/videos = 200`
  - 任务 `task_U3RvRqIk4Vb0223BEnf1Dq3YjfcLEGLo`
  - 轮询从 `queued -> in_progress (50) -> completed (100)`
  - `GET /v1/videos/task_U3RvRqIk4Vb0223BEnf1Dq3YjfcLEGLo/content = 200`
  - 最终项目导出内 `interval.status = completed`
  - 最终视频已写回项目，`videoUrl = data:video/mp4;base64,...`
- 其它候选模型当前限制：
  - `Veo 3.1 Fast` 仅支持 `8秒`
  - `Sora-2` 支持 `4/8/12秒`，不满足 `10秒`
- 多镜头与导出最终结果：
  - `SHOT 001 = 10s`
  - `SHOT 002 ~ 005 = 5s`
  - `stage4-final-export-ready` 已生成
  - 最终母版文件已落地：
    - `/Users/zzh/Downloads/第 1 集_master.webm`

## 备注
- 当前最重要目标已从“单个 `10s` 视频成功”升级为“最终成片导出成功”。
- 问题先记录，不在主链外扩散实现范围。
- 每次主链有阶段性进展后，都要追加 `progress.md` 并导出新备份。
- 当前该目标已经完成；若继续下一轮，默认从最终母版与 `stage4-final-export-ready` 检查点出发。
