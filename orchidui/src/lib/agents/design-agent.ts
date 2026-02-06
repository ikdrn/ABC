/**
 * デザインエージェント
 *
 * 責務:
 * - レイアウトと配色の決定
 * - TailwindCSSクラスの選択
 * - レスポンシブデザインの考慮
 * - ダークモード対応
 *
 * なぜ専門エージェントが必要か:
 * - デザインは複雑な意思決定が必要(配色、間隔、タイポグラフィなど)
 * - デザインシステムのベストプラクティスを適用
 * - 他のエージェント(A11y, Perf)と協調して最適化
 */

import type { AgentResult, InferenceOptions } from '$lib/types';
import { EdgeLLMRuntime } from '$lib/llm/edge-runtime';

export class DesignAgent {
	private llm: EdgeLLMRuntime;

	constructor() {
		this.llm = new EdgeLLMRuntime();
	}

	/**
	 * デザインエージェントを実行
	 *
	 * @param prompt - ユーザープロンプト
	 * @param options - オプション(ダークモード等)
	 * @returns エージェント実行結果
	 *
	 * なぜシステムプロンプトを使用するか:
	 * - エージェントの役割を明確に定義
	 * - 一貫した出力形式を保証
	 * - ベストプラクティスを注入
	 */
	async execute(
		prompt: string,
		options?: Record<string, unknown>
	): Promise<AgentResult> {
		const startTime = Date.now();

		try {
			// デザインエージェント専用のシステムプロンプト
			const systemPrompt = this.buildSystemPrompt(options);
			const userPrompt = this.buildUserPrompt(prompt, options);

			// エッジLLMで推論実行
			const response = await this.llm.inference(
				`${systemPrompt}\n\n${userPrompt}`,
				{
					temperature: 0.7, // 創造性と一貫性のバランス
					maxTokens: 500
				}
			);

			// レスポンスをパース
			const { code, reasoning, attributes } = this.parseResponse(response);

			return {
				agentType: 'design',
				status: 'completed',
				output: code,
				reasoning,
				attributes,
				executionTime: Date.now() - startTime
			};
		} catch (error) {
			return {
				agentType: 'design',
				status: 'error',
				output: '',
				reasoning: '',
				attributes: {},
				executionTime: Date.now() - startTime,
				error: error instanceof Error ? error.message : 'Unknown error'
			};
		}
	}

	/**
	 * システムプロンプトを構築
	 *
	 * なぜ詳細なシステムプロンプトが必要か:
	 * - LLMの出力を制約することで、予測可能な結果を得る
	 * - TailwindCSSクラスのみを使用するよう指示
	 * - レスポンシブデザインを考慮するよう指示
	 */
	private buildSystemPrompt(options?: Record<string, unknown>): string {
		const darkMode = options?.darkMode ? 'ダークモード対応が必須です。' : '';

		return `
あなたはUIデザインの専門家です。以下のルールに従ってSvelteコンポーネントのデザインを提案してください:

1. TailwindCSSクラスのみを使用
2. レスポンシブデザインを考慮(sm:, md:, lg:プレフィックス)
3. 適切な間隔(padding, margin)を設定
4. 読みやすいタイポグラフィ(最小16px)
5. ${darkMode}
6. 視覚的階層を明確に

出力形式:
{
  "code": "<div class=\\"...\">...</div>",
  "reasoning": "なぜこのデザインを選んだか",
  "attributes": {
    "colors": ["primary", "secondary"],
    "spacing": "comfortable",
    "fontSize": "16px"
  }
}
`.trim();
	}

	/**
	 * ユーザープロンプトを構築
	 */
	private buildUserPrompt(
		prompt: string,
		options?: Record<string, unknown>
	): string {
		return `以下の要求に基づいてSvelteコンポーネントをデザインしてください:\n\n${prompt}`;
	}

	/**
	 * LLMレスポンスをパース
	 *
	 * なぜJSONパースが必要か:
	 * - 構造化された出力を強制することで、後続処理が容易になる
	 * - コード、理由、属性を明確に分離
	 */
	private parseResponse(response: string): {
		code: string;
		reasoning: string;
		attributes: Record<string, unknown>;
	} {
		try {
			// JSONブロックを抽出
			const jsonMatch = response.match(/\{[\s\S]*\}/);
			if (!jsonMatch) {
				throw new Error('Invalid response format');
			}

			const parsed = JSON.parse(jsonMatch[0]);

			return {
				code: parsed.code || '',
				reasoning: parsed.reasoning || '',
				attributes: parsed.attributes || {}
			};
		} catch (error) {
			// パース失敗時はフォールバック
			return {
				code: '<div class="p-4 bg-white dark:bg-gray-800">Generated content</div>',
				reasoning: 'Fallback design due to parsing error',
				attributes: {
					fontSize: '16px',
					spacing: 'comfortable'
				}
			};
		}
	}
}
