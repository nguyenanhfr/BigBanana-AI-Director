# Xima AI Director

> **モーションコミックと短編ドラマ制作のための AI ワークベンチ**
> デフォルトの接続先: `https://rebuild.xima.ai`

[![中文](https://img.shields.io/badge/Language-中文-gray.svg)](./README.md)
[![English](https://img.shields.io/badge/Language-English-gray.svg)](./README_EN.md)
[![日本語](https://img.shields.io/badge/Language-日本語-blue.svg)](./README_JA.md)
[![License: CC BY-NC-SA 4.0](https://img.shields.io/badge/License-CC%20BY--NC--SA%204.0-lightgrey.svg)](https://creativecommons.org/licenses/by-nc-sa/4.0/)

Xima AI Director は、脚本分解、キャラクター一貫性の管理、絵コンテ計画、キーフレーム制御、動画合成をカバーするワークベンチです。公開ブランドは Xima に移行済みで、デフォルトの接続先は `https://rebuild.xima.ai` です。この README には確認済みの情報だけを残し、未確定の Xima ページ、アセット、ダウンロード項目は [アセットチェックリスト](./docs/xima-branding-assets-checklist.md) にまとめています。

## デフォルト接続

- 公式サイト / デフォルト入口: `https://rebuild.xima.ai`
- ヘルプ、登録、チャージ、ダウンロード、コミュニティなどのページ: Xima 側で実ページが公開されてから案内する
- README では旧ブランドの公開導線を使わない

## 主な機能

- 脚本分解と絵コンテ計画
- キャラクター一貫性とシーンアセット管理
- キーフレーム駆動の動画ワークフロー
- 生成結果のプレビューと書き出し

## セットアップ

### ローカル開発

```bash
git clone <repository-url>
cd <project-dir>
npm install
npm run dev
```

ブラウザで `http://localhost:3000` を開きます。

### 本番ビルド

```bash
npm run build
npm run preview
```

## アセットチェックリスト

Xima の資源はまだ未確定のものがあります。古いブランドの文言やページに戻さず、[Xima ブランドと資源のチェックリスト](./docs/xima-branding-assets-checklist.md) を確認してください。

## プロジェクトの起源

本プロジェクトは [CineGen-AI](https://github.com/Will-Water/CineGen-AI) をベースにし、追加の機能強化と改善を行っています。

## ライセンス

本プロジェクトは [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/) の下で提供されています。
