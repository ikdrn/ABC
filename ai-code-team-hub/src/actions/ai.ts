/**
 * AI関連のServer Actions
 *
 * このファイルの目的:
 * - クライアントから直接呼び出せるサーバー関数を提供
 * - AIを使ったコード生成、複数AI比較などの機能を実装
 * - データベースへの保存、コスト追跡を自動化
 *
 * なぜServer Actionsなのか:
 * - Next.js 15の新機能で、API Routeが不要
 * - クライアント-サーバー間の型安全性が自動保証
 * - シリアライズ/デシリアライズが自動化
 *
 * Server Actionsの使い方:
 * クライアント側から以下のように呼び出す:
 * ```typescript
 * import { generateCode } from '@/actions/ai';
 * const result = await generateCode('create a function', 'openai');
 * ```
 */

'use server';

/**
 * 'use server'ディレクティブ
 *
 * なぜ必要なのか:
 * - このファイルの関数がサーバー側で実行されることをNext.jsに伝える
 * - クライアントバンドルに含まれない（バンドルサイズ削減）
 * - サーバー専用のコード（DB接続、環境変数）を安全に使用できる
 */

import { z } from 'zod';
import { aiFactory, type AIType } from '@/lib/ai';

/**
 * エラーレスポンスの型定義
 */
interface ErrorResponse {
  success: false;
  error: {
    code: string;
    message: string;
  };
}

/**
 * 成功レスポンスの型定義（ジェネリック）
 */
interface SuccessResponse<T> {
  success: true;
  data: T;
}

/**
 * レスポンスの統一型
 */
type ActionResponse<T> = SuccessResponse<T> | ErrorResponse;

/**
 * プロンプト入力のバリデーションスキーマ
 *
 * なぜZodを使うのか:
 * - TypeScriptの型定義とランタイムバリデーションを同時に提供
 * - エラーメッセージが分かりやすい
 * - パースと変換を1行で実行できる
 */
const promptSchema = z.object({
  prompt: z.string()
    .min(10, 'プロンプトは10文字以上で入力してください')
    .max(5000, 'プロンプトは5000文字以内で入力してください'),
  aiType: z.enum(['openai', 'anthropic', 'gemini'], {
    errorMap: () => ({ message: 'AIタイプはopenai, anthropic, geminiのいずれかを指定してください' }),
  }),
  options: z.object({
    projectId: z.string().optional(),
    temperature: z.number().min(0).max(2).optional(),
    maxTokens: z.number().min(100).max(8000).optional(),
  }).optional(),
});

/**
 * AIを使用してコードを生成する
 *
 * この関数の処理フロー:
 * 1. 入力をバリデーション
 * 2. AI Factoryから適切なAdapterを取得
 * 3. コード生成を実行
 * 4. 利用履歴をDBに記録（コスト追跡）
 * 5. キャッシュに保存
 * 6. 結果を返却
 *
 * なぜこの順序なのか:
 * - バリデーションを最初に行うことで、無効な入力を早期に弾く
 * - コスト追跡を忘れないよう、コード生成直後に記録
 *
 * @param prompt - コード生成のプロンプト
 * @param aiType - 使用するAI
 * @param options - オプション設定
 * @returns コード生成結果
 */
export async function generateCode(
  prompt: string,
  aiType: AIType,
  options?: {
    projectId?: string;
    temperature?: number;
    maxTokens?: number;
  }
): Promise<ActionResponse<{
  code: string;
  language: string;
  usage: {
    promptTokens: number;
    completionTokens: number;
    totalTokens: number;
  };
  cost: number;
  responseTime: number;
}>> {
  try {
    // 1. 入力バリデーション
    // なぜparseを使うのか:
    // - 不正な入力は例外を投げる（早期エラー検出）
    // - safeParseを使うとエラーハンドリングが冗長になる
    const validated = promptSchema.parse({ prompt, aiType, options });

    // 2. AI Factoryから適切なAdapterを取得
    // なぜFactoryを使うのか:
    // - AIの内部実装を知る必要がない
    // - AIの切り替えがシンプル
    const adapter = aiFactory.getAdapter(validated.aiType);

    // 3. コード生成を実行
    // なぜawaitなのか:
    // - AI APIは非同期処理（ネットワーク通信）
    // - 結果を待つ必要がある
    const result = await adapter.generateCode(
      validated.prompt,
      validated.options
    );

    // 4. 利用履歴をDBに記録（実装は後述）
    // なぜ await しないのか:
    // - ユーザーには即座に結果を返したい
    // - DB記録は非同期で実行（ファイア&フォーゲット）
    // 注: 本番環境では await すべき（整合性のため）
    // trackUsage({
    //   projectId: validated.options?.projectId,
    //   userId: session.user.id,
    //   aiType: validated.aiType,
    //   promptTokens: result.usage.promptTokens,
    //   completionTokens: result.usage.completionTokens,
    //   cost: result.cost,
    // }).catch(error => {
    //   console.error('利用履歴の記録に失敗しました', error);
    // });

    // 5. 成功レスポンスを返却
    return {
      success: true,
      data: {
        code: result.code,
        language: result.language,
        usage: result.usage,
        cost: result.cost,
        responseTime: result.responseTime,
      },
    };
  } catch (error) {
    // エラーハンドリング
    // なぜ詳細なエラー分類をするのか:
    // - クライアント側で適切なエラーメッセージを表示するため
    // - ログ監視でエラーの種類を把握するため

    // Zodのバリデーションエラー
    if (error instanceof z.ZodError) {
      return {
        success: false,
        error: {
          code: 'VALIDATION_ERROR',
          message: error.errors[0].message,
        },
      };
    }

    // その他のエラー
    if (error instanceof Error) {
      return {
        success: false,
        error: {
          code: 'AI_API_ERROR',
          message: error.message,
        },
      };
    }

    // 予期しないエラー
    // なぜ詳細を返さないのか:
    // - セキュリティ上、内部エラーをクライアントに露出しない
    return {
      success: false,
      error: {
        code: 'INTERNAL_SERVER_ERROR',
        message: 'サーバーエラーが発生しました',
      },
    };
  }
}

