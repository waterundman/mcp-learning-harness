# MCP Learning Harness

[![Version](https://img.shields.io/badge/version-1.0.0-blue.svg)](https://github.com/waterundman/mcp-learning-harness)
[![License](https://img.shields.io/badge/license-MIT-green.svg)](LICENSE)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.5-blue.svg)](https://www.typescriptlang.org/)
[![Node](https://img.shields.io/badge/Node.js-18+-green.svg)](https://nodejs.org/)

MCP ツール呼び出しの学習ミドルウェア — AI Agent の操作を学習可能な知識に変換します。

[中文](./README.md) | [English](./README-en.md) | [Deutsch](./README-de.md)

---

## 概要

MCP Learning Harness は AI Agent（Cursor、Claude Desktop など）と MCP Server（Blender、GitHub など）の間に位置し、ツール呼び出しをリアルタイムで傍受して人間に理解できる知識に変換します。

```
AI Agent ──→ MCP Learning Proxy ──→ MCP Server
                  │
                  ▼
           Web Dashboard (:3000)
           用語 · グラフ · 習得度 · コーチング
```

### 主な機能

| 機能 | 説明 |
|------|------|
| **リアルタイム傍受** | MCP JSON-RPC メッセージをキャプチャし、セマンティックアクションに変換 |
| **用語説明** | L1-L4 階層化説明（概念→類比→パラメータ→内部原理） |
| **知識グラフ** | 概念依存関係の可視化、自動知識追跡 |
| **習得度追跡** | BKT ベースの知識追跡モデル、グラフ構造対応 |
| **コーチング** | ユーザーレベルに適応するリアルタイムフィードバック |
| **セキュリティ** | DOMPurify によるサニタイズ + 権限ゲート + 監査ログ |
| **設定駆動** | YAML 設定で任意の MCP Server に接続、自動検出対応 |
| **マルチ LLM ルーティング** | OpenAI / Anthropic / ローカルモデル対応 |

---

## クイックスタート

### 前提条件

| 依存関係 | バージョン | リンク |
|----------|-----------|--------|
| Node.js | 18+ | [ダウンロード](https://nodejs.org/) |
| Docker Desktop | 最新 | [ダウンロード](https://www.docker.com/products/docker-desktop/) |

### インストール

```bash
git clone https://github.com/waterundman/mcp-learning-harness.git
cd mcp-learning-harness
npm install
```

### 起動

```bash
# ワンクリックスタート（Docker + API + Proxy + フロントエンド）
npm start

# ブラウザ自動オープンなし
npm run start:no-browser

# Docker をスキップ（既存のデータベースが必要）
npm run start:no-docker
```

起動スクリプトが自動実行：
1. Node.js と Docker の確認
2. PostgreSQL + NATS + Redis の起動
3. API サーバー起動 (:4500)
4. MCP Proxy 起動
5. フロントエンド起動 (:3000)
6. ブラウザを開く

---

## ポート一覧

| ポート | サービス | 説明 |
|--------|---------|------|
| 3000 | フロントエンド (Next.js) | Web UI |
| 4500 | API (Fastify + Socket.IO) | バックエンド API + リアルタイムプッシュ |
| 5432 | PostgreSQL + pgvector | イベントストレージ + ベクトル検索 |
| 4222 | NATS JetStream | メッセージバス |
| 6379 | Redis | キャッシュ |

---

## プロジェクト構造

```
mcp-learning-harness/
├── packages/
│   ├── web/                    # フロントエンド (Next.js 15 + React 19)
│   │   ├── src/app/            # ページルート
│   │   ├── src/components/     # 16 の UI コンポーネント
│   │   ├── src/hooks/          # 5 つの React フック
│   │   └── src/lib/            # コーチエンジン / 知識トレーサー / 概念ストア
│   ├── api/                    # API サーバー (Fastify 5 + Socket.IO)
│   │   ├── src/routes/         # 6 つの REST ルートグループ
│   │   ├── src/graph/          # 知識グラフエンジン
│   │   ├── src/planner/        # BKT 学習プランナー
│   │   └── src/quiz/           # クイズ生成・評価
│   ├── proxy/                  # MCP プロキシ層（コアエンジン）
│   │   ├── src/pipeline.ts     # 5 ステージ処理パイプライン
│   │   ├── src/config/         # 設定システム + 自動検出
│   │   ├── src/security/       # セキュリティ（DOMPurify + 権限ゲート）
│   │   ├── src/interpreter/    # アクションインタープリタ（ルール + LLM フォールバック）
│   │   ├── src/term-scanner/   # 用語スキャナー + 辞書
│   │   ├── src/llm/            # LLM ルーティング（OpenAI/Anthropic/ローカル）
│   │   └── src/transport/      # トランスポートアダプタ（Stdio/HTTP）
│   └── shared/                 # 共有型定義
├── configs/                    # MCP Server YAML 設定
├── scripts/                    # ワンクリック起動スクリプト
├── tests/                      # E2E テスト
└── docker-compose.yml          # インフラ
```

---

## 設定駆動アダプテーション

### 自動検出（30秒で任意の MCP Server を接続）

```bash
npm run mcp -- discover --command npx --args "-y,@modelcontextprotocol/server-memory" --id memory
```

MCP Server の `tools/list` を自動的に読み取り、ツールタイプ、リスクレベル、操作意図を推論して YAML 設定を生成します。

### 手動設定

```bash
# 設定済みサーバーの一覧
npm run mcp -- list

# 設定ファイルの検証
npm run mcp -- validate
```

### YAML 設定フォーマット

```yaml
server:
  id: my-server
  name: "マイサーバー"
  command: npx
  args: ["-y", "@my/mcp-server"]
  transport: stdio
  enabled: true

tools:
  my_tool:
    actionType: read          # create/read/update/delete/configure/debug/list/search
    intent: "ツールの説明"
    risk: read                # read/write/destructive/credentialed
    extractObjects: ["arguments.path"]
    confidence: 0.90

terms:
  concept:
    l1: "一文での定義"
    l2: "類比説明"
    l3: "技術パラメータ"
    l4: "内部原理"

security:
  riskPolicies:
    - level: read
      autoApprove: true
```

### 組み込み設定

| Server | ツール数 | 説明 |
|--------|---------|------|
| filesystem | 8 | ファイルシステム操作 |
| github | 8 | GitHub リポジトリ/Issue/PR |
| postgres | 3 | PostgreSQL データベース |
| unity | 38 | Unity Editor 全機能 |

---

## フロントエンド

### 7 つのタブ

| タブ | 機能 |
|------|------|
| 操作フロー | MCP イベントフロー + コーチメッセージ |
| Blender | Blender シーンツリー + 操作パネル |
| GitHub | GitHub 操作監視 |
| 知識グラフ | 概念依存関係の可視化 (Cytoscape.js) |
| クイズ | 自動生成された概念クイズ |
| ティーチバック | AI が生徒、ユーザーが教える |
| LLMルーター | LLM プロバイダー設定とステータス |

### コーチングシステム

```
💡 execute_blender_code を初めて使用
⚠️ これは破壊的な操作です。確認してください
❓ execute_blender_code と get_scene_info の違いは？
📌 3回連続で読み取りました。変更操作を試しますか？
```

---

## セキュリティ

### 環境変数

| 変数 | デフォルト | 説明 |
|------|-----------|------|
| `ALLOWED_ORIGINS` | `http://localhost:3000` | CORS ホワイトリスト（カンマ区切り） |
| `MCP_API_KEY` | *(未設定)* | Socket 認証キー（未設定=認証スキップ） |
| `API_PORT` | `4500` | API ポート |
| `MCP_CONFIGS_DIR` | `./configs` | 設定ディレクトリ |

### セキュリティ層

| 層 | 機能 | 実装 |
|----|------|------|
| 入力サニタイズ | XSS / Tool Poisoning 防止 | DOMPurify |
| 権限ゲート | リスクベース承認 | PermissionGate |
| Socket 認証 | API Key 検証 | auth.ts |
| イベント検証 | スキーマ検証 | Zod |
| 監査ログ | 操作記録 | AuditLog |

---

## テスト

```bash
# 全テスト実行
npm test

# ウォッチモード
npm run test:watch

# 型チェック
npm run typecheck

# リント
npm run lint
```

---

## 技術スタック

| 層 | 技術 |
|----|------|
| フロントエンド | Next.js 15, React 19, Tailwind CSS 4.3, Cytoscape.js, xyflow, Framer Motion |
| バックエンド | Fastify 5, Socket.IO 4.7, PostgreSQL + pgvector, NATS JetStream, Redis |
| プロキシ | @modelcontextprotocol/sdk, Zod, DOMPurify |
| LLM | OpenAI API, Anthropic API, ローカルモデル |
| テスト | Vitest, Playwright |
| ビルド | TypeScript 5.5, ESLint 9, npm workspaces |

---

## 開発

```bash
# 開発モード（全サービス）
npm run dev

# 個別サービス
npm run dev:api      # API サーバー
npm run dev:web      # フロントエンド
npm run dev:proxy    # MCP Proxy

# Docker 管理
npm run docker:up    # インフラ起動
npm run docker:down  # 停止
npm run docker:reset # データリセット
```

---

## ライセンス

MIT License - [LICENSE](LICENSE) を参照

---

## リンク

- [MCP プロトコル](https://modelcontextprotocol.io/)
- [Blender MCP](https://github.com/ahujasid/blender-mcp)
- [Unity MCP](https://npm.im/unity-mcp)
- [問題報告](https://github.com/waterundman/mcp-learning-harness/issues)
