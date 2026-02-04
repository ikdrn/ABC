# API設計書

## 1. 概要

本プロジェクトはNext.js 15のServer Actionsを主に使用するため、従来のREST APIとは異なるアプローチを採用している。

### 1.1 Server Actionsとは

Server Actionsは、クライアントから直接サーバー関数を呼び出せる仕組み。

**従来のREST API**:
```typescript
// クライアント側
const response = await fetch('/api/codes', {
  method: 'POST',
  body: JSON.stringify({ prompt, aiType })
});
const data = await response.json();
```

**Server Actions**:
```typescript
// クライアント側
import { generateCode } from '@/actions/ai';
const result = await generateCode(prompt, aiType);
```

**理由**:
- API Routeの定義が不要、コード量が30%削減
- クライアント-サーバー間の型安全性が自動的に保証
- シリアライズ/デシリアライズが自動化

## 2. Server Actions一覧

### 2.1 AI関連

#### `generateCode`
AIを使用してコードを生成する。

**関数シグネチャ**:
```typescript
async function generateCode(
  prompt: string,
  aiType: AIType,
  options?: {
    projectId?: string;
    temperature?: number;
    maxTokens?: number;
  }
): Promise<{
  success: boolean;
  data?: {
    code: string;
    language: string;
    usage: {
      promptTokens: number;
      completionTokens: number;
      totalTokens: number;
    };
    cost: number;
  };
  error?: {
    code: string;
    message: string;
  };
}>
```

**リクエストパラメータ**:
| パラメータ | 型 | 必須 | 説明 |
|-----------|-----|------|------|
| prompt | string | ○ | コード生成プロンプト（10〜5000文字） |
| aiType | 'openai' \| 'anthropic' \| 'gemini' | ○ | 使用するAI |
| options.projectId | string | × | プロジェクトID（予算チェック用） |
| options.temperature | number | × | 温度（0.0〜2.0、デフォルト0.7） |
| options.maxTokens | number | × | 最大トークン数（デフォルト2000） |

**レスポンス**:
```json
{
  "success": true,
  "data": {
    "code": "function example() {\n  // ...\n}",
    "language": "javascript",
    "usage": {
      "promptTokens": 50,
      "completionTokens": 200,
      "totalTokens": 250
    },
    "cost": 0.00125
  }
}
```

**エラーレスポンス**:
```json
{
  "success": false,
  "error": {
    "code": "BUDGET_EXCEEDED",
    "message": "プロジェクトの予算を超過しています"
  }
}
```

---

#### `compareAIs`
複数のAIに同一プロンプトを実行し、結果を比較する。

**関数シグネチャ**:
```typescript
async function compareAIs(
  prompt: string,
  aiTypes: AIType[],
  options?: {
    projectId?: string;
  }
): Promise<{
  success: boolean;
  data?: Array<{
    aiType: AIType;
    code: string;
    responseTime: number;
    cost: number;
  }>;
  error?: {
    code: string;
    message: string;
  };
}>
```

**リクエストパラメータ**:
| パラメータ | 型 | 必須 | 説明 |
|-----------|-----|------|------|
| prompt | string | ○ | コード生成プロンプト |
| aiTypes | AIType[] | ○ | 比較するAI（2〜3個） |
| options.projectId | string | × | プロジェクトID |

**レスポンス**:
```json
{
  "success": true,
  "data": [
    {
      "aiType": "openai",
      "code": "...",
      "responseTime": 3500,
      "cost": 0.00125
    },
    {
      "aiType": "anthropic",
      "code": "...",
      "responseTime": 4200,
      "cost": 0.0018
    }
  ]
}
```

---

### 2.2 コード管理関連

#### `saveCode`
AI生成コードをライブラリに保存する。

**関数シグネチャ**:
```typescript
async function saveCode(data: {
  content: string;
  language: string;
  projectId: string;
  aiType: AIType;
  prompt: string;
  tags?: string[];
}): Promise<{
  success: boolean;
  data?: {
    id: string;
    qualityScore: QualityScore;
  };
  error?: { code: string; message: string };
}>
```

