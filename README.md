# Xima AI Director

> **AI Workbench for Motion Comics and Short Drama Production**
> Default platform: `https://rebuild.xima.ai`

[![中文](https://img.shields.io/badge/Language-中文-gray.svg)](./README.md)
[![English](https://img.shields.io/badge/Language-English-blue.svg)](./README_EN.md)
[![日本語](https://img.shields.io/badge/Language-日本語-gray.svg)](./README_JA.md)
[![License: CC BY-NC-SA 4.0](https://img.shields.io/badge/License-CC%20BY--NC--SA%204.0-lightgrey.svg)](https://creativecommons.org/licenses/by-nc-sa/4.0/)

Xima AI Director covers script breakdown, character styling, storyboard planning, keyframe control, and video composition. The public-facing brand has been migrated to Xima, and the default access entry is `https://rebuild.xima.ai`. This document only retains confirmed information; missing Xima pages, assets, and downloads are tracked in the [asset checklist](./docs/xima-branding-assets-checklist.md).

## Default Access

- Official site / default entry: `https://rebuild.xima.ai`
- Help, sign-up, top-up, download, community, and similar pages: follow the actual Xima platform once those pages are published
- This repository will no longer use the old brand as a public-facing entry point in the README

## Features

- Script breakdown and storyboard planning
- Character consistency and scene asset management
- Keyframe-driven video workflow
- Preview and export of generated work

## Getting Started

### Local Development

```bash
git clone <repository-url>
cd <project-dir>
npm install
npm run dev
```

Then open `http://localhost:3000` in your browser.

### Production Build

```bash
npm run build
npm run preview
```

## Development Guidelines

This repository adopts an `ai-coding-bootstripe`-style project-level coding workflow, implemented on the current React / TypeScript / Vite stack:

- [AGENTS.md](./AGENTS.md)
- [Project Governance](./docs/governance/project-governance.md)
- [Workflow](./docs/governance/workflow.md)
- [Coding Workflow](./docs/governance/coding-workflow.md)
- [Frontend Web Profile](./docs/stacks/frontend-web.md)

## Asset Checklist

Some Xima resources in this repository have not yet been confirmed. Do not fall back to old-brand wording or pages. See the [Xima branding and asset checklist](./docs/xima-branding-assets-checklist.md).

## Project Origin

This project is based on [CineGen-AI](https://github.com/Will-Water/CineGen-AI), with additional feature enhancements and optimizations.

## License

This project is licensed under [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/).
