# Xima AI Director

> **AI 漫剧与短剧制作工作台**
> 默认接入平台：`https://rebuild.xima.ai`

[![中文](https://img.shields.io/badge/Language-中文-blue.svg)](./README.md)
[![English](https://img.shields.io/badge/Language-English-gray.svg)](./README_EN.md)
[![日本語](https://img.shields.io/badge/Language-日本語-gray.svg)](./README_JA.md)
[![License: CC BY-NC-SA 4.0](https://img.shields.io/badge/License-CC%20BY--NC--SA%204.0-lightgrey.svg)](https://creativecommons.org/licenses/by-nc-sa/4.0/)

Xima AI Director 面向剧本拆解、角色定妆、分镜规划、关键帧控制和视频合成等流程。仓库对外品牌已切换为 Xima 语义，默认接入入口为 `https://rebuild.xima.ai`。本文档只保留已确认的信息；缺失的 Xima 页面、资产和下载项统一记录在 [资源清单](./docs/xima-branding-assets-checklist.md)。

## 默认接入

- 官网 / 默认入口：`https://rebuild.xima.ai`
- 帮助、注册、充值、下载、社区等页面：以 Xima 平台后续实际发布内容为准
- 本仓库不会在 README 中继续沿用旧品牌作为对外入口

## 功能概览

- 剧本拆解与分镜规划
- 角色一致性与场景资产管理
- 关键帧驱动的视频工作流
- 生成结果的导出与预览

## 项目启动

### 本地开发

```bash
git clone <repository-url>
cd <project-dir>
npm install
npm run dev
```

然后在浏览器打开 `http://localhost:3000`。

### 生产构建

```bash
npm run build
npm run preview
```

## 开发规范

本仓库已引入 `ai-coding-bootstripe` 风格的项目级 coding workflow，并按当前 React / TypeScript / Vite 技术栈落地：

- [AGENTS.md](./AGENTS.md)
- [项目治理](./docs/governance/project-governance.md)
- [工作流](./docs/governance/workflow.md)
- [Coding Workflow](./docs/governance/coding-workflow.md)
- [Frontend Web Profile](./docs/stacks/frontend-web.md)

## 资源清单

当前仓库里仍有若干 Xima 资源未确认到位，先不要回退到旧品牌文案或旧页面。请直接查看 [Xima 品牌与资源清单](./docs/xima-branding-assets-checklist.md)。

## 项目来源

本项目基于 [CineGen-AI](https://github.com/Will-Water/CineGen-AI) 进行二次开发，在原项目基础上进行了功能增强和优化。

## License

本项目采用 [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/)。
