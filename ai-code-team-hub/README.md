# AI Code Team Hub

## 概要

AI Code Team Hubは、複数のAIコーディングアシスタント（Claude、GPT、Gemini）を統合管理し、チーム全体でのAI活用を最適化するエンタープライズ向けプラットフォームです。2026年2月現在、AIコーディングアシスタントの急速な進化（Xcode 26.3のClaude SDK統合、OpenAI Codex一般公開、GPT-5.2への移行）により、開発現場では複数のAIツールを使い分ける必要が生じています。

本プラットフォームは、これらの課題を解決するために、最新のMetaフレームワーク（Next.js App Router、React Server Components）とサーバーレスアーキテクチャを採用し、MCP（Model Context Protocol）対応のリッチなチャットUIを提供します。チームメンバー全員がAI生成コードを共有・レビューし、プロジェクトごとのコスト管理と品質評価を一元化することで、エンタープライズでのAIコードエージェント導入を加速します。

## 解決する課題

- **想定ユーザー**:
  - エンタープライズ開発チームのテックリード、エンジニアリングマネージャー
  - AI活用を推進したい開発チーム（5名以上）
  - 複数のAIコーディングアシスタントを使い分けているエンジニア

- **課題**:
  - 複数のAIツール（Claude、GPT、Gemini）を個別に契約・管理する手間
  - チーム内でAI生成コードの品質がバラバラ（レビュー基準が不明確）
  - AIツールの利用コストがブラックボックス化
  - AI生成コードのナレッジがチーム内で共有されない
  - どのAIがどのタスクに適しているか判断が難しい

- **提供価値**:
  - **統合管理**: 複数AIアシスタントを単一プラットフォームで一元管理
  - **コスト可視化**: プロジェクト・メンバーごとのAI利用状況とコストをリアルタイム分析
  - **品質向上**: AI生成コードのチームレビュー機能と評価システム
  - **ナレッジ共有**: 優れたAI生成コード例をチーム内でライブラリ化
  - **最適選択支援**: タスク内容に応じた最適AIの推奨機能

## 技術スタック

| カテゴリ | 技術 | 選定理由 |
|---------|------|---------|
| 言語 | TypeScript 5.x | 型安全性の確保、2026年のWeb開発標準（使用率43.6%） |
| フロントエンド | Next.js 15 (App Router) | React Server Componentsによる高速レンダリング、Edge Functions対応 |
| UIライブラリ | React 19 | 最新の並行レンダリング機能、Server Components対応 |
| スタイリング | Tailwind CSS 4.x | ユーティリティファーストによる高速開発、デザインシステム構築が容易 |
| バックエンド | Next.js Server Actions | サーバーレス関数による自動スケーリング、APIルート不要 |
| データベース | PostgreSQL (Supabase) | サーバーレスPostgreSQL、リアルタイムサブスクリプション対応 |
| 認証 | NextAuth.js v5 | OAuth統合が容易、セッション管理が堅牢 |
| AI統合 | OpenAI API, Anthropic Claude API, Google Gemini API | 複数AIプロバイダーの統合管理 |
| MCP実装 | @modelcontextprotocol/sdk | 最新のMCP ext-apps仕様対応 |
| デプロイ | Vercel | Next.jsネイティブサポート、Edge Network、自動プレビュー |
| 状態管理 | Zustand | 軽量でシンプル、React Server Componentsとの相性が良い |
| バリデーション | Zod | TypeScript連携、ランタイム型チェック |

## 主要機能

1. **マルチAIアシスタント統合**
   - Claude、GPT、Geminiを単一インターフェースで操作
   - AI切り替えをワンクリックで実行
   - 各AIの応答を並列比較表示

2. **チームコード共有・レビュー**
   - AI生成コードをチーム内で共有
   - コードレビュー機能（コメント、評価、承認フロー）
   - 優れたコード例をライブラリ化して再利用

3. **プロジェクト別AI利用統計**
   - リアルタイムのコスト追跡（APIコール数、トークン使用量）
   - プロジェクトごと、メンバーごとの利用状況可視化
   - 予算アラート機能

4. **AIコード品質評価システム**
   - AI生成コードの品質スコアリング（可読性、保守性、セキュリティ）
   - チームメンバーによる5段階評価
   - 品質トレンド分析ダッシュボード

5. **MCP対応チャットUI**
   - リッチなチャットインターフェース（コードハイライト、Markdown、図表）
   - コンテキスト保持による継続的な会話
   - ファイルアップロード対応

## システム構成