**リクエストパラメータ**:
| パラメータ | 型 | 必須 | 説明 |
|-----------|-----|------|------|
| content | string | ○ | コード内容 |
| language | string | ○ | プログラミング言語 |
| projectId | string | ○ | プロジェクトID |
| aiType | AIType | ○ | 使用したAI |
| prompt | string | ○ | 生成プロンプト |
| tags | string[] | × | タグ配列 |

**レスポンス**:
```json
{
  "success": true,
  "data": {
    "id": "uuid-here",
    "qualityScore": {
      "readability": 85,
      "maintainability": 78,
      "security": 92,
      "performance": 80,
      "overallScore": 84,
      "suggestions": [
        {
          "type": "maintainability",
          "severity": "medium",
          "message": "関数の複雑度が15です。10以下に分割することを推奨します。",
          "lineNumber": 42
        }
      ]
    }
  }
}
```

---

#### `getCodes`
プロジェクトのコード一覧を取得する。

**関数シグネチャ**:
```typescript
async function getCodes(filters: {
  projectId: string;
  tags?: string[];
  aiType?: AIType;
  language?: string;
  limit?: number;
  offset?: number;
}): Promise<{
  success: boolean;
  data?: {
    codes: Code[];
    total: number;
  };
  error?: { code: string; message: string };
}>
```

**リクエストパラメータ**:
| パラメータ | 型 | 必須 | 説明 |
|-----------|-----|------|------|
| projectId | string | ○ | プロジェクトID |
| tags | string[] | × | 絞り込みタグ |
| aiType | AIType | × | AI種別で絞り込み |
| language | string | × | 言語で絞り込み |
| limit | number | × | 取得件数（デフォルト20） |
| offset | number | × | オフセット（ページネーション用） |

**レスポンス**: コード配列と総件数

---

### 2.3 レビュー関連

#### `requestReview`
コードレビューを依頼する。

**関数シグネチャ**:
```typescript
async function requestReview(data: {
  codeId: string;
  reviewerId: string;
  message?: string;
}): Promise<{
  success: boolean;
  data?: { reviewId: string };
  error?: { code: string; message: string };
}>
```

**リクエストパラメータ**:
| パラメータ | 型 | 必須 | 説明 |
|-----------|-----|------|------|
| codeId | string | ○ | コードID |
| reviewerId | string | ○ | レビュアーID |
| message | string | × | 依頼メッセージ |

---

#### `submitReview`
レビュー結果を送信する。

**関数シグネチャ**:
```typescript
async function submitReview(data: {
  reviewId: string;
  status: 'approved' | 'changes_requested';
  rating: number;
  comments: Array<{
    content: string;
    lineNumber?: number;
  }>;
}): Promise<{
  success: boolean;
  error?: { code: string; message: string };
}>
```

**リクエストパラメータ**:
| パラメータ | 型 | 必須 | 説明 |
|-----------|-----|------|------|
| reviewId | string | ○ | レビューID |
| status | 'approved' \| 'changes_requested' | ○ | レビューステータス |
| rating | number | ○ | 5段階評価（1〜5） |
| comments | Comment[] | ○ | コメント配列 |

---

### 2.4 コスト管理関連

#### `getProjectCostAnalytics`
プロジェクトのコスト分析データを取得する。

**関数シグネチャ**:
```typescript
async function getProjectCostAnalytics(data: {
  projectId: string;
  period: 'daily' | 'weekly' | 'monthly';
  startDate: Date;
  endDate: Date;
}): Promise<{
  success: boolean;
  data?: {
    costTrend: Array<{ date: Date; totalCost: number; apiCalls: number }>;
    costByAI: Array<{ aiType: AIType; totalCost: number; tokenCount: number }>;
    costByMember: Array<{ userId: string; userName: string; totalCost: number }>;
    budget: {
      limit: number;
      used: number;
      remaining: number;
      percentage: number;
    };
  };
  error?: { code: string; message: string };
}>
```

**リクエストパラメータ**:
| パラメータ | 型 | 必須 | 説明 |
|-----------|-----|------|------|
| projectId | string | ○ | プロジェクトID |
| period | 'daily' \| 'weekly' \| 'monthly' | ○ | 集計期間 |
| startDate | Date | ○ | 開始日 |
| endDate | Date | ○ | 終了日 |

---

#### `updateProjectBudget`
プロジェクトの予算設定を更新する。

