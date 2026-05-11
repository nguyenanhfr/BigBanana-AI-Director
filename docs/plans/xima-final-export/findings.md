# Findings: Xima Stage 03 / 视频主链推进

## 当前主链目标
- 最终目标是拿到真实 `10s` 视频生成成功结果。
- 当前推进口径是“先通主链，再评估优化项”。

## 已确认发现

### 1. 用户提供项目的原始阻塞不是随机问题
- 文件：
  - `/Users/zzh/Downloads/bigbanana_project_sproj_mo77kke5_u9a1_2026-04-20T13-50-11-187Z.json`
- 该项目的 `SHOT 001` 在 `nineGrid.status = panels_ready`。
- 项目里镜头依赖的参考图大量是远程 `https` TOS 图片，不是 `data:image/...`。

### 2. “参考图格式无效” 的根因已确认并修复
- 旧链路只接受 `data:image/...` 参考图。
- 导演工作台网格分镜会把远程 `https` 参考图直接传进 OpenAI 协议图片编辑链。
- 结果是前端在真正发请求前就把参考图判空，触发：
  - `图片生成失败：参考图格式无效，请重新上传后重试。`
- 现已改为：
  - 远程 `https` 参考图先经过 `/api/media-proxy`
  - 拉取为 `Blob`
  - 再转成 `File`

### 3. 当前真实可用 key 必须以浏览器本地实际配置为准
- `.env` 中原先用于复测的 key 在图像编辑接口上返回过 `401`。
- Chrome 本地 `127.0.0.1:3001` 实际使用的 key 才是当前主链验证基线。
- 当前使用的真实 key 已证明可用于：
  - `/v1/images/edits`
  - 网格分镜生成

### 4. 网格分镜不是“卡死”，而是耗时较长
- 直接 API 探针结果：
  - `1` 张参考图时，`/v1/images/edits` 约 `24s` 返回 `200`
  - `5` 张参考图时，`/v1/images/edits` 约 `46.7s` 返回 `200`
- 浏览器里如果只等 `30-45s`，用户很容易误判为“卡死”。
- 将等待窗口拉到 `75s` 后，`SHOT 001` 四宫格分镜已成功完成。

### 5. 阶段性成果已备份
- 目前可直接恢复的检查点：
  - `/Users/zzh/Downloads/bigbanana_project_sproj_mo77kke5_u9a1_stage3-grid-completed_2026-04-20T15-14-37-294Z.json`
- 该备份状态：
  - `SHOT 001`
  - `nineGrid.status = completed`
  - `nineGrid.imageUrl` 存在

### 6. `10s` 视频主链已经真实打到平台审核层
- 使用当前项目配置链，在浏览器里已成功完成：
  - 选用 `整图用作首帧`
  - 进入 `4 视频生成`
  - 选择 `Xima Doubao Seedance 2.0`
  - 选择 `16:9 / 10秒`
  - 成功触发 `POST /v1/videos`
- 已确认任务：
  - `task_Dm77H5nLSGsCjfL4OTY7AvxtnlNE1YNi`
- 平台最终返回：
  - `status = failed`
  - `code = OutputVideoSensitiveContentDetected.PolicyViolation`
  - `message = The request failed because the output video may be related to copyright restrictions.`
- 这说明当前阻断已经不是前端、配置或任务创建失败，而是内容审核/版权策略。

### 7. 去敏派生后，`SHOT 001` 的 `10s` 视频已经真实成功
- 基于：
  - `/Users/zzh/Downloads/bigbanana_project_sproj_mo77kke5_u9a1_stage3-deip-initial_2026-04-20T15-44-00-000Z.json`
- 去敏处理：
  - 将 `奥特曼 / Ultraman` 替换为通用原创描述
  - 将 `柯基 / corgi` 替换为 `短腿战术犬 / short-legged tactical hound`
  - 清空角色级 `referenceImage / generatedImages / turnaround / variations`
  - 保留废墟、夕阳、对峙与动作结构
- 主链结果：
  - 四宫格重新生成成功
  - 整图首帧存在，`videoInputMode = storyboard-grid`
  - UI 真实使用：
    - `videoModel = xima-doubao-seedance-2-0-260128`
    - `duration = 10`
    - `aspectRatio = 16:9`
  - 任务创建成功：
    - `POST /v1/videos = 200`
    - `task_id = task_U3RvRqIk4Vb0223BEnf1Dq3YjfcLEGLo`
  - 任务轮询：
    - `queued -> in_progress (50) -> completed (100)`
  - 内容下载：
    - `GET /v1/videos/task_U3RvRqIk4Vb0223BEnf1Dq3YjfcLEGLo/content = 200`
  - 导出项目最终状态：
    - `interval.status = completed`
    - `interval.videoUrl = data:video/mp4;base64,...`

### 8. 本轮成功说明主要触发源确实在角色 IP / 角色视觉资产
- 原始内容在同一模型、同一 `10秒` 目标下会被平台以：
  - `OutputVideoSensitiveContentDetected.PolicyViolation`
  拒绝。
