# 05_API設計書

## 1. 概要

TaskFlow AIはNext.js 15のServer Actionsを使用してAPIを実装します。
従来のREST APIエンドポイントではなく、型安全なServer Actionsで実装することで、
フロントエンドとバックエンドの境界をシームレスにします。

### 1.1 Server Actionsの利点

- **型安全性**: TypeScriptの型がクライアントとサーバーで共有される
- **自動シリアライゼーション**: 複雑なデータ型も自動でシリアライズ
- **プログレッシブエンハンスメント**: JavaScriptなしでもフォーム送信が可能
- **キャッシング**: Next.jsのキャッシュ戦略が自動適用
- **エラーハンドリング**: 統一されたエラーハンドリング

## 2. Server Actions一覧

### 2.1 認証関連

#### signIn

```typescript
/**
 * ユーザーをサインインさせます。
 *
 * OAuth 2.0を使用してGoogleまたはGitHubでサインインします。
 * 初回サインイン時は自動でユーザーレコードを作成します。
 *
 * @param provider - 'google' | 'github'
 * @returns サインイン成功時はユーザー情報、失敗時はエラー
 */
'use server'

export async function signIn(provider: 'google' | 'github') {
  // NextAuth.jsのsignIn関数を呼び出す
  return await nextAuthSignIn(provider);
}
```

#### signOut

```typescript
/**
 * ユーザーをサインアウトさせます。
 *
 * セッションを破棄し、ログイン画面にリダイレクトします。
 */
'use server'

export async function signOut() {
  return await nextAuthSignOut();
}
```

### 2.2 タスク管理

#### createTask

```typescript
/**
 * 新しいタスクを作成します。
 *
 * フロー:
 * 1. 入力値をZodスキーマで検証
 * 2. AIエージェントで自然言語をステップに分解
 * 3. トランザクションでタスクとステップをデータベースに保存
 * 4. 成功した場合、タスク詳細画面にリダイレクト
 *
 * @param formData - フォームデータまたはオブジェクト
 * @returns { success: true, taskId } または { success: false, error }
 */
'use server'

export async function createTask(
  prevState: any,
  formData: FormData
): Promise<ActionResult<{ taskId: string }>> {
  // セッションチェック
  const session = await getServerSession();
  if (!session) {
    return { success: false, error: '認証が必要です' };
  }

  // 入力検証
  const validationResult = CreateTaskSchema.safeParse({
    name: formData.get('name'),
    description: formData.get('description'),
    schedule: formData.get('schedule'),
  });

  if (!validationResult.success) {
    return {
      success: false,
      error: '入力値が不正です',
      fieldErrors: validationResult.error.flatten().fieldErrors
    };
  }

  const { name, description, schedule } = validationResult.data;

  try {
    // AIエージェントでタスク分解
    const steps = await aiAgentEngine.decomposeTask(description);

    // データベースに保存（トランザクション）
    const task = await prisma.$transaction(async (tx) => {
      const newTask = await tx.task.create({
        data: {
          userId: session.user.id,
          name,
          description,
          schedule: schedule ? JSON.parse(schedule) : null,
          notification: {
            onSuccess: true,
            onError: true,
            emails: [session.user.email]
          }
        }
      });

      // ステップを保存
      await tx.taskStep.createMany({
        data: steps.map((step, index) => ({
          taskId: newTask.id,
          order: index + 1,
          action: step.action,
          parameters: step.parameters,
          description: step.description,
          preconditions: step.preconditions || [],
          expectedOutput: step.expectedOutput
        }))
      });

      return newTask;
    });

    // キャッシュを無効化
    revalidatePath('/tasks');

    return { success: true, data: { taskId: task.id } };
  } catch (error) {
    console.error('タスク作成エラー:', error);
    return { success: false, error: 'タスクの作成に失敗しました' };
  }
}
```

#### getTasks

