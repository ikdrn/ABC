/**
 * AIエージェントエンジン
 *
 * このファイルは、LangGraphを使用してAIエージェントを制御します。
 * 2026年のトレンドである「AIエージェントのマルチステップ自律実行」を実装しています。
 *
 * 主な機能:
 * 1. 自然言語のタスク説明をステップに分解
 * 2. 各ステップを順次または並列で実行
 * 3. エラー発生時は自己修復マネージャーに委譲
 */

import { ChatOpenAI } from '@langchain/openai';
import { StateGraph, END } from '@langchain/langgraph';
import { z } from 'zod';

/**
 * タスクステップの型定義
 */
export interface TaskStep {
  /** 実行順序（1から始まる） */
  order: number;

  /** アクションタイプ */
  action: 'HTTP_REQUEST' | 'DATA_TRANSFORM' | 'SEND_EMAIL' | 'SLACK_POST' | 'WAIT';

  /** アクション固有のパラメータ */
  parameters: Record<string, unknown>;

  /** ステップの説明（AIが生成） */
  description: string;

  /** 前提条件（このステップを実行するために必要な条件） */
  preconditions?: string[];

  /** 期待される出力（次のステップへの入力となる） */
  expectedOutput?: string;
}

/**
 * タスク分解結果のZodスキーマ
 *
 * OpenAIのStructured Outputsを使用するため、Zodスキーマで定義します。
 * これにより、LLMの出力が必ず期待した形式になります。
 */
const TaskDecompositionSchema = z.object({
  steps: z.array(
    z.object({
      action: z.enum(['HTTP_REQUEST', 'DATA_TRANSFORM', 'SEND_EMAIL', 'SLACK_POST', 'WAIT']),
      parameters: z.record(z.unknown()),
      description: z.string(),
      preconditions: z.array(z.string()).optional(),
      expectedOutput: z.string().optional(),
    })
  ),
});

/**
 * AIエージェントエンジンクラス
 *
 * LangGraphとOpenAI GPT-4を使用してタスクを分解・実行します。
 */
export class AIAgentEngine {
  private llm: ChatOpenAI;

  constructor() {
    // OpenAI GPT-4モデルを初期化
    // 温度パラメータを0.3に設定して、出力の一貫性を高める
    this.llm = new ChatOpenAI({
      modelName: 'gpt-4-turbo',
      temperature: 0.3,
      // Structured Outputsを有効化
      // これにより、出力が必ずZodスキーマに準拠します
      configuration: {
        responseFormat: {
          type: 'json_schema',
          json_schema: {
            name: 'task_decomposition',
            strict: true,
            schema: TaskDecompositionSchema,
          },
        },
      },
    });
  }

