/**
 * アプリケーション状態管理ストア
 *
 * なぜZustandを使用するか:
 * - Svelte 5のrunesと組み合わせやすいシンプルなAPI
 * - バンドルサイズが小さい(1KB程度)
 * - TypeScript完全対応
 * - Redux DevToolsとの統合が可能
 */

import { create } from 'zustand';
import type {
	AppState,
	AgentType,
	AgentState,
	ComponentResult,
	ModelInfo,
	OrchestratorConfig
} from '$lib/types';

/**
 * デフォルトのオーケストレーター設定
 */
const defaultConfig: OrchestratorConfig = {
	enableParallelExecution: true, // 並列実行で高速化
	timeout: 30000, // 30秒
	retryAttempts: 3, // 最大3回まで自動修正を試行
	conflictResolution: 'priority' // 優先順位ベースで競合解決
};

/**
 * 初期エージェント状態
 */
const createInitialAgentState = (type: AgentType): AgentState => ({
	type,
	status: 'idle',
	progress: 0,
	currentTask: ''
});

/**
 * アプリケーションストア
 *
 * なぜストアを使用するか:
 * - エージェント間で状態を共有する必要がある
 * - UIコンポーネントが状態変更を効率的に監視できる
 * - セルフヒーリングプロセスで状態を更新しながら処理を進める
 */
export const useAppStore = create<AppState>((set, get) => ({
	// 初期状態
	currentPage: '/',
	theme: 'light',
	isGenerating: false,

	currentModel: null,
	modelLoaded: false,
	modelLoadingProgress: 0,

	agents: {
		design: createInitialAgentState('design'),
		accessibility: createInitialAgentState('accessibility'),
		performance: createInitialAgentState('performance'),
		animation: createInitialAgentState('animation')
	},

	currentComponent: null,
	componentLibrary: [],

	config: defaultConfig,

	// アクション
	setTheme: (theme) => {
		set({ theme });
		// ドキュメントのクラスを更新してダークモード適用
		if (typeof document !== 'undefined') {
			document.documentElement.classList.toggle('dark', theme === 'dark');
		}
	},

	setCurrentModel: (model) => {
		set({ currentModel: model });
	},

	/**
	 * エージェント状態を更新
	 *
	 * なぜPartialを使用するか:
	 * - 一部のプロパティだけ更新できるようにするため
	 * - 既存の状態を保持しながら新しい値をマージ
	 */
	updateAgentState: (type, state) => {
		set((prev) => ({
			agents: {
				...prev.agents,
				[type]: {
					...prev.agents[type],
					...state
				}
			}
		}));
	},

	setCurrentComponent: (component) => {
		set({ currentComponent: component });
	},

	addToLibrary: (component) => {
		set((prev) => ({
			componentLibrary: [component, ...prev.componentLibrary]
		}));
	}
}));

/**
 * テーマ切り替えヘルパー
 *
 * なぜヘルパー関数を提供するか:
 * - コンポーネントから簡単にテーマを切り替えられるようにするため
 * - システムのダークモード設定も考慮する
 */
export function toggleTheme() {
	const currentTheme = useAppStore.getState().theme;
	useAppStore.getState().setTheme(currentTheme === 'light' ? 'dark' : 'light');
}

/**
 * システムのダークモード設定を検出
 */
export function detectSystemTheme(): 'light' | 'dark' {
	if (typeof window === 'undefined') return 'light';

	const isDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
	return isDark ? 'dark' : 'light';
}

/**
 * システムテーマ変更の監視
 *
 * なぜ監視が必要か:
 * - ユーザーがOS設定でダークモードを切り替えた場合に自動追従
 * - より良いユーザー体験を提供
 */
export function watchSystemTheme(callback: (theme: 'light' | 'dark') => void) {
	if (typeof window === 'undefined') return;

	const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');

	const handler = (e: MediaQueryListEvent) => {
		callback(e.matches ? 'dark' : 'light');
	};

	mediaQuery.addEventListener('change', handler);

	return () => {
		mediaQuery.removeEventListener('change', handler);
	};
}