```typescript
/**
 * ユーザーのタスク一覧を取得します。
 *
 * @param filters - フィルター条件（オプション）
 * @returns タスクの配列
 */
'use server'

export async function getTasks(filters?: {
  status?: 'active' | 'inactive' | 'archived';
  search?: string;
}): Promise<Task[]> {
  const session = await getServerSession();
  if (!session) {
    throw new Error('認証が必要です');
  }

  const tasks = await prisma.task.findMany({
    where: {
      userId: session.user.id,
      ...(filters?.status && { status: filters.status }),
      ...(filters?.search && {
        OR: [
          { name: { contains: filters.search, mode: 'insensitive' } },
          { description: { contains: filters.search, mode: 'insensitive' } }
        ]
      })
    },
    include: {
      steps: {
        orderBy: { order: 'asc' }
      },
      _count: {
        select: { executions: true }
      }
    },
    orderBy: { createdAt: 'desc' }
  });

  return tasks;
}
```

#### getTaskById

```typescript
/**
 * タスク詳細を取得します。
 *
 * @param taskId - タスクID
 * @returns タスク情報（ステップと直近の実行履歴を含む）
 */
'use server'

export async function getTaskById(taskId: string): Promise<TaskDetail> {
  const session = await getServerSession();
  if (!session) {
    throw new Error('認証が必要です');
  }

  const task = await prisma.task.findUnique({
    where: { id: taskId },
    include: {
      steps: {
        orderBy: { order: 'asc' }
      },
      executions: {
        take: 10,
        orderBy: { startedAt: 'desc' },
        include: {
          stepResults: {
            include: {
              step: true
            }
          }
        }
      }
    }
  });

  // 認可チェック: タスクの所有者のみアクセス可能
  if (!task || task.userId !== session.user.id) {
    throw new Error('タスクが見つかりません');
  }

  return task;
}
```

#### updateTask

```typescript
/**
 * タスクを更新します。
 *
 * @param taskId - タスクID
 * @param data - 更新するデータ
 * @returns { success: true } または { success: false, error }
 */
'use server'

export async function updateTask(
  taskId: string,
  data: Partial<UpdateTaskInput>
): Promise<ActionResult<void>> {
  const session = await getServerSession();
  if (!session) {
    return { success: false, error: '認証が必要です' };
  }

  // 認可チェック
  const task = await prisma.task.findUnique({
    where: { id: taskId }
  });

  if (!task || task.userId !== session.user.id) {
    return { success: false, error: 'タスクが見つかりません' };
  }

  try {
    await prisma.task.update({
      where: { id: taskId },
      data
    });

    revalidatePath(`/tasks/${taskId}`);
    return { success: true };
  } catch (error) {
    console.error('タスク更新エラー:', error);
    return { success: false, error: 'タスクの更新に失敗しました' };
  }
}
```

#### deleteTask

```typescript
/**
 * タスクを削除します。
 *
 * カスケード削除により、関連するステップと実行履歴も削除されます。
 *
 * @param taskId - タスクID
 * @returns { success: true } または { success: false, error }
 */
'use server'

export async function deleteTask(taskId: string): Promise<ActionResult<void>> {
  const session = await getServerSession();
  if (!session) {
    return { success: false, error: '認証が必要です' };
  }

  // 認可チェック
  const task = await prisma.task.findUnique({
    where: { id: taskId }
  });

  if (!task || task.userId !== session.user.id) {
    return { success: false, error: 'タスクが見つかりません' };
  }

  try {
    await prisma.task.delete({
      where: { id: taskId }
    });

    revalidatePath('/tasks');
    return { success: true };
  } catch (error) {
    console.error('タスク削除エラー:', error);
    return { success: false, error: 'タスクの削除に失敗しました' };
  }
}
```

### 2.3 タスク実行

#### executeTask

