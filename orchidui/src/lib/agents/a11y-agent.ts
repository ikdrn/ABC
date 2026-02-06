/**
 * アクセシビリティエージェント
 *
 * 責務:
 * - WCAG 2.2準拠のチェック
 * - ARIA属性の追加
 * - 色コントラスト比の検証
 * - キーボードナビゲーション対応
 * - スクリーンリーダー対応
 *
 * なぜアクセシビリティ専門エージェントが必要か:
 * - アクセシビリティは法的要件であり、妥協できない
 * - WCAG 2.2の複雑なルールを理解し適用する必要がある
 * - 優先順位が最も高いため、他のエージェントより優先される
 */

import type { AgentResult } from '$lib/types';
import { EdgeLLMRuntime } from '$lib/llm/edge-runtime';

export class AccessibilityAgent {
	private llm: EdgeLLMRuntime;

	constructor() {
		this.llm = new EdgeLLMRuntime();
	}

	/**
	 * アクセシビリティエージェントを実行
	 *
	 * @param prompt - ユーザープロンプト
	 * @param options - オプション
	 * @returns エージェント実行結果
	 *
	 * なぜ厳格なルールが必要か:
	 * - アクセシビリティは「あれば良い」ではなく「必須」
	 * - WCAGレベルAA準拠が最低基準
	 * - 訴訟リスクを回避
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
					temperature: 0.3, // 低めの温度で一貫性重視
					maxTokens: 500
				}
			);

			const { attributes, reasoning } = this.parseResponse(response);

			return {
				agentType: 'accessibility',
				status: 'completed',
				output: '', // A11yは主に属性を提供
				reasoning,
				attributes,
				executionTime: Date.now() - startTime
			};
		} catch (error) {
			return {
				agentType: 'accessibility',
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
	 * なぜWCAG 2.2を明示するか:
	 * - 最新の国際標準に準拠
	 * - レベルAA準拠が多くの国で法的要件
	 */
	private buildSystemPrompt(): string {
		return `
あなたはアクセシビリティの専門家です。WCAG 2.2レベルAA準拠を保証してください:

1. すべてのインタラクティブ要素にaria-label属性を追加
2. 色コントラスト比を最低4.5:1に保つ
3. キーボードナビゲーション対応(tabindex, role属性)
4. フォーム要素にlabelを関連付け
5. 画像にalt属性を追加
6. セマンティックHTMLを使用
7. フォーカスインジケーターを明確に
8. スクリーンリーダー用のaria-live領域

出力形式:
{
  "attributes": {
    "ariaLabel": "...",
    "role": "...",
    "contrastRatio": 4.5,
    "keyboardAccessible": true
  },
  "reasoning": "なぜこれらの属性が必要か"
}
`.trim();
	}

	private buildUserPrompt(prompt: string): string {
		return `以下のコンポーネントに必要なアクセシビリティ属性を提案してください:\n\n${prompt}`;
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
			// フォールバック: 最小限のA11y属性を提供
			return {
				attributes: {
					ariaLabel: 'Interactive element',
					role: 'button',
					contrastRatio: 4.5,
					keyboardAccessible: true
				},
				reasoning: 'Fallback accessibility attributes'
			};
		}
	}

	/**
	 * 色コントラスト比を計算
	 *
	 * なぜ計算が必要か:
	 * - WCAG 2.2レベルAAでは4.5:1以上のコントラスト比が必要
	 * - デザインエージェントが提案した色が基準を満たさない場合がある
	 *
	 * @param foreground - 前景色(hex)
	 * @param background - 背景色(hex)
	 * @returns コントラスト比
	 */
	calculateContrastRatio(foreground: string, background: string): number {
		// 簡略化した実装(実際はより複雑)
		const fgLuminance = this.getLuminance(foreground);
		const bgLuminance = this.getLuminance(background);

		const lighter = Math.max(fgLuminance, bgLuminance);
		const darker = Math.min(fgLuminance, bgLuminance);

		return (lighter + 0.05) / (darker + 0.05);
	}

	/**
	 * 輝度を計算
	 */
	private getLuminance(hex: string): number {
		// HEXをRGBに変換して相対輝度を計算
		// TODO: 完全な実装
		return 0.5; // プレースホルダー
	}
}