**関数シグネチャ**:
```typescript
async function updateProjectBudget(data: {
  projectId: string;
  monthlyLimit: number;
  alertThreshold: number;
}): Promise<{
  success: boolean;
  error?: { code: string; message: string };
}>
```

**リクエストパラメータ**:
| パラメータ | 型 | 必須 | 説明 |
|-----------|-----|------|------|
| projectId | string | ○ | プロジェクトID |
| monthlyLimit | number | ○ | 月次予算上限（USD） |
| alertThreshold | number | ○ | アラート閾値（1〜100%） |

---

## 3. エラーコード一覧

| エラーコード | HTTPステータス相当 | 説明 |
|-------------|------------------|------|
| VALIDATION_ERROR | 400 | リクエストパラメータが不正 |
| AUTHENTICATION_ERROR | 401 | 認証が必要 |
| PERMISSION_ERROR | 403 | 権限がない |
| NOT_FOUND | 404 | リソースが見つからない |
| BUDGET_EXCEEDED | 402 | プロジェクトの予算を超過 |
| AI_API_ERROR | 502 | AI APIの呼び出しに失敗 |
| DATABASE_ERROR | 500 | データベースエラー |
| INTERNAL_SERVER_ERROR | 500 | サーバー内部エラー |

**理由**: エラーコードを統一することで、クライアント側のエラーハンドリングが容易になる

## 4. レート制限

### 4.1 制限内容

| エンドポイント | 制限 | 理由 |
|--------------|------|------|
| generateCode | 100回/時間/ユーザー | AI API呼び出しコストを抑制 |
| compareAIs | 20回/時間/ユーザー | 複数AI同時呼び出しのため制限を厳しく |
| その他 | 1000回/時間/ユーザー | 通常操作は十分な余裕を持たせる |

### 4.2 実装方法

Upstash Redisを使用したスライディングウィンドウ方式。

```typescript
// 理由: スライディングウィンドウにより正確なレート制限を実現
// 固定ウィンドウと比較して、境界での急激なアクセスを防止

async function checkRateLimit(userId: string, action: string): Promise<boolean> {
  const key = `ratelimit:${userId}:${action}`;
  const limit = RATE_LIMITS[action];
  const window = 3600; // 1時間

  const count = await redis.incr(key);
  if (count === 1) {
    await redis.expire(key, window);
  }

  return count <= limit;
}
```

## 5. 認証・認可

### 5.1 認証フロー

NextAuth.js v5を使用したセッションベース認証。

```typescript
// 理由: Server Actionsでセッション情報を取得し、認証チェック
// ミドルウェアよりも柔軟な権限チェックが可能

import { auth } from '@/lib/auth';

async function protectedAction() {
  const session = await auth();
  if (!session) {
    throw new AuthenticationError();
  }

  // セッション情報からユーザーIDを取得
  const userId = session.user.id;
  // ...
}
```

### 5.2 権限チェック

ロールベースのアクセス制御（RBAC）。

| ロール | できること |
|--------|----------|
| developer | コード生成、保存、レビュー依頼 |
| tech_lead | 上記 + コードレビュー、品質評価 |
| manager | 上記 + コスト分析、予算設定 |
| admin | 上記 + チーム管理、メンバー招待 |

```typescript
// 理由: 各アクションで必要な権限をチェック
// 不正なアクセスを防止

function requireRole(roles: UserRole[]) {
  return async function (session: Session) {
    if (!roles.includes(session.user.role)) {
      throw new PermissionError();
    }
  };
}
```

## 6. WebSocket（リアルタイム通知）

Supabaseのリアルタイムサブスクリプション機能を使用。

### 6.1 レビュー通知

```typescript
// 理由: レビュー依頼、コメント追加時にリアルタイムで通知
// ポーリングと比較して効率的、サーバー負荷を削減

import { supabase } from '@/lib/supabase';

const channel = supabase
  .channel('reviews')
  .on(
    'postgres_changes',
    {
      event: 'INSERT',
      schema: 'public',
      table: 'reviews',
      filter: `reviewer_id=eq.${userId}`,
    },
    (payload) => {
      // 新しいレビュー依頼を通知
      showNotification(payload.new);
    }
  )
  .subscribe();
```

---

**作成日**: 2026年2月4日
**作成者**: AI Code Team Hub開発チーム
**バージョン**: 1.0