```typescript
/**
 * タスクを実行します。
 *
 * この関数は非同期で実行され、すぐに制御を返します。
 * 実行状況は実行IDで追跡できます。
 *
 * @param taskId - タスクID
 * @returns { success: true, executionId } または { success: false, error }
 */
'use server'

export async function executeTask(
  taskId: string
): Promise<ActionResult<{ executionId: string }>> {
  const session = await getServerSession();
  if (!session) {
    return { success: false, error: '認証が必要です' };
  }

  // 認可チェック
  const task = await prisma.task.findUnique({
    where: { id: taskId },
    include: { steps: { orderBy: { order: 'asc' } } }
  });

  if (!task || task.userId !== session.user.id) {
    return { success: false, error: 'タスクが見つかりません' };
  }

  // 既に実行中かチェック
  const runningExecution = await prisma.execution.findFirst({
    where: {
      taskId,
      status: 'running'
    }
  });

  if (runningExecution) {
    return { success: false, error: 'タスクは既に実行中です' };
  }

  try {
    // 実行レコードを作成
    const execution = await prisma.execution.create({
      data: {
        taskId,
        startedAt: new Date(),
        status: 'running',
        metadata: {
          trigger: 'manual',
          runtime: 'edge',
          model: 'gpt-4-turbo'
        }
      }
    });

    // バックグラウンドでタスクを実行
    // （await しないことで非同期実行）
    taskService.executeTaskInBackground(task, execution.id);

    revalidatePath(`/tasks/${taskId}`);
    return { success: true, data: { executionId: execution.id } };
  } catch (error) {
    console.error('タスク実行エラー:', error);
    return { success: false, error: 'タスクの実行に失敗しました' };
  }
}
```

#### getExecutions

```typescript
/**
 * タスクの実行履歴を取得します。
 *
 * @param taskId - タスクID
 * @param options - ページネーションとフィルター
 * @returns 実行履歴の配列
 */
'use server'

export async function getExecutions(
  taskId: string,
  options?: {
    status?: ExecutionStatus;
    limit?: number;
    offset?: number;
  }
): Promise<Execution[]> {
  const session = await getServerSession();
  if (!session) {
    throw new Error('認証が必要です');
  }

  // 認可チェック
  const task = await prisma.task.findUnique({
    where: { id: taskId }
  });

  if (!task || task.userId !== session.user.id) {
    throw new Error('タスクが見つかりません');
  }

  const executions = await prisma.execution.findMany({
    where: {
      taskId,
      ...(options?.status && { status: options.status })
    },
    take: options?.limit || 50,
    skip: options?.offset || 0,
    orderBy: { startedAt: 'desc' }
  });

  return executions;
}
```

#### getExecutionDetail

```typescript
/**
 * 実行詳細を取得します。
 *
 * @param executionId - 実行ID
 * @returns 実行詳細（ステップ結果を含む）
 */
'use server'

export async function getExecutionDetail(
  executionId: string
): Promise<ExecutionDetail> {
  const session = await getServerSession();
  if (!session) {
    throw new Error('認証が必要です');
  }

  const execution = await prisma.execution.findUnique({
    where: { id: executionId },
    include: {
      task: true,
      stepResults: {
        include: {
          step: true
        },
        orderBy: { startedAt: 'asc' }
      }
    }
  });

  if (!execution || execution.task.userId !== session.user.id) {
    throw new Error('実行履歴が見つかりません');
  }

  return execution;
}
```

### 2.4 AIタスク分解プレビュー

#### previewTaskDecomposition

```typescript
/**
 * タスク説明をAIで分解してプレビューします。
 *
 * タスク作成画面でリアルタイムプレビューを表示するために使用します。
 * この関数は実際にデータベースに保存しません。
 *
 * @param description - タスクの説明（自然言語）
 * @returns 分解されたステップの配列
 */
'use server'

export async function previewTaskDecomposition(
  description: string
): Promise<ActionResult<TaskStep[]>> {
  const session = await getServerSession();
  if (!session) {
    return { success: false, error: '認証が必要です' };
  }

  // 説明の長さをチェック
  if (description.length < 10 || description.length > 1000) {
    return {
      success: false,
      error: 'タスク説明は10〜1000文字で入力してください'
    };
  }

  try {
    // AIエージェントでタスク分解
    const steps = await aiAgentEngine.decomposeTask(description);

    return { success: true, data: steps };
  } catch (error) {
    console.error('タスク分解エラー:', error);
    return {
      success: false,
      error: 'タスクの分解に失敗しました。説明を具体的に記述してください。'
    };
  }
}
```

## 3. 共通型定義

### 3.1 ActionResult型

```typescript
/**
 * Server Actionの戻り値の型
 *
 * 成功時はdataを、失敗時はerrorを返します。
 */
export type ActionResult<T = void> =
  | { success: true; data?: T }
  | { success: false; error: string; fieldErrors?: Record<string, string[]> };
```

### 3.2 Zodスキーマ

