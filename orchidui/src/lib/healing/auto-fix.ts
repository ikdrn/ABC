/**
 * Auto-Fix Engine (セルフヒーリング)
 *
 * なぜセルフヒーリングが重要か:
 * - LLMが生成したコードには、型エラーやアクセシビリティ問題が含まれることがある
 * - ユーザーに手動修正を求めるのではなく、自動修正することでUXを向上
 * - AIOps(2026年トレンド)の概念をUI生成に適用
 */

import type { ValidationError } from '$lib/types';

/**
 * Auto-Fix結果
 */
interface AutoFixResult {
	success: boolean;
	fixedCode: string;
	fixedIssues: string[];
	retryCount: number;
}

/**
 * 修正戦略の関数型
 */
type FixStrategy = (code: string, error: ValidationError) => string;

/**
 * Auto-Fix Engine
 */
export class AutoFixEngine {
	private strategies: Map<RegExp, FixStrategy> = new Map();

	constructor() {
		this.registerDefaultStrategies();
	}

	/**
	 * デフォルトの修正戦略を登録
	 *
	 * なぜパターンベースの戦略を使用するか:
	 * - エラーメッセージから修正方法を推論できる
	 * - 一般的なエラーパターンは事前に定義できる
	 * - 新しいパターンを簡単に追加できる
	 */
	private registerDefaultStrategies(): void {
		// TypeScript: 型注釈不足
		this.strategies.set(
			/implicitly has an 'any' type/,
			(code, error) => {
				// export let prop; → export let prop: any;
				return code.replace(
					/export let (\w+);/g,
					'export let $1: any;'
				);
			}
		);

		// Accessibility: aria-label不足
		this.strategies.set(
			/should have aria-label/,
			(code, error) => {
				// <button> → <button aria-label="Button">
				return code.replace(
					/<button(\s[^>]*)?>/g,
					'<button$1 aria-label="Button">'
				);
			}
		);

		// Accessibility: alt属性不足
		this.strategies.set(
			/must have alt text/,
			(code, error) => {
				// <img src="..."> → <img src="..." alt="Image">
				return code.replace(
					/<img([^>]*?)>/g,
					'<img$1 alt="Image">'
				);
			}
		);

		// Performance: runesの使用推奨
		this.strategies.set(
			/Consider using Svelte 5 runes/,
			(code, error) => {
				// let count = 0; → let count = $state(0);
				return code.replace(
					/let (\w+) = ([^;]+);/g,
					'let $1 = $state($2);'
				);
			}
		);
	}

	/**
	 * カスタム修正戦略を登録
	 *
	 * @param pattern - エラーメッセージのパターン
	 * @param strategy - 修正戦略関数
	 *
	 * なぜカスタム戦略を許可するか:
	 * - プロジェクト固有のエラーパターンに対応
	 * - ユーザーがドメイン知識を活用できる
	 */
	public registerStrategy(pattern: RegExp, strategy: FixStrategy): void {
		this.strategies.set(pattern, strategy);
	}

	/**
	 * エラーを自動修正
	 *
	 * @param errors - 検出されたエラーリスト
	 * @param code - 元のコード
	 * @param options - 修正オプション
	 * @returns 修正結果
	 *
	 * なぜ最大試行回数を設定するか:
	 * - 無限ループを防ぐ
	 * - 3回試行してもダメなら、プロンプト自体に問題がある可能性が高い
	 */
	async fix(
		errors: ValidationError[],
		code: string,
		options?: { maxRetries?: number }
	): Promise<AutoFixResult> {
		const maxRetries = options?.maxRetries || 3;
		let fixedCode = code;
		const fixedIssues: string[] = [];
		let retryCount = 0;

		for (let i = 0; i < maxRetries; i++) {
			let anyFixed = false;

			for (const error of errors) {
				// エラーメッセージにマッチする戦略を探す
				for (const [pattern, strategy] of this.strategies.entries()) {
					if (pattern.test(error.message)) {
						fixedCode = strategy(fixedCode, error);
						fixedIssues.push(error.message);
						anyFixed = true;
						retryCount++;
						break;
					}
				}
			}

			if (!anyFixed) {
				// これ以上修正できない
				break;
			}
		}

		return {
			success: fixedIssues.length > 0,
			fixedCode,
			fixedIssues,
			retryCount
		};
	}

	/**
	 * エラー原因を分析
	 *
	 * なぜ分析が必要か:
	 * - 修正失敗時に、ユーザーに有用なフィードバックを提供
	 * - 修正戦略の改善に活用
	 *
	 * @param errors - エラーリスト
	 * @returns 分析結果
	 */
	analyzeErrors(errors: ValidationError[]): {
		category: string;
		severity: 'critical' | 'moderate' | 'minor';
		suggestion: string;
	} {
		const errorCount = errors.filter((e) => e.severity === 'error').length;

		if (errorCount === 0) {
			return {
				category: 'no-errors',
				severity: 'minor',
				suggestion: 'Component is valid'
			};
		}

		// TypeScriptエラーが多い
		const tsErrors = errors.filter((e) => e.type === 'typescript');
		if (tsErrors.length > 5) {
			return {
				category: 'typescript',
				severity: 'critical',
				suggestion: 'Prompt may be too complex. Try simplifying the request.'
			};
		}

		// アクセシビリティエラーが多い
		const a11yErrors = errors.filter((e) => e.type === 'accessibility');
		if (a11yErrors.length > 3) {
			return {
				category: 'accessibility',
				severity: 'moderate',
				suggestion: 'Auto-fixing accessibility issues. This may take a moment.'
			};
		}

		return {
			category: 'general',
			severity: 'moderate',
			suggestion: 'Attempting automatic fixes...'
		};
	}
}
