# Xima 平台缺口交付清单

> 更新时间：2026-04-20
> 适用范围：`Xima AI Director` 当前接入 `https://rebuild.xima.ai` 的真实联调结果
> 目标：把已经确认的 Xima 平台侧缺口、配置缺口和待确认项整理给平台团队，减少前端和平台之间的重复排查

## 使用说明

- 这份清单只记录已经通过本地 live 联调确认过的事实，或需要平台明确确认的配置项
- 不把前端已修复的兼容层问题算作平台缺口
- 优先级定义：
  - `P0`：直接阻断当前前端关键路径
  - `P1`：不阻断主路径，但会导致显著能力缺失或用户误解
  - `P2`：需要平台确认或补配置，否则前端只能以降级方式展示

## 当前结论

- 已稳定联通：
  - chat 请求
  - 当前 key 的 `doubao` 图片模型可用，例如 `doubao-seedream-5-0-260128`
  - 当前 key 的 `doubao` 视频模型可用，例如 `doubao-seedance-1-5-pro-251215`、`doubao-seedance-2-0-260128`
  - `/account` 登录态、自信息、余额、日志、任务、额度估算
  - 在线充值初始化（`alipay` / `wxpay` 返回支付网关 URL 和参数）
  - token 的创建、启用、禁用、删除
  - `设为项目 Key` 通过 `POST /api/token/:id/key` 拉取明文 key 后可真实回填项目配置
- 当前已确认的平台缺口：
  - 无新增 token 主路径阻断项
- 当前需平台确认的配置项：
  - 兑换码链路的错误语义与限流策略
  - 订阅套餐是否预期为空
  - 视频任务状态字段的标准语义：部分任务在 `/v1/videos/{taskId}` 仍显示 `in_progress / 50%`、`metadata.url=""` 时，浏览器随后已可通过 `/content` 下载并完成导出

## 缺口清单

| ID | 优先级 | 缺口 | 当前影响 | 已确认事实 | 平台侧期望动作 | 前端当前处理 |
| --- | --- | --- | --- | --- | --- | --- |
| GAP-001 | P2 | token 列表接口仍返回脱敏 `key`（历史问题，主路径已绕过） | 列表值本身不适合作为创作请求或直接展示的可信来源 | `GET /api/new-api/tokens` 中 `token.key` 可能为脱敏值；但平台另有 `POST /api/token/:id/key` 明文接口，前端已于 2026-04-20 接入到“复制”和“设为项目 Key”主路径 | 平台若希望列表响应本身更清晰，可补充 `key_masked` 之类显式语义字段，避免前端误判列表值可直接使用 | 前端已把“复制”和“设为项目 Key”都切到明文接口；列表 `key` 仅继续用于展示掩码信息 |
| GAP-004 | P2 | 兑换码链路错误语义待确认 | 无法判断“无效兑换码”是业务拒绝还是限流/风控命中 | 用无效 code 探针时返回 `HTTP 429`，消息为 `Upstream returned an empty response (HTTP 429)`；当前证据不足以判断兑换按钮本身有 bug | 平台确认：无效兑换码、频控、风控、空响应的标准返回语义；最好返回结构化错误码和人类可读 message | 前端暂未做特殊文案，只保留现有错误提示 |
| GAP-005 | P2 | 订阅套餐当前为空，需确认是否为预期配置 | 账户中心不会显示套餐购买区，用户只能看到钱包充值 | `GET /api/new-api/subscription/plans` 返回成功，但 `count = 0`；`subscription/self` 也为空 | 平台确认这是暂不开放订阅，还是漏配套餐数据；若需要开放，请补套餐配置 | 前端当前行为正确，不展示空套餐购买区 |

## 详细证据

### 1. token 明文链路修正（历史问题）

复现链路：

1. 注册并登录新账号
2. 在 `/account` 创建 token
3. 查看 token 创建响应与 token 列表
4. 取列表里的 `token.key` 作为 `sk-...` 发起真实 chat 请求

已确认结果：