```typescript
import { z } from 'zod';

/**
 * タスク作成時の入力検証スキーマ
 */
export const CreateTaskSchema = z.object({
  name: z.string().min(1, 'タスク名は必須です').max(100, 'タスク名は100文字以内です'),
  description: z.string()
    .min(10, 'タスク説明は10文字以上で入力してください')
    .max(1000, 'タスク説明は1000文字以内です'),
  schedule: z.string().optional(),
  notification: z.object({
    onSuccess: z.boolean().default(true),
    onError: z.boolean().default(true),
    emails: z.array(z.string().email()).optional(),
    slackChannels: z.array(z.string()).optional()
  }).optional()
});

/**
 * タスク更新時の入力検証スキーマ
 */
export const UpdateTaskSchema = z.object({
  name: z.string().min(1).max(100).optional(),
  description: z.string().min(10).max(1000).optional(),
  status: z.enum(['active', 'inactive', 'archived']).optional(),
  schedule: z.string().optional(),
  notification: z.object({
    onSuccess: z.boolean(),
    onError: z.boolean(),
    emails: z.array(z.string().email()),
    slackChannels: z.array(z.string())
  }).optional()
});
```

## 4. エラーハンドリング

### 4.1 エラーの種類

| エラー種別 | HTTPステータス | 説明 |
|----------|---------------|-----|
| ValidationError | 400 | 入力値が不正 |
| UnauthorizedError | 401 | 認証が必要 |
| ForbiddenError | 403 | 権限がない |
| NotFoundError | 404 | リソースが見つからない |
| ConflictError | 409 | リソースが競合（既に実行中など） |
| InternalError | 500 | サーバー内部エラー |

### 4.2 エラーレスポンス形式

```typescript
{
  success: false,
  error: "エラーメッセージ（ユーザーに表示可能）",
  fieldErrors?: {
    name: ["タスク名は必須です"],
    description: ["タスク説明は10文字以上です"]
  }
}
```

### 4.3 エラーハンドリングの実装例

```typescript
try {
  // 処理
} catch (error) {
  if (error instanceof PrismaClientKnownRequestError) {
    // データベースエラー
    if (error.code === 'P2002') {
      return { success: false, error: '既に存在します' };
    }
  } else if (error instanceof AIError) {
    // AIエラー
    return { success: false, error: 'AIの処理に失敗しました' };
  }

  // 予期しないエラー
  console.error('予期しないエラー:', error);
  return { success: false, error: 'エラーが発生しました' };
}
```

## 5. 認証・認可

### 5.1 認証チェック

すべてのServer Actionで以下のパターンを使用します。

```typescript
const session = await getServerSession();
if (!session) {
  return { success: false, error: '認証が必要です' };
}
```

### 5.2 認可チェック

リソースの所有者のみがアクセスできるようにします。

```typescript
const task = await prisma.task.findUnique({ where: { id: taskId } });
if (!task || task.userId !== session.user.id) {
  return { success: false, error: 'タスクが見つかりません' };
}
```

## 6. レート制限

将来的には、Server Actionsにレート制限を実装します。

```typescript
import { rateLimit } from '@/lib/rate-limit';

export async function createTask(...) {
  // レート制限チェック（1分あたり10リクエスト）
  const allowed = await rateLimit.check(session.user.id, 10, 60);
  if (!allowed) {
    return { success: false, error: 'レート制限に達しました。しばらく待ってから再試行してください。' };
  }

  // 処理
}
```

## 7. キャッシング戦略

### 7.1 revalidatePath

データ変更後にキャッシュを無効化します。

```typescript
// タスク作成後
revalidatePath('/tasks');

// タスク更新後
revalidatePath(`/tasks/${taskId}`);

// 実行後
revalidatePath(`/tasks/${taskId}`);
revalidatePath(`/executions/${executionId}`);
```

### 7.2 キャッシュタグ

将来的にはキャッシュタグを使用して細かく制御できます。

```typescript
export async function getTasks() {
  return await fetch('/api/tasks', {
    next: { tags: ['tasks', `user:${userId}`] }
  });
}

// タスク作成後
revalidateTag(`user:${userId}`);
```

---

**作成日**: 2026年2月5日
**作成者**: TaskFlow AI開発チーム
**バージョン**: 1.0
