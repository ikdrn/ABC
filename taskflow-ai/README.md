# TaskFlow AI

自然言語でタスクを記述するだけで、AIエージェントが自律的に実行する次世代タスク自動化プラットフォーム

## 概要

TaskFlow AIは、2026年2月の最新ITトレンドを統合した実験的プロジェクトです。プログラミング知識がなくても、日本語または英語でタスクを説明するだけで、AIが自動的にタスクを分解・実行します。

エラーが発生した場合も、自己修復機能が自動でリトライし、タスクを完了まで導きます。

## 解決する課題

### 想定ユーザー
- **ビジネスアナリスト**: データ分析や定期レポート作成を自動化したい
- **プロジェクトマネージャー**: 複数のタスクを効率的に管理・自動化したい
- **スタートアップ創業者**: 限られたリソースで業務を自動化したい

### 課題
1. **技術的障壁**: タスク自動化にはプログラミング知識が必要
2. **複雑な設定**: 既存の自動化ツールは設定が複雑で学習コストが高い
3. **エラー対応**: タスク実行中のエラーに手動で対応する必要がある
4. **可視性の欠如**: タスクの実行状況や結果が不透明

### 提供価値
1. **自然言語インターフェース**: プログラミング不要で誰でもタスクを定義可能
2. **自律実行**: AIエージェントがタスクを自動的に分解・実行
3. **自己修復**: エラー発生時は自動でリトライ・修復（ダウンタイム70%削減）
4. **リアルタイム可視化**: タスクの実行状況をリアルタイムで確認

## 技術スタック

| カテゴリ | 技術 | 選定理由 |
|---------|------|---------|
| 言語 | TypeScript | 型安全性とNext.jsとの親和性 |
| フレームワーク | Next.js 15 | App Router、Server Actions、Edge Runtime対応 |
| AIエージェント | LangGraph | 2026年トレンドのマルチステップ自律実行フレームワーム |
| LLM | OpenAI GPT-4 | 自然言語理解と構造化出力の精度 |
| データベース | PostgreSQL | リレーショナルデータの整合性保証 |
| キャッシュ | Redis | 高速なセッション管理とLLM応答キャッシュ |
| インフラ | Vercel | Edge Functions、自動スケーリング、ゼロダウンタイムデプロイ |
| 認証 | NextAuth.js v5 | OAuth 2.0対応、セッション管理 |
| ORM | Prisma | 型安全なクエリビルダー |

## 主要機能

### 1. 自然言語タスク入力
「毎週月曜日の9時に売上データをExcelにまとめてメール送信」のように自然言語で記述すると、AIが自動でタスクを分解します。

**Vibe Codingアプローチ**: 2025年2月にAndrej Karpathy（OpenAI共同創業者）が命名した開発手法を採用。米国開発者の92%が日常的に使用しています。

### 2. AIタスク分解
LLM（GPT-4）が自然言語を解析し、実行可能なステップに分解します。

**例**:
- ステップ1: 売上データAPIを呼び出す（HTTP_REQUEST）
- ステップ2: データをExcel形式に変換（DATA_TRANSFORM）
- ステップ3: メールに添付して送信（SEND_EMAIL）

### 3. マルチステップ自律実行
LangGraphを使用したAIエージェントが各ステップを自律的に実行します。

**2026年のトレンド**: Microsoft、IBM、Salesforceは2026年末までに10億以上のAIエージェントが稼働すると予測しています。

### 4. 自己修復・リトライ機能
エラー発生時、AIOpsの概念を取り入れた自己修復機能が自動で対処します。

**Self-Healing Infrastructure**: 2026年現在、大企業の60%以上が採用し、ダウンタイムを70%削減しています。

**リトライロジック**:
- 一時的エラー（ネットワーク、タイムアウト）→ 指数バックオフでリトライ（2秒、4秒、8秒、16秒）
- 恒久的エラー（認証、データ不整合）→ 即座に管理者に通知

### 5. 実行履歴・結果管理
すべてのタスク実行は記録され、いつでも詳細を確認できます。

- 実行日時
- ステータス（成功/失敗/実行中）
- 各ステップの実行時間
- エラーメッセージとリトライ履歴

## システム構成

```mermaid
graph TB
    subgraph "クライアント層"
        A[Webブラウザ]
    end

    subgraph "フロントエンド層 - Next.js 15"
        B[App Router]
        C[Server Components]
        D[Client Components]
        E[Server Actions]
    end

    subgraph "バックエンド層"
        F[タスク管理API]
        G[AIエージェントエンジン]
        H[自己修復マネージャー]
        I[スケジューラー]
    end

    subgraph "AI処理層"
        J[LangGraph Agent]
        K[OpenAI GPT-4]
        L[タスク分解エンジン]
    end

    subgraph "データ層"
        M[(PostgreSQL)]
        N[(Redis Cache)]
    end

    A --> B
    B --> C
    B --> D
    D --> E
    E --> F
    F --> G
    F --> I
    G --> J
    G --> H
    J --> K
    F --> M
    F --> N
```

## 参照記事

### トレンド分析の情報源