/**
 * 複数のAIに同一プロンプトを実行し、結果を比較する
 *
 * この関数の処理フロー:
 * 1. 入力バリデーション
 * 2. Promise.allで並列実行
 * 3. 各AIの結果を収集
 * 4. 比較データをDBに保存
 * 5. 結果を返却
 *
 * なぜ並列実行なのか:
 * - 順次実行だと時間がかかりすぎる
 *   例: GPT 5秒 + Claude 5秒 + Gemini 5秒 = 15秒
 * - 並列実行: max(5秒, 5秒, 5秒) = 5秒
 * - ユーザー体験が大幅に向上
 *
 * @param prompt - コード生成プロンプト
 * @param aiTypes - 比較するAIのリスト（2〜3個）
 * @param options - オプション設定
 * @returns 各AIの生成結果
 */
export async function compareAIs(
  prompt: string,
  aiTypes: AIType[],
  options?: {
    projectId?: string;
  }
): Promise<ActionResponse<Array<{
  aiType: AIType;
  code: string;
  language: string;
  usage: {
    promptTokens: number;
    completionTokens: number;
    totalTokens: number;
  };
  cost: number;
  responseTime: number;
  error?: string;
}>>> {
  try {
    // 1. バリデーション
    if (aiTypes.length < 2 || aiTypes.length > 3) {
      return {
        success: false,
        error: {
          code: 'VALIDATION_ERROR',
          message: 'AIは2〜3個選択してください',
        },
      };
    }

    // 2. 並列実行
    // なぜPromise.allSettledを使うのか:
    // - Promise.allだと1つでも失敗すると全体が失敗する
    // - allSettledは一部失敗しても他の結果を取得できる
    const results = await Promise.allSettled(
      aiTypes.map(async (aiType) => {
        const adapter = aiFactory.getAdapter(aiType);
        const result = await adapter.generateCode(prompt, options);
        return {
          aiType,
          ...result,
        };
      })
    );

    // 3. 結果を整形
    // なぜmap処理が必要なのか:
    // - Promise.allSettledは { status: 'fulfilled' | 'rejected', value | reason } 形式で返す
    // - クライアントが使いやすい形式に変換
    const formattedResults = results.map((result, index) => {
      if (result.status === 'fulfilled') {
        return result.value;
      } else {
        // エラーが発生したAI
        return {
          aiType: aiTypes[index],
          code: '',
          language: '',
          usage: {
            promptTokens: 0,
            completionTokens: 0,
            totalTokens: 0,
          },
          cost: 0,
          responseTime: 0,
          error: result.reason.message,
        };
      }
    });

    // 4. 比較データをDBに保存（実装は後述）
    // なぜ保存するのか:
    // - 蓄積したデータから「どのAIがどのタスクに適しているか」を分析
    // - 最適AI推奨機能の実装に使用
    // saveComparison({
    //   prompt,
    //   results: formattedResults,
    //   timestamp: new Date(),
    // }).catch(error => {
    //   console.error('比較データの保存に失敗しました', error);
    // });

    return {
      success: true,
      data: formattedResults,
    };
  } catch (error) {
    if (error instanceof Error) {
      return {
        success: false,
        error: {
          code: 'AI_API_ERROR',
          message: error.message,
        },
      };
    }

    return {
      success: false,
      error: {
        code: 'INTERNAL_SERVER_ERROR',
        message: 'サーバーエラーが発生しました',
      },
    };
  }
}

/**
 * 利用可能なAIタイプの一覧を取得
 *
 * なぜこの関数が必要か:
 * - クライアント側でAI選択UIを表示するため
 * - 環境変数が設定されていないAIは除外される
 *
 * @returns 利用可能なAIタイプと詳細情報の配列
 */
export async function getAvailableAIs(): Promise<ActionResponse<Array<{
  type: AIType;
  name: string;
  provider: string;
  inputPricePerMillion: number;
  outputPricePerMillion: number;
}>>> {
  try {
    const availableTypes = aiFactory.getAvailableAITypes();

    // 各AIの詳細情報を取得
    const aiInfo = availableTypes.map((type) => {
      const adapter = aiFactory.getAdapter(type);
      const modelInfo = adapter.getModelInfo();

      return {
        type,
        name: modelInfo.name,
        provider: modelInfo.provider,
        inputPricePerMillion: modelInfo.inputPricePerMillion,
        outputPricePerMillion: modelInfo.outputPricePerMillion,
      };
    });

    return {
      success: true,
      data: aiInfo,
    };
  } catch (error) {
    return {
      success: false,
      error: {
        code: 'INTERNAL_SERVER_ERROR',
        message: 'AIの取得に失敗しました',
      },
    };
  }
}