- token 创建成功
- token 列表可见
- `POST /api/token/` 创建响应仍不直接返回明文
- `GET /api/token` 列表里的 `key` 可能是脱敏值
- 但平台同时提供 `POST /api/token/:id/key` 明文接口
- 前端已于 2026-04-20 接入该接口到“复制”和“设为项目 Key”主路径
- 当前真实可用口径：
  - `token list -> token id -> POST /api/token/:id/key -> copy / set project key`
  - 该链路已验证能驱动真实 `chat` 请求与 `Stage 01` 启动

平台建议：

- 当前主路径已可用，无 P0 阻断
- 若平台仍希望列表响应本身就能表达“这个值是否可直接使用”，推荐补充更清晰的返回语义，例如：
  - `POST /api/token/` 在创建成功时返回一次性明文 token
  - 或保留 `POST /api/token/:id/key` 并在列表响应里明确 `key` 是否为脱敏显示值

### 2. 默认图片 / 视频模型映射已过时

已确认结果：

- chat 已可用
- 当前 key 的 `/v1/models` 已出现 `doubao` 图片 / 视频模型
- `doubao-seedream-5-0-260128` 在 `size=2048x2048` 下可成功返回图片 URL
- `doubao-seedance-1-5-pro-251215` 与 `doubao-seedance-2-0-260128` 可成功在 `/v1/videos` 创建任务
- 旧默认图片模型 `gemini-3-pro-image-preview` 仍返回 `model_not_found`
- 旧默认视频模型 `sora-2` 仍返回 `model_not_found`

当前状态更新：

- 前端已于 2026-04-14 切换默认图片模型到 `doubao-seedream-5-0-260128`
- 前端已于 2026-04-14 切换默认视频模型到 `doubao-seedance-2-0-260128`
- 前端已补充旧 active model 迁移与 `doubao` 图片尺寸约束处理
- 2026-05-11 当前 rebuild 测试环境 `/v1/models` 已列出 `azure/gpt-image-2`，前端默认图片模型改为 `azure/gpt-image-2`；`gemini-3-pro-image-preview` 保留为可选内置模型，不作为 legacy 迁移目标
- 因此前述 `doubao` 默认切换只作为历史对齐记录，不再代表当前默认图片模型

平台建议：

- 给出当前账号真实推荐的 image 模型名
- 给出当前账号真实推荐的 video 模型名
- 明确这些模型是否需要前缀命名空间，例如类似 `azure/*`
- 明确图片模型的尺寸约束，例如 `doubao-seedream-5-0-260128` 的最小像素要求
- 若任务式视频接口有特殊字段，需补一份最小调用说明

### 3. 兑换码错误语义

已确认结果：

- 当前用无效兑换码探针时，返回 `HTTP 429`
- 错误消息偏技术化，且无法区分是：
  - 兑换码无效
  - 触发频控
  - 上游空响应

平台建议：

- 对兑换码失败统一返回结构化错误
- 至少区分：
  - invalid_code
  - expired_code
  - rate_limited
  - risk_control_blocked
  - upstream_empty_response

### 5. Stage 03 视频生成已修复（历史记录）

已确认结果：

- `Stage 03 / 导演工作台` 页面可进入
- `SHOT 001` 的首帧可在浏览器中真实生成成功
- 页面观察到 `POST /v1/images/generations` 返回 `HTTP 200`
- 2026-04-16 继续定位后确认，真正根因不是平台输入约束，而是前端服务层 API-base 漂移：
  - `generateVideo()` 已解析到 Xima alias `xima-doubao-seedance-2-0-260128`
  - 但 `generateVideoAsync()` 又用原始请求模型 `doubao-seedance-2-0-260128` 重算了一次 `apiBase`
  - 结果浏览器实际发到了 `https://ark.cn-beijing.volces.com/v1/videos`
  - 该浏览器直连被 CORS 拦截，页面才会报 `视频生成失败: Failed to fetch`
