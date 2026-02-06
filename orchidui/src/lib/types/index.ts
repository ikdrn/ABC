/**
 * OrchidUI型定義ファイル
 *
 * なぜ型定義を集約するか:
 * - エージェント間で共通の型を使用することで、型の不整合を防ぐ
 * - 型変更時に一箇所修正すれば全体に反映される
 * - IDEの補完機能が効果的に働く
 */

/**
 * エージェントの種類
 */
export type AgentType = 'design' | 'accessibility' | 'performance' | 'animation';

/**
 * エージェントの処理状態
 */
export type AgentStatus = 'idle' | 'running' | 'completed' | 'error';

/**
 * エージェントの実行結果
 */
export interface AgentResult {
	agentType: AgentType;
	status: AgentStatus;
	output: string; // 生成されたコード断片
	reasoning: string; // なぜこの判断をしたかの説明
	attributes: Record<string, unknown>; // エージェント固有の属性
	executionTime: number; // 実行時間(ms)
	error?: string;
}

/**
 * エージェントの状態(UI表示用)
 */
export interface AgentState {
	type: AgentType;
	status: AgentStatus;
	progress: number; // 0-100
	currentTask: string;
	result?: AgentResult;
}

/**
 * コンポーネント生成結果
 */
export interface ComponentResult {
	id: string;
	name: string;
	code: string; // 最終的なSvelteコンポーネントコード
	prompt: string;
	scores: ComponentScores;
	metadata: ComponentMetadata;
	preview: string; // Base64エンコードされたプレビュー画像
	tags: string[];
	createdAt: Date;
	updatedAt: Date;
}

/**
 * コンポーネントのスコアリング
 */
export interface ComponentScores {
	design: number; // 0-100
	accessibility: number; // 0-100
	performance: number; // 0-100
	animation: number; // 0-100
	overall: number; // 0-100 (加重平均)
}

/**
 * コンポーネントのメタデータ
 */
export interface ComponentMetadata {
	agentResults: AgentResult[];
	retryCount: number; // セルフヒーリングの試行回数
	totalExecutionTime: number; // 総実行時間(ms)
	modelUsed: string; // 使用したLLMモデル
	validationErrors: ValidationError[];
	fixedIssues: string[]; // 自動修正された問題のリスト
}

/**
 * 検証エラー
 */
export interface ValidationError {
	type: 'typescript' | 'accessibility' | 'performance';
	severity: 'error' | 'warning';
	message: string;
	line?: number;
	column?: number;
	rule?: string; // 違反したルール
}

/**
 * 検証結果
 */
export interface ValidationResult {
	isValid: boolean;
	scores: ComponentScores;
	errors: ValidationError[];
	warnings: ValidationError[];
}

/**
 * LLM推論オプション
 */
export interface InferenceOptions {
	temperature?: number; // 0.0-2.0, デフォルト1.0
	maxTokens?: number; // 最大生成トークン数
	topP?: number; // 0.0-1.0, デフォルト1.0
	stopTokens?: string[]; // 停止トークン
	timeout?: number; // タイムアウト(ms)
}

/**
 * エッジLLMモデル情報
 */
export interface ModelInfo {
	id: string;
	name: string;
	size: number; // バイト単位
	description: string;
	supportedTasks: string[];
	minRAM: number; // 最小RAM要件(GB)
	downloadUrl: string;
}

/**
 * オーケストレーター設定
 */
export interface OrchestratorConfig {
	enableParallelExecution: boolean; // エージェントの並列実行を有効化
	timeout: number; // 全体のタイムアウト(ms)
	retryAttempts: number; // セルフヒーリングの最大試行回数
	conflictResolution: 'priority' | 'merge' | 'ask-user'; // 競合解決戦略
}

/**
 * Zustandストアの状態
 */
export interface AppState {
	// UI状態
	currentPage: string;
	theme: 'light' | 'dark';
	isGenerating: boolean;

	// モデル状態
	currentModel: ModelInfo | null;
	modelLoaded: boolean;
	modelLoadingProgress: number; // 0-100

	// エージェント状態
	agents: Record<AgentType, AgentState>;

	// コンポーネント状態
	currentComponent: ComponentResult | null;
	componentLibrary: ComponentResult[];

	// 設定
	config: OrchestratorConfig;

	// アクション
	setTheme: (theme: 'light' | 'dark') => void;
	setCurrentModel: (model: ModelInfo) => void;
	updateAgentState: (type: AgentType, state: Partial<AgentState>) => void;
	setCurrentComponent: (component: ComponentResult) => void;
	addToLibrary: (component: ComponentResult) => void;
}

/**
 * IndexedDBスキーマ
 */
export interface DBSchema {
	models: {
		key: string; // モデルID
		value: {
			id: string;
			info: ModelInfo;
			blob: Blob; // WASMバイナリ
			downloadedAt: Date;
		};
	};
	components: {
		key: string; // コンポーネントID
		value: ComponentResult;
		indexes: {
			'by-created': Date;
			'by-score': number;
		};
	};
	cache: {
		key: string; // プロンプトのハッシュ
		value: {
			prompt: string;
			result: string;
			createdAt: Date;
		};
	};
}

/**
 * WebGLユニフォーム変数
 */
export interface ShaderUniforms {
	time: number;
	resolution: [number, number];
	mouse: [number, number];
	[key: string]: number | number[];
}

/**
 * Lottieアニメーション設定
 */
export interface LottieConfig {
	src: string; // JSONファイルパス
	autoplay: boolean;
	loop: boolean;
	speed: number; // 再生速度倍率
}
