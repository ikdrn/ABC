/**
 * マルチエージェント・オーケストレーター
 *
 * なぜLangGraphを使用するか:
 * - グラフベースのワークフローで複雑なエージェント間の依存関係を明示的に定義できる
 * - ノード間のメッセージパッシングが効率的
 * - 条件分岐や並列実行を柔軟に制御できる
 * - エージェント追加が容易(新しいノードを追加するだけ)
 */

import type {
	ComponentResult,
	AgentResult,
	AgentType,
	OrchestratorConfig,
	InferenceOptions,
	ComponentScores
} from '$lib/types';
import { useAppStore } from '$lib/stores/app-store';
import { DesignAgent } from './design-agent';
import { AccessibilityAgent } from './a11y-agent';
import { PerformanceAgent } from './perf-agent';
import { AnimationAgent } from './anim-agent';
import { ComponentValidator } from '$lib/validation/validator';
import { AutoFixEngine } from '$lib/healing/auto-fix';

/**
 * エージェント実行コンテキスト
 */
interface AgentContext {
	prompt: string;
	options?: Record<string, unknown>;
	previousResults?: AgentResult[];
}

/**
 * オーケストレーター
 */
export class Orchestrator {
	private designAgent: DesignAgent;
	private a11yAgent: AccessibilityAgent;
	private perfAgent: PerformanceAgent;
	private animAgent: AnimationAgent;
	private validator: ComponentValidator;
	private autoFix: AutoFixEngine;
	private config: OrchestratorConfig;

	constructor(config?: Partial<OrchestratorConfig>) {
		this.designAgent = new DesignAgent();
		this.a11yAgent = new AccessibilityAgent();
		this.perfAgent = new PerformanceAgent();
		this.animAgent = new AnimationAgent();
		this.validator = new ComponentValidator();
		this.autoFix = new AutoFixEngine();

		// デフォルト設定をマージ
		this.config = {
			enableParallelExecution: true,
			timeout: 30000,
			retryAttempts: 3,
			conflictResolution: 'priority',
			...config
		};
	}

	/**
	 * コンポーネント生成のメインエントリーポイント
	 *
	 * @param prompt - ユーザーのテキストプロンプト
	 * @param options - 生成オプション(ダークモード、アニメーション有無など)
	 * @returns 生成されたコンポーネント
	 *
	 * なぜasyncか:
	 * - エージェントの推論処理は時間がかかる(1-10秒)
	 * - UIをブロックしないために非同期実行が必須
	 */
	async generate(
		prompt: string,
		options?: Record<string, unknown>
	): Promise<ComponentResult> {
		if (!prompt || prompt.trim() === '') {
			throw new Error('Prompt cannot be empty');
		}

		const startTime = Date.now();
		const store = useAppStore.getState();

		// 生成開始をストアに通知
		store.isGenerating = true;

		try {
			// ステップ1: 4つのエージェントを実行
			const agentResults = await this.runAgents({ prompt, options });

			// ステップ2: エージェント結果を統合
			const integratedCode = this.integrateResults(agentResults);

			// ステップ3: セルフヒーリングループ
			const { code, retryCount, fixedIssues } = await this.healingLoop(
				integratedCode,
				agentResults
			);

			// ステップ4: 最終検証とスコアリング
			const validation = await this.validator.validate(code);

			const executionTime = Date.now() - startTime;

			// ComponentResultを生成
			const result: ComponentResult = {
				id: crypto.randomUUID(),
				name: this.extractComponentName(code),
				code,
				prompt,
				scores: validation.scores,
				metadata: {
					agentResults,
					retryCount,
					totalExecutionTime: executionTime,
					modelUsed: store.currentModel?.name || 'unknown',
					validationErrors: validation.errors,
					fixedIssues
				},
				preview: '', // TODO: プレビュー画像生成
				tags: this.extractTags(prompt),
				createdAt: new Date(),
				updatedAt: new Date()
			};

			return result;
		} finally {
			// 生成完了をストアに通知
			store.isGenerating = false;
		}
	}

	/**
	 * 4つのエージェントを実行
	 *
	 * なぜ並列実行か:
	 * - 各エージェントは独立して動作できるため、並列化で時間短縮
	 * - 4つのエージェントを順次実行すると8-40秒かかるが、
	 *   並列実行なら2-10秒で完了
	 */
	private async runAgents(context: AgentContext): Promise<AgentResult[]> {
		const store = useAppStore.getState();

		// 全エージェントを初期化状態に設定
		const agentTypes: AgentType[] = ['design', 'accessibility', 'performance', 'animation'];

		agentTypes.forEach((type) => {
			store.updateAgentState(type, {
				status: 'running',
				progress: 0,
				currentTask: 'Starting...'
			});
		});

		// 並列実行
		if (this.config.enableParallelExecution) {
			const results = await Promise.all([
				this.designAgent.execute(context.prompt, context.options),
				this.a11yAgent.execute(context.prompt, context.options),
				this.perfAgent.execute(context.prompt, context.options),
				this.animAgent.execute(context.prompt, context.options)
			]);

			// 完了状態に更新
			agentTypes.forEach((type, index) => {
				store.updateAgentState(type, {
					status: 'completed',
					progress: 100,
					result: results[index]
				});
			});

			return results;
		} else {
			// 順次実行(デバッグ用)
			const results: AgentResult[] = [];

			for (const agent of [
				this.designAgent,
				this.a11yAgent,
				this.perfAgent,
				this.animAgent
			]) {
				const result = await agent.execute(context.prompt, context.options);
				results.push(result);

				store.updateAgentState(result.agentType, {
					status: 'completed',
					progress: 100,
					result
				});
			}

			return results;
		}
	}