  /**
   * 自然言語のタスク説明をステップに分解します。
   *
   * この関数は、Vibe Coding（自然言語プログラミング）の核心部分です。
   * ユーザーが自然言語で記述したタスクを、実行可能なステップに変換します。
   *
   * 処理フロー:
   * 1. プロンプトを構築（タスク説明とシステム指示を含む）
   * 2. OpenAI GPT-4に送信
   * 3. 構造化された出力（JSON）を受け取る
   * 4. 各ステップにorder番号を付与
   *
   * @param description - 自然言語のタスク説明
   * @returns タスクステップの配列（実行順に並んでいる）
   *
   * @throws AIError - LLMの呼び出しに失敗した場合
   * @throws ParseError - LLMの応答を解析できない場合
   *
   * @example
   * const engine = new AIAgentEngine();
   * const steps = await engine.decomposeTask(
   *   '毎週月曜日の9時に売上データをExcelにまとめてメール送信'
   * );
   *
   * // steps = [
   * //   {
   * //     order: 1,
   * //     action: 'HTTP_REQUEST',
   * //     parameters: { url: 'https://api.example.com/sales', method: 'GET' },
   * //     description: '売上データAPIからデータを取得'
   * //   },
   * //   {
   * //     order: 2,
   * //     action: 'DATA_TRANSFORM',
   * //     parameters: { format: 'excel', columns: ['date', 'amount', 'product'] },
   * //     description: 'データをExcel形式に変換'
   * //   },
   * //   {
   * //     order: 3,
   * //     action: 'SEND_EMAIL',
   * //     parameters: { to: 'manager@example.com', subject: '週次売上レポート' },
   * //     description: 'Excelファイルをメールに添付して送信'
   * //   }
   * // ]
   */
  async decomposeTask(description: string): Promise<TaskStep[]> {
    try {
      // プロンプトを構築
      // システム指示では、AIにタスク分解の方法を明確に伝えます
      const systemPrompt = `
あなたは熟練したタスク分解エンジニアです。
ユーザーが自然言語で記述したタスクを、実行可能なステップに分解してください。

利用可能なアクション:
- HTTP_REQUEST: 外部APIを呼び出す
- DATA_TRANSFORM: データを変換・集計する
- SEND_EMAIL: メールを送信する
- SLACK_POST: Slackにメッセージを投稿する
- WAIT: 指定時間待機する

各ステップには以下を含めてください:
1. action: アクションタイプ
2. parameters: アクション固有のパラメータ（URLやメールアドレスなど）
3. description: ステップの説明（非エンジニアが理解できる日本語）
4. preconditions: 前提条件（オプション）
5. expectedOutput: 期待される出力（オプション）

重要: 具体的で実行可能なステップに分解してください。
`;

      const userPrompt = `
以下のタスクを実行可能なステップに分解してください:

${description}
`;

      // LLMを呼び出し
      // ChatOpenAIのinvoke()メソッドを使用して、プロンプトを送信します
      const response = await this.llm.invoke([
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt },
      ]);

      // レスポンスをパース
      // Structured Outputsを使用しているため、
      // レスポンスは必ずTaskDecompositionSchemaに準拠しています
      const parsed = TaskDecompositionSchema.parse(JSON.parse(response.content as string));

      // order番号を付与
      // LLMが返したステップの順序を保持しつつ、
      // 明示的なorder番号を付けます（1から始まる）
      const steps: TaskStep[] = parsed.steps.map((step, index) => ({
        ...step,
        order: index + 1,
      }));

      return steps;
    } catch (error) {
      // エラーハンドリング
      // LLMの呼び出しに失敗した場合、AIErrorをスローします
      if (error instanceof Error) {
        throw new AIError(`タスク分解に失敗しました: ${error.message}`);
      }
      throw new AIError('タスク分解に失敗しました');
    }
  }

  /**
   * タスクステップを順次実行します。
   *
   * この関数は、LangGraphを使用してステップを実行します。
   * 各ステップでエラーが発生した場合、SelfHealingManagerに委譲します。
   *
   * @param steps - 実行するステップの配列
   * @param executionId - 実行レコードのID
   * @returns 実行結果（全ステップの成功/失敗とメタデータ）
   *
   * @throws FatalError - 恒久的エラーが発生した場合
   *
   * @example
   * const result = await engine.executeSteps(steps, 'exec_123');
   *
   * if (result.success) {
   *   console.log(`全ステップ成功（${result.totalSteps}ステップ）`);
   * } else {
   *   console.error(`失敗: ${result.failedStep.errorMessage}`);
   * }
   */
  async executeSteps(
    steps: TaskStep[],
    executionId: string
  ): Promise<{ success: boolean; totalSteps: number }> {
    // TODO: LangGraphのStateGraphを使用してステップを実行
    // 現在はモック実装
    console.log(`Executing ${steps.length} steps for execution ${executionId}`);

    // ここでは簡易的に成功を返しますが、
    // 実際の実装では各ステップを順次実行し、
    // 結果をデータベースに保存します
    return { success: true, totalSteps: steps.length };
  }
}

/**
 * AIエラークラス
 *
 * AIエージェント関連のエラーを表します。
 */
export class AIError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'AIError';
  }
}