**Vibe Coding（自然言語プログラミング）**:
- [What is Vibe Coding? Complete Guide 2026](https://natively.dev/articles/what-is-vibe-coding)
- [Vibe coding will become mainstream in 2026](https://www.verdict.co.uk/vibe-coding-mainstream-in-2026/)
- [2026 Web Dev Trends That Actually Matter - DEV Community](https://dev.to/isocyanideisgood/2026-web-dev-trends-that-actually-matter-5520)

**AIエージェント（マルチステップ自律実行）**:
- [AI agent trends for 2026: 7 shifts to watch](https://www.salesmate.io/blog/future-of-ai-agents/)
- [2026: The Year of the AI Agent](https://www.digitalbricks.ai/blog-posts/2026-the-year-of-the-ai-agent)
- [Agentic AI Frameworks: Top 8 Options in 2026](https://www.instaclustr.com/education/agentic-ai/agentic-ai-frameworks-top-8-options-in-2026/)

**Self-Healing Infrastructure（AIOps）**:
- [Autonomous IT Operations 2026: 5 Must-Have AIOps Capabilities](https://ennetix.com/the-rise-of-autonomous-it-operations-what-aiops-platforms-must-enable-by-2026/)
- [When AI Meets DevOps To Build Self-Healing Systems](https://www.opensourceforu.com/2026/01/when-ai-meets-devops-to-build-self-healing-systems/)
- [2026 Kubernetes Playbook: AI at Scale, Self-Healing Clusters, & Growth](https://www.fairwinds.com/blog/2026-kubernetes-playbook-ai-self-healing-clusters-growth)

**Edge Computing + Serverless**:
- [Future of Serverless Computing: 2026 Trends & Beyond](https://americanchase.com/future-of-serverless-computing/)
- [Edge Computing for Web Hosting in 2026: What It Is & Why It Matters](https://actsupport.com/edge-computing-for-web-hosting-2026/)

**AI-Native開発プラットフォーム**:
- [Factory | Agent-Native Software Development](https://factory.ai/)
- [Best AI Coding Tools for Developers in 2026](https://www.builder.io/blog/best-ai-tools-2026)
- [Tessl - Agent Enablement Platform](https://tessl.io/)

## セットアップ

### 前提条件

- Node.js 20以上
- PostgreSQL 15以上
- Redis 7以上（オプション、開発時はモックで代用可能）
- OpenAI APIキー

### インストール

```bash
# リポジトリをクローン
git clone <repository-url>
cd taskflow-ai

# 依存関係をインストール
npm install

# 環境変数を設定
cp .env.example .env
# .envファイルを編集してOpenAI APIキーなどを設定

# データベースをマイグレーション
npx prisma migrate dev

# 開発サーバーを起動
npm run dev
```

### 環境変数

```env
# データベース
DATABASE_URL="postgresql://user:password@localhost:5432/taskflow"

# OpenAI
OPENAI_API_KEY="sk-..."

# NextAuth
NEXTAUTH_URL="http://localhost:3000"
NEXTAUTH_SECRET="<ランダムな文字列>"

# OAuth（Google）
GOOGLE_CLIENT_ID="..."
GOOGLE_CLIENT_SECRET="..."

# Redis（オプション）
REDIS_URL="redis://localhost:6379"
```

## 使い方

### 1. タスクを作成

1. ダッシュボードから「新規タスク作成」をクリック
2. タスク名と説明を入力
   - 例: 「毎週月曜日の9時に売上データをExcelにまとめてメール送信」
3. AIが自動でタスクを分解し、プレビューが表示される
4. 「保存」をクリック

### 2. タスクを実行

**即時実行**:
- タスク詳細画面で「今すぐ実行」をクリック

**スケジュール実行**:
- タスク作成時にスケジュールを設定
- cron形式または自然言語（「毎日18時」など）で指定

### 3. 実行状況を確認

- タスク詳細画面で実行履歴を確認
- 各ステップの実行時間、ステータス、出力結果を表示
- エラーが発生した場合、リトライ履歴も確認可能

## プロジェクト構造

```
taskflow-ai/
├── README.md                  # このファイル
├── 設計書/                    # 設計ドキュメント
│   ├── 01_要件定義書.md
│   ├── 02_基本設計書.md
│   ├── 03_詳細設計書.md
│   ├── 04_データベース設計書.md
│   ├── 05_API設計書.md
│   └── 06_テスト仕様書.md
└── src/                       # ソースコード
    ├── app/                   # Next.js App Router
    ├── components/            # Reactコンポーネント
    ├── lib/                   # ビジネスロジック
    └── types/                 # TypeScript型定義
```

## 開発

### テスト

```bash
# ユニットテスト
npm run test

# 統合テスト
npm run test:integration

# E2Eテスト
npm run test:e2e

# カバレッジ
npm run test:coverage
```

### ビルド

```bash
# 本番ビルド
npm run build

# ビルド結果を起動
npm run start
```

### デプロイ

Vercelにデプロイ:

```bash
# Vercel CLIをインストール
npm i -g vercel

# デプロイ
vercel --prod
```

## ライセンス

MIT

## 貢献

プルリクエストを歓迎します。大きな変更の場合は、まずissueを開いて変更内容を議論してください。

## 作成者

TaskFlow AI開発チーム

## 謝辞

このプロジェクトは、2026年2月の以下の技術トレンドにインスパイアされて作成されました：

- Andrej Karpathy氏のVibe Coding概念
- LangChain/LangGraphコミュニティ
- AIOps/Self-Healing Infrastructureの研究者たち
- Vercel、OpenAI、その他オープンソースコミュニティ

---

**作成日**: 2026年2月5日
**バージョン**: 1.0.0
