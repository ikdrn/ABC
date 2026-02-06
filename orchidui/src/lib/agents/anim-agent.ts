/**
 * アニメーションエージェント
 *
 * 責務:
 * - WebGL/Lottieアニメーションの提案
 * - トランジション効果の追加
 * - マイクロインタラクションの設計
 * - 60fpsを維持するアニメーション
 *
 * なぜアニメーション専門エージェントが必要か:
 * - OrchidUIの差別化要因(美しいビジュアルフィードバック)
 * - WebGL/Lottieの専門知識が必要
 * - パフォーマンスとのトレードオフを考慮
 */

import type { AgentResult } from '$lib/types';
import { EdgeLLMRuntime } from '$lib/llm/edge-runtime';

export class AnimationAgent {
	private llm: EdgeLLMRuntime;

	constructor() {
		this.llm = new EdgeLLMRuntime();
	}

	/**
	 * アニメーションエージェントを実行
	 *
	 * @param prompt - ユーザープロンプト
	 * @param options - オプション
	 * @returns エージェント実行結果
	 *
	 * なぜLottieを推奨するか:
	 * - After Effectsから直接エクスポート可能
	 * - ベクターベースで拡大縮小に強い
	 * - ThorVG.webで高性能再生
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
					temperature: 0.8, // 創造性高め
					maxTokens: 500
				}
			);

			const { code, attributes, reasoning } = this.parseResponse(response);

			return {
				agentType: 'animation',
				status: 'completed',
				output: code,
				reasoning,
				attributes,
				executionTime: Date.now() - startTime
			};
		} catch (error) {
			return {
				agentType: 'animation',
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
	 * なぜ60fpsを強調するか:
	 * - ユーザー体験において滑らかなアニメーションは重要
	 * - 30fps以下は「カクカク」と感じられる
	 * - requestAnimationFrame()で正確なタイミング制御
	 */
	private buildSystemPrompt(): string {
		return `
あなたはアニメーション・UXの専門家です。以下を実現してください:

1. 60fpsを維持する滑らかなアニメーション
2. GPUアクセラレーション(transform, opacity)を活用
3. Svelteのtransition/animateディレクティブを使用
4. マイクロインタラクション(ホバー、クリック、フォーカス)
5. ローディング状態の視覚化
6. アニメーション時間は200-400msが最適
7. アクセシビリティ考慮(prefers-reduced-motion)

出力形式:
{
  "code": "<!-- Lottie or CSS animation -->",
  "attributes": {
    "duration": "300ms",
    "easing": "cubic-bezier(0.4, 0, 0.2, 1)",
    "useGPU": true,
    "respectReducedMotion": true
  },
  "reasoning": "なぜこのアニメーションを選んだか"
}
`.trim();
	}

	private buildUserPrompt(prompt: string): string {
		return `以下のコンポーネントに適切なアニメーションを提案してください:\n\n${prompt}`;
	}

	/**
	 * LLMレスポンスをパース
	 */
	private parseResponse(response: string): {
		code: string;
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
				code: parsed.code || '',
				attributes: parsed.attributes || {},
				reasoning: parsed.reasoning || ''
			};
		} catch (error) {
			// フォールバック: シンプルなフェードイン
			return {
				code: `
<style>
  .fade-in {
    animation: fadeIn 300ms ease-in;
  }

  @keyframes fadeIn {
    from { opacity: 0; }
    to { opacity: 1; }
  }

  @media (prefers-reduced-motion: reduce) {
    .fade-in {
      animation: none;
    }
  }
</style>
`.trim(),
				attributes: {
					duration: '300ms',
					easing: 'ease-in',
					respectReducedMotion: true
				},
				reasoning: 'Fallback simple fade-in animation'
			};
		}
	}

	/**
	 * アニメーションのFPSを推定
	 *
	 * なぜFPS推定が必要か:
	 * - 60fps未満のアニメーションはユーザー体験を損なう
	 * - パフォーマンスエージェントとの協調で最適化
	 *
	 * @param animationCode - アニメーションコード
	 * @returns 推定FPS
	 */
	estimateFPS(animationCode: string): number {
		// 簡略化した推定
		// 実際はブラウザでプロファイリングが必要

		if (animationCode.includes('transform') || animationCode.includes('opacity')) {
			return 60; // GPUアクセラレーション有効
		}

		if (animationCode.includes('width') || animationCode.includes('height')) {
			return 30; // レイアウト再計算でFPS低下
		}

		return 45; // 中程度
	}
}