- 去敏后不改产品逻辑、不改平台协议，只改内容与参考资产，即可成功完成。
- 当前证据支持以下判断：
  - 前端视频链路、项目配置链路、模型路由已经是通的
  - 平台策略的主要触发源更接近：
    - 角色 IP 名称
    - 角色视觉参考资产
  而不是废墟场景或基本动作结构本身

## 当前待验证项

### A. 视频生成主链
- `SHOT 001` 已真实成功
- 若继续扩展，应验证：
  - 其余镜头是否也需要同等级去敏
  - 多镜头连续渲染后，Stage 04 导出是否仍稳定

### A.1 当前扩展进度
- 基于：
  - `/Users/zzh/Downloads/bigbanana_project_sproj_mo77kke5_u9a1_stage3-deip-video-success_2026-04-20T16-05-20-904Z.json`
- 已继续补齐后续镜头：
  - `SHOT 002`
    - 起始帧已成功生成：
      - `/Users/zzh/Downloads/bigbanana_project_sproj_mo77kke5_u9a1_stage4-shot002-start-ready_2026-04-20T16-26-33-293Z.json`
    - 视频已成功生成：
      - `/Users/zzh/Downloads/bigbanana_project_sproj_mo77kke5_u9a1_stage4-shot002-video-completed_2026-04-20T16-27-11-942Z.json`
    - 当前状态：
      - `interval.status = completed`
      - `duration = 5`
      - `videoModel = xima-doubao-seedance-2-0-260128`
  - `SHOT 003`
    - 视频已成功生成：
      - `/Users/zzh/Downloads/bigbanana_project_sproj_mo77kke5_u9a1_stage4-shot003-video-completed_2026-04-20T16-31-43-172Z.json`
    - 当前状态：
      - `startStatus = completed`
      - `interval.status = completed`
      - `duration = 5`
- 当前正在继续推进：
  - `SHOT 004`
  - `SHOT 005`
  - `Stage 04` 最终母版导出

### A.2 多镜头补齐与母版导出已完成
- compact 停住时，后台自动化实际已经继续向前推进，后续检查点已落盘到 `Downloads`。
- 现已确认新增检查点：
  - `SHOT 004` 视频完成：
    - `/Users/zzh/Downloads/bigbanana_project_sproj_mo77kke5_u9a1_stage4-shot004-video-completed_2026-04-20T16-41-55-727Z.json`
    - 该状态下项目共有 `5` 个镜头，已有 `4` 个镜头 `interval.status = completed`
  - `SHOT 005` 视频完成：
    - `/Users/zzh/Downloads/bigbanana_project_sproj_mo77kke5_u9a1_stage4-shot005-video-completed_2026-04-20T16-51-31-232Z.json`
    - 该状态下 `5` 个镜头全部 `interval.status = completed`
    - 时长分布：
      - `SHOT 001 = 10s`
      - `SHOT 002 ~ 005 = 5s`
  - 全镜头视频就绪：
    - `/Users/zzh/Downloads/bigbanana_project_sproj_mo77kke5_u9a1_stage4-all-shots-video-ready_2026-04-20T16-51-31-507Z.json`
    - `5` 个镜头均有 `interval.videoUrl`
  - 最终导出前检查点：
    - `/Users/zzh/Downloads/bigbanana_project_sproj_mo77kke5_u9a1_stage4-final-export-ready_2026-04-20T16-51-59-949Z.json`

### A.3 最终母版视频已真实导出
- 现已确认最终导出文件存在：
  - `/Users/zzh/Downloads/第 1 集_master.webm`
- 文件大小：
  - `18834770` bytes
- 文件时间：
  - `Apr 21 00:51`
- 这说明本轮目标已经不是“可导出”，而是“真实完成母版导出并落地到本地文件”。

### A.4 当前结论更新
- 本轮去敏派生项目已完成：
  - `SHOT 001` 的 `10s` 视频生成
  - `SHOT 002 ~ 005` 的补片视频生成
  - `Stage 04` 母版视频导出
- 对当前目标而言，主链已经闭环。
- 后续若继续扩展，优先项不再是“能否导出”，而是：
  - 人工复看最终母版质量
  - 决定是否将当前去敏策略产品化或批量化

### B. 项目配置主链
- 当前项目实际生效的 key / endpoint / 模型配置已在本轮复核通过
- 已确认成功组合：
  - `endpoint = https://rebuild.xima.ai`
  - `videoModel = xima-doubao-seedance-2-0-260128`
  - `videoInputMode = storyboard-grid`
  - `duration = 10`
  - `aspectRatio = 16:9`
- 本轮未发现配置回退或误配

## 暂不阻断主链、后续再评估的优化问题
- Stage 03 网格分镜加载时间较长，用户体感像“卡死”
- 可以增加明确的长耗时提示和计时反馈
- 自动化验证中存在多个“高级”按钮，UI 可读性和可测性一般
- 去敏策略目前仍是人工派生备份流程，尚未产品化