- 修复后，浏览器同一路径已验证：
  - `POST https://rebuild.xima.ai/v1/videos` 返回 `HTTP 200`
  - 返回任务 `task_7FyAMcU8cDD89Eg059tneN8o86VRRqjC`
  - `GET /v1/videos/task_7FyAMcU8cDD89Eg059tneN8o86VRRqjC` 返回 `status=in_progress`, `progress=50`

当前结论：

- 这一项已不再算平台缺口
- 归因已收敛为前端服务层 bug，并已修复

### 6. 视频任务状态字段语义待确认（非阻断）

已确认结果：

- 2026-04-17 浏览器真实链路中，`Stage 03` 已成功创建视频任务：
  - `POST /v1/videos` 返回 `HTTP 200`
  - 返回任务 `task_2s4M3wI4ltMgB0rWwpHJCuhQIqWn0EMM`
- 同一浏览器会话随后持续轮询该任务，观测到：
  - 多次 `GET /v1/videos/task_2s4M3wI4ltMgB0rWwpHJCuhQIqWn0EMM`
  - 响应在较长一段时间内维持 `status=in_progress`
  - `progress` 长期停在 `50`
  - `metadata.url` 一直为空字符串
- 在同一次验证中，直接 API 探针还观测到：
  - `completed_at` 已有值
  - 但 `status` 仍是 `in_progress`
  - `/v1/videos/{taskId}/content` 起初返回 `HTTP 400`
- 随后同一浏览器会话继续运行，最终观测到：
  - `GET /v1/videos/task_2s4M3wI4ltMgB0rWwpHJCuhQIqWn0EMM/content` 返回 `HTTP 200`
  - 本地项目状态更新为：
    - `firstShot.videoStatus = completed`
    - `firstShot.videoUrl = opfs://video/...shot-1...mp4`
  - `Stage 04` 的 `segments-zip` 导出实际下载成功

当前影响：

- 不再阻断当前前端核心链路
- 但会让平台状态语义看起来不一致，增加联调和监控判断成本

需平台确认：

- 如果 `/content` 已可下载但 `status` 仍为 `in_progress`，这是否是平台预期行为
- `completed_at` 已填充但 `status` 仍非完成态，是否为正常延迟还是状态同步问题
- 平台推荐以前端轮询哪个信号作为“任务真正完成”的标准：
  - `status`
  - `metadata.url`
  - `/content` 可下载
  - 还是其他字段组合

### 4. 订阅套餐配置

已确认结果：

- 套餐接口成功
- 但返回为空
- 前端因此不会显示套餐区

平台建议：

- 如果当前阶段只开放钱包充值，请明确告知“订阅未上线”
- 如果本应开放套餐，请补套餐配置，并说明支持的支付方式

## 平台侧交付建议

推荐按下面顺序补齐：

1. `P0`：token 明文返回能力
2. `P2`：视频任务状态字段语义确认
3. `P2`：兑换码错误语义规范化
4. `P2`：订阅套餐配置确认或补齐

## 前端配合点

平台补齐后，前端需要分别做这些收口：

- token 明文接口已接入后：
  - `/account` 的“设为项目 Key”已恢复真实可用状态
  - `/account` 的“复制”也已切到明文接口，拿到的是可直接使用的 key
- image / video channel 补齐后：
  - 更新默认模型与 Xima 专用模型映射
  - 处理 `doubao` 图片模型的尺寸约束
  - 重新做 live integration
- 视频任务状态语义明确后：
  - 可进一步收口轮询完成条件和监控文案
  - 若平台建议更稳定的完成信号，前端可据此降低“看起来卡在 50%”的误判
- 兑换码错误语义补齐后：
  - 把当前技术性错误提示改成用户可理解的失败原因
- 订阅套餐补齐后：
  - 重新验证套餐展示、支付入口与状态刷新

## 关联文档

- [PROJECT_OVERVIEW_ZH.md](./PROJECT_OVERVIEW_ZH.md)
- [xima-branding-assets-checklist.md](./xima-branding-assets-checklist.md)
- [2026-04-13-xima-ai-director-brand-and-platform-implementation.md](./superpowers/plans/2026-04-13-xima-ai-director-brand-and-platform-implementation.md)
