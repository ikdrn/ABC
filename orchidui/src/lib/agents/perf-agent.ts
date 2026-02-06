/**
 * パフォーマンスエージェント
 *
 * 責務:
 * - バンドルサイズの最適化
 * - レンダリングパフォーマンスの向上
 * - 不要な再レンダリングの回避
 * - Svelte 5 runes($state, $derived)の活用
 * - コード分割の提案
 *
 * なぜパフォーマンス専門エージェントが必要か:
 * - エッジAIと組み合わせるため、フロントエンドの軽量化が重要
 * - Lighthouseスコア90+を目標
 * - 初回ロード3秒以内を実現
 */

import type { AgentResult } from '$lib/types';
import { EdgeLLMRuntime } from '$lib/llm/edge-runtime';

export class PerformanceAgent {
	private llm: EdgeLLMRuntime;

	constructor() {
		this.llm = new EdgeLLMRuntime();
	}

	/**
	 * パフォーマンスエージェントを実行
	 *
	 * @param prompt - ユーザープロンプト
	 * @param options - オプション
	 * @returns エージェント実行結果
	 *
	 * なぜSvelte 5 runesを推奨するか:
	 * - 細粒度リアクティビティで不要な再レンダリングを削減
	 * - コンパイル時最適化で実行時オーバーヘッド削減
	 * - $stateは$: よりも効率的
	 */
	async execute(
		prompt: string,
		options?: Record<string, unknown>
	): Promise<AgentResult> {
		const startTime = Date.now();

		try {
			const systemPrompt = this.buildSystemPrompt();
			const userPrompt = this.buildUserPrompt(prompt);

			const response = await this.llm.inference(
				`${systemPrompt}\n\n${userPrompt}`,
				{
					temperature: 0.2, // 一貫性重視(パフォーマンス最適化に創造性は不要)
					maxTokens: 500
				}
			);

			const { attributes, reasoning } = this.parseResponse(response);

			return {
				agentType: 'performance',
				status: 'completed',
				output: '',
				reasoning,
				attributes,
				executionTime: Date.now() - startTime
			};
		} catch (error) {
			return {
				agentType: 'performance',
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
	 * なぜSvelte 5 runesを強調するか:
	 * - 2026年のSvelteベストプラクティス
	 * - 従来の$: reactive statementsより効率的
	 */
	private buildSystemPrompt(): string {
		return `
あなたはパフォーマンス最適化の専門家です。以下を実現してください:

1. Svelte 5 runesを活用($state, $derived, $effect)
2. 不要な再レンダリングを回避
3. 重い計算は$derivedでメモ化
4. イベントハンドラーはインライン定義を避ける
5. 大きな配列は仮想化を検討
6. 画像は遅延ロード
7. CSSは必要最小限
8. JavaScriptバンドルサイズを意識

出力形式:
{
  "attributes": {
    "useRunes": true,
    "memoization": ["expensiveCalc"],
    "bundleSizeEstimate": "2KB",
    "renderOptimizations": ["virtual-scroll", "lazy-load"]
  },
  "reasoning": "なぜこれらの最適化が必要か"
}
`.trim();
	}

	private buildUserPrompt(prompt: string): string {
		return `以下のコンポーネントのパフォーマンス最適化を提案してください:\n\n${prompt}`;
	}

	/**
	 * LLMレスポンスをパース
	 */
	private parseResponse(response: string): {
		attributes: Record<string, unknown>;
		reasoning: string;
	} {
		try {
			const jsonMatch = response.match(/\{[\s\S]*\}/);
			if (!jsonMatch) {
				throw new Error('Invalid response format');
			}

			const parsed = JSON.parse(jsonMatch[0]);

			return {
				attributes: parsed.attributes || {},
				reasoning: parsed.reasoning || ''
			};
		} catch (error) {
			// フォールバック
			return {
				attributes: {
					useRunes: true,
					bundleSizeEstimate: '5KB'
				},
				reasoning: 'Fallback performance attributes'
			};
		}
	}

	/**
	 * バンドルサイズを推定
	 *
	 * なぜ推定が必要か:
	 * - 生成前にバンドルサイズの目安を把握
	 * - 500KB制限を超えないようにする
	 *
	 * @param code - コンポーネントコード
	 * @returns 推定バンドルサイズ(バイト)
	 */
	estimateBundleSize(code: string): number {
		// 簡略化した推定(実際はミニファイ後のサイズを計算)
		const baseSize = code.length;
		const compressionRatio = 0.3; // gzip圧縮率

		return Math.floor(baseSize * compressionRatio);
	}
}
