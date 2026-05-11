# API Key 错误处理机制说明

## 当前适用范围

本文档描述的是 **Xima AI Director 当前版本** 的 API Key 错误处理机制。

当前默认平台是 `https://rebuild.xima.ai`，但系统仍兼容切换其他 `new-api` 站点，因此错误判断不再绑定某个旧品牌文案，而是围绕“当前站点 API Key 缺失”来处理。

## 当前机制

### 1. 统一 API Key 来源

当前项目通过 `services/currentPlatformService.ts` 统一读写：

- 当前 endpoint
- 当前项目 API Key

同时兼容 legacy storage key：

- `xima_api_key`
- `antsk_api_key`
- `xima_current_endpoint`
- `bigbanana_new_api_endpoint`

### 2. 错误判断去品牌化

`App.tsx` 中的全局错误监听不再依赖旧品牌 API Key 文案，而是统一处理以下缺 Key 信号：

- `API Key missing`
- `API Key is missing`
- `API Key 缺失`

检测到这类错误时，会拉起模型配置入口，而不是继续让用户停留在失败状态。

### 3. 切站与会话处理

当前平台切换由 `currentPlatformService` 统一处理：

- 切换 endpoint 时，清理 `bigbanana_new_api_session`
- 保留当前项目 API Key
- 让 `/account` 和主工作流重新读取当前站点状态

## 现状结论

- 当前默认品牌：`Xima AI Director`
- 当前默认平台：`https://rebuild.xima.ai`
- 当前错误处理：按“当前站点 API Key 缺失”统一处理
- 当前兼容策略：保留 legacy storage key，但不再保留旧品牌错误文案

✅ **安全性**：确保无效的 Key 被立即清除

✅ **统一处理**：所有 API Key 相关错误都通过同一机制处理

✅ **防止级联错误**：及时中断操作流程，防止后续 API 调用继续失败

## 触发场景

以下情况会触发自动跳转到登录页：

1. **localStorage 中的 Key 被手动删除**
2. **API Key 过期或失效**（验证失败）
3. **浏览器存储被清空**
4. **多标签页导致状态不同步**
5. **任何导致 `runtimeApiKey` 变为空的情况**