```mermaid
graph TB
    subgraph "クライアント層"
        A[Next.js Frontend<br/>App Router + RSC]
    end

    subgraph "アプリケーション層"
        B[Next.js Server Actions]
        C[Edge Functions]
        D[MCP Server]
    end

    subgraph "データ層"
        E[(Supabase PostgreSQL)]
        F[Redis Cache<br/>Upstash]
    end

    subgraph "外部API"
        G[OpenAI API<br/>GPT-5.2]
        H[Anthropic API<br/>Claude 4.5]
        I[Google AI API<br/>Gemini]
    end

    subgraph "認証"
        J[NextAuth.js v5]
    end

    A -->|Server Actions| B
    A -->|Edge Runtime| C
    A -->|MCP Protocol| D
    B --> E
    B --> F
    C --> E
    B --> G
    B --> H
    B --> I
    A --> J
    J --> E

    style A fill:#e1f5ff
    style B fill:#fff4e1
    style C fill:#fff4e1
    style D fill:#fff4e1
    style E fill:#e8f5e9
    style F fill:#e8f5e9
    style G fill:#fce4ec
    style H fill:#fce4ec
    style I fill:#fce4ec
    style J fill:#f3e5f5
```

### アーキテクチャ概要

- **フロントエンド**: Next.js 15のApp RouterとReact Server Componentsを活用し、初期ロード時間を最小化
- **バックエンド**: Server Actionsによりサーバーレス関数を自動生成、スケーラビリティを確保
- **Edge Functions**: グローバル分散エッジネットワークで低レイテンシーを実現
- **データベース**: SupabaseのサーバーレスPostgreSQLで自動スケーリング
- **キャッシュ**: Upstash Redisによる高速データアクセス
- **AI統合**: 複数AIプロバイダーのAPIを抽象化レイヤーで統一管理
- **MCP対応**: Model Context Protocolのext-apps仕様によりリッチなUI統合

## 開発環境セットアップ

```bash
# リポジトリクローン
git clone https://github.com/yourusername/ai-code-team-hub.git
cd ai-code-team-hub

# 依存関係インストール
npm install

# 環境変数設定
cp .env.example .env.local
# .env.localにAPI KEYを設定

# 開発サーバー起動
npm run dev
```

## 環境変数

```
# AI API Keys
OPENAI_API_KEY=your_openai_api_key
ANTHROPIC_API_KEY=your_anthropic_api_key
GOOGLE_AI_API_KEY=your_google_ai_api_key

# Supabase
NEXT_PUBLIC_SUPABASE_URL=your_supabase_url
SUPABASE_SERVICE_ROLE_KEY=your_supabase_key

# NextAuth
NEXTAUTH_SECRET=your_secret
NEXTAUTH_URL=http://localhost:3000

# Redis (Upstash)
UPSTASH_REDIS_URL=your_redis_url
UPSTASH_REDIS_TOKEN=your_redis_token
```

## 参照記事

### Qiita
- [プログラミング雑記 2026年2月4日 #AI - Qiita](https://qiita.com/ishisaka/items/73e29c4da0fdaed7fc07)
- [2025年最新！アプリ開発成功の鍵：プログラミング言語選択の極意とトレンド完全ガイド #Python - Qiita](https://qiita.com/karakurai_rena/items/66a7300ae1a904081f72)

### Zenn
- [週刊AI駆動開発 - 2026年02月01日](https://zenn.dev/pppp303/articles/weekly_ai_20260201)
- [AI全盛期にプログラミング学習は必要か？現役エンジニアが感じる「死の谷」と「新たな必須スキル」](https://zenn.dev/yuukikawabata/articles/ai-programming-necessity-2026)
- [【2万回再生・史上No.1】大企業でAIコードエージェントを浸透させた「外から攻める」戦略](https://zenn.dev/cadp/articles/f8c5d9b8d1457e)

### Dev.to
- [2026 Web Dev Trends That Actually Matter - DEV Community](https://dev.to/isocyanideisgood/2026-web-dev-trends-that-actually-matter-5520)
- [🚀 8 Software Trends Every Senior Developer Should Watch in 2026 - DEV Community](https://dev.to/aymen-hammami/8-software-trends-every-senior-developer-should-watch-in-2026-1bk8)

### その他技術記事
- [「2026年の戦略的テクノロジートレンド」を早くもガートナーが発表。AIネイティブ開発プラットフォーム、コンフィデンシャルコンピューティング、ドメイン特化型言語モデルなど](https://www.publickey1.jp/blog/25/2026ai.html)
- [The 8 trends that will define web development in 2026 - LogRocket Blog](https://blog.logrocket.com/8-trends-web-dev-2026/)
- [Programming in 2026: The Shift in Engineering Trends - MagmaLabs Blog](https://blog.magmalabs.io/2026/01/06/programming-in-2026-the-shift-in-engineering-trends.html)

### YouTube
- [YouTube CEO からのレター：2026 年の展望 - YouTube Blog](https://blog.youtube/intl/ja-jp/inside-youtube/our-priorities-2026/)

## ライセンス

MIT License