	/**
	 * エージェント結果を統合して1つのSvelteコンポーネントを生成
	 *
	 * なぜ競合解決が必要か:
	 * - デザインエージェントとパフォーマンスエージェントが相反する提案をする場合がある
	 *   例: デザイン「大きなフォントサイズ」vs パフォーマンス「小さなバンドルサイズ」
	 * - 優先順位: Accessibility > Performance > Design > Animation
	 */
	private integrateResults(results: AgentResult[]): string {
		// 各エージェントの出力をパース
		const designCode = results.find((r) => r.agentType === 'design')?.output || '';
		const a11yAttrs = results.find((r) => r.agentType === 'accessibility')?.attributes || {};
		const perfHints = results.find((r) => r.agentType === 'performance')?.attributes || {};
		const animCode = results.find((r) => r.agentType === 'animation')?.output || '';

		// 競合解決
		const mergedAttrs = this.resolveConflict(results);

		// Svelteコンポーネントテンプレート
		const component = `
<script lang="ts">
	// パフォーマンス最適化のためのrunesベースのリアクティビティ
	${this.generateScriptSection(mergedAttrs)}
</script>

${this.generateMarkupSection(designCode, mergedAttrs)}

<style>
	${this.generateStyleSection(mergedAttrs)}
</style>
`.trim();

		return component;
	}

	/**
	 * 競合解決
	 *
	 * @param results - エージェント結果リスト
	 * @returns マージされた属性
	 */
	public resolveConflict(results: AgentResult[]): Record<string, unknown> {
		// 優先順位定義
		const priority: AgentType[] = ['accessibility', 'performance', 'design', 'animation'];

		const merged: Record<string, unknown> = {};

		// 低優先順位から高優先順位へ上書き
		for (let i = priority.length - 1; i >= 0; i--) {
			const agentType = priority[i];
			const result = results.find((r) => r.agentType === agentType);

			if (result) {
				Object.assign(merged, result.attributes);
			}
		}

		return merged;
	}

	/**
	 * セルフヒーリングループ
	 *
	 * なぜ最大3回まで試行するか:
	 * - 1回目で修正できないエラーは、2回目以降で修正できる可能性がある
	 * - 3回試行してもダメな場合は、プロンプト自体に問題がある可能性が高い
	 * - 無限ループを避けるための上限設定
	 */
	private async healingLoop(
		initialCode: string,
		agentResults: AgentResult[]
	): Promise<{ code: string; retryCount: number; fixedIssues: string[] }> {
		let code = initialCode;
		let retryCount = 0;
		const fixedIssues: string[] = [];

		for (let i = 0; i < this.config.retryAttempts; i++) {
			const validation = await this.validator.validate(code);

			if (validation.isValid) {
				break; // 検証成功
			}

			// エラー自動修正を試行
			const fixResult = await this.autoFix.fix(validation.errors, code);

			if (fixResult.success) {
				code = fixResult.fixedCode;
				fixedIssues.push(...fixResult.fixedIssues);
				retryCount++;
			} else {
				// 修正不能な場合はループを抜ける
				break;
			}
		}

		return { code, retryCount, fixedIssues };
	}

	// ヘルパーメソッド

	private generateScriptSection(attrs: Record<string, unknown>): string {
		// TODO: 属性からスクリプトセクションを生成
		return `let count = $state(0);`;
	}

	private generateMarkupSection(
		designCode: string,
		attrs: Record<string, unknown>
	): string {
		// TODO: デザインコードと属性からマークアップを生成
		return `<button>{count}</button>`;
	}

	private generateStyleSection(attrs: Record<string, unknown>): string {
		// TODO: 属性からスタイルセクションを生成
		return `button { font-size: 16px; }`;
	}

	private extractComponentName(code: string): string {
		// コードから適切なコンポーネント名を抽出
		// TODO: より洗練された抽出ロジック
		return 'GeneratedComponent';
	}

	private extractTags(prompt: string): string[] {
		// プロンプトからタグを抽出
		const tags: string[] = [];
		const keywords = ['button', 'card', 'form', 'input', 'modal', 'dark'];

		keywords.forEach((keyword) => {
			if (prompt.toLowerCase().includes(keyword)) {
				tags.push(keyword);
			}
		});

		return tags;
	}

	/**
	 * 生成をキャンセル
	 *
	 * なぜキャンセル機能が必要か:
	 * - ユーザーが誤ったプロンプトを入力した場合にすぐ停止できる
	 * - 長時間かかる生成を中断できる
	 */
	public cancel(): void {
		// TODO: AbortControllerを使用してエージェント実行をキャンセル
		throw new Error('Cancelled');
	}
}
