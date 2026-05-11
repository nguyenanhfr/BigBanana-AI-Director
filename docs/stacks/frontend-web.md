# Frontend Web Profile

## 适用范围

本 profile 适用于当前 `Xima AI Director` 前端应用：

- React 19
- TypeScript
- Vite
- 浏览器端状态、IndexedDB/localStorage 兼容逻辑
- AI 生成工作流 UI、prompt 组装、资源引用和验收脚本

## 默认约定

- 组件职责保持单一，状态尽量贴近使用点。
- 优先复用现有 feature 目录，例如 `components/StageDirector/`、`components/StageAssets/`、`services/ai/`。
- 共享行为放入 `services/`，不要塞进组件事件处理器。
- 类型变更要同步调用方、测试和持久化兼容逻辑。
- UI 文案、状态标签和实际状态机保持一致。
- AI prompt routing、参考图优先级、生成参数这类共享逻辑必须可测试。
- 不为单一页面或单次交互提前抽象 hooks、store 或 design system。
- 修改视觉/交互时要考虑 loading、empty、error、success 状态。

## 验证建议

默认按风险选择：

```bash
node --test <targeted-test-files>
npm run check:utf8
npm run build
```

建议：

- 纯文档改动：检查链接、目录和 UTF-8。
- 类型或 service 逻辑改动：补 `node:test` targeted tests。
- 组件接线改动：至少跑构建；关键流程补 source scan 或浏览器验收。
- AI 真实生成验收：用脚本保存输入、输出、manifest 和人工结论。

## 常见风险

- `referenceImage`、`canonicalImage`、`turnaround` 等兼容字段语义混用。
- prompt 强化测试通过，但真实模型输出仍失败。
- 参考图 slot 限制导致角色锚点被场景图或道具图挤掉。
- UI 显示“已完成”，但底层状态机只是 legacy fallback。
- 修改共享类型后漏掉旧项目兼容。

## 完成前检查

- 是否更新了相关 `docs/superpowers`、`docs/plans` 或 `openspec` 记录。
- 是否运行了与改动风险匹配的测试。
- 是否明确说明真实模型验收是 pass、fail 还是 blocked。
- 是否避免了无关重构和品牌/文案漂移。
