# Xima AI Director Docs

这份索引面向当前仓库的阅读者，目标是把“当前仍然有效的说明”和“仅保留历史背景的文档”分开。

## 对外可展示

- [PROJECT_OVERVIEW_ZH.md](./PROJECT_OVERVIEW_ZH.md)
  当前工程基线、运行方式、核心模块和二次开发入口。
- [创作新手指南与最佳实践.md](./创作新手指南与最佳实践.md)
  面向剧本创作新手的页面流程、业务关系、创作建议和注意事项。
- [生成链路技术支撑深度解析.md](./生成链路技术支撑深度解析.md)
  面向产品和技术沟通的生成链路、prompt 约束、参考图路由、模型能力和优化方向深度解析。
- [governance/project-governance.md](./governance/project-governance.md)
  当前项目级 AI Coding 治理方式。
- [governance/workflow.md](./governance/workflow.md)
  当前项目从澄清、设计、规格、实现到验证的工作流。
- [governance/coding-workflow.md](./governance/coding-workflow.md)
  当前项目编码阶段的执行规则和验收方式。
- [stacks/frontend-web.md](./stacks/frontend-web.md)
  当前 React / TypeScript / Vite 技术栈约定。
- [newapiT部署说明.md](./newapiT部署说明.md)
  当前本地一键部署到 `newapiT` 的默认流程、参数和排障入口。
- [xima-branding-assets-checklist.md](./xima-branding-assets-checklist.md)
  当前还缺失的 Xima 品牌资源与外链清单。
- [xima-platform-gap-checklist.md](./xima-platform-gap-checklist.md)
  当前 Xima 平台侧已确认缺口、待确认配置项和平台补齐建议。
- [API_KEY_ERROR_HANDLING.md](./API_KEY_ERROR_HANDLING.md)
  当前 API Key / 平台切换相关的错误处理说明。
- [SEO优化报告.md](./SEO优化报告.md)
  当前 Xima 版本 SEO 调整说明。
- [SEO优化总结.md](./SEO优化总结.md)
  当前 SEO 改造的交付总结。
- [SEO快速指南.md](./SEO快速指南.md)
  当前站点 SEO 验证的快速入口。
- [SEO检查清单.md](./SEO检查清单.md)
  当前站点 SEO 检查项。

## 历史/归档

这些文档仍保留，是因为它们记录了需求来源、迁移背景或旧实现约束；阅读时不要把它们当成当前默认品牌和默认平台说明。

- `API_MIGRATION_REPORT.md`
- `model管理需求.md`
- `openai-sora.md`
- `superpowers/specs/*`
- `superpowers/plans/*`

## 说明

- 当前默认平台是 `https://rebuild.xima.ai`
- 当前对外品牌是 `Xima AI Director`
- Git 协作约束：默认只允许向用户自己的 fork 仓库 `zeromill33/BigBanana-AI-Director` 推送分支；不得向上游仓库 `GitXarmoron/BigBanana-AI-Director` 推送代码或创建 PR，除非用户明确授权
- 仓库里仍保留部分 legacy 名称，例如 IndexedDB 库名 `BigBananaDB`、部分 localStorage key 和 provider id `antsk`。这些属于兼容性实现，不代表当前品牌或默认接入
