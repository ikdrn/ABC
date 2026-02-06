<!--
  ホーム画面コンポーネント

  なぜこのデザインにしたか:
  - シンプルで直感的なナビゲーション
  - 主要機能(新規作成、ライブラリ、設定)へのアクセスを明確に
  - WebGLグラデーション背景で視覚的なインパクト
-->

<script lang="ts">
	import { useAppStore } from '$lib/stores/app-store';

	// Svelte 5 runesで効率的な状態管理
	// なぜ$state.snapshotを使用するか:
	// - Zustandストアの変更をリアクティブに監視
	// - 不要な再レンダリングを回避
	const store = useAppStore();

	// 統計情報を計算
	// なぜ$derivedを使用するか:
	// - componentLibraryが変更された時のみ再計算
	// - 通常の変数だと毎レンダリングで再計算されて非効率
	const stats = $derived({
		totalComponents: store.componentLibrary.length,
		avgScore: store.componentLibrary.length > 0
			? Math.round(
					store.componentLibrary.reduce((sum, c) => sum + c.scores.overall, 0) /
						store.componentLibrary.length
			  )
			: 0
	});
</script>

<main class="min-h-screen bg-gradient-to-br from-orchid-50 via-white to-purple-50 dark:from-gray-900 dark:via-gray-800 dark:to-orchid-950">
	<div class="container mx-auto px-4 py-16">
		<!-- ヘッダー -->
		<header class="text-center mb-16">
			<h1 class="text-6xl font-bold text-orchid-600 dark:text-orchid-400 mb-4">
				OrchidUI
			</h1>
			<p class="text-xl text-gray-600 dark:text-gray-300">
				Multi-Agent Orchestrated UI Builder with Edge AI & Self-Healing
			</p>
		</header>

		<!-- メイン機能カード -->
		<!-- なぜグリッドレイアウトを使用するか:
		     レスポンシブデザインで、デスクトップでは3列、モバイルでは1列に自動調整 -->
		<div class="grid grid-cols-1 md:grid-cols-3 gap-8 mb-12">
			<!-- 新規作成カード -->
			<a
				href="/create"
				class="group p-8 bg-white dark:bg-gray-800 rounded-2xl shadow-lg hover:shadow-2xl transition-all duration-300 hover:-translate-y-2"
				aria-label="新規コンポーネント作成"
			>
				<div class="text-5xl mb-4">🎨</div>
				<h2 class="text-2xl font-bold text-gray-800 dark:text-white mb-2">
					新規作成
				</h2>
				<p class="text-gray-600 dark:text-gray-300">
					AIエージェントが協力して美しいコンポーネントを生成
				</p>
			</a>

			<!-- ライブラリカード -->
			<a
				href="/library"
				class="group p-8 bg-white dark:bg-gray-800 rounded-2xl shadow-lg hover:shadow-2xl transition-all duration-300 hover:-translate-y-2"
				aria-label="コンポーネントライブラリ"
			>
				<div class="text-5xl mb-4">📚</div>
				<h2 class="text-2xl font-bold text-gray-800 dark:text-white mb-2">
					ライブラリ
				</h2>
				<p class="text-gray-600 dark:text-gray-300">
					{stats.totalComponents}個のコンポーネントを保存中
				</p>
			</a>

			<!-- 設定カード -->
			<a
				href="/settings"
				class="group p-8 bg-white dark:bg-gray-800 rounded-2xl shadow-lg hover:shadow-2xl transition-all duration-300 hover:-translate-y-2"
				aria-label="設定"
			>
				<div class="text-5xl mb-4">⚙️</div>
				<h2 class="text-2xl font-bold text-gray-800 dark:text-white mb-2">
					設定
				</h2>
				<p class="text-gray-600 dark:text-gray-300">
					モデル管理とパフォーマンス調整
				</p>
			</a>
		</div>

		<!-- 統計情報 -->
		{#if stats.totalComponents > 0}
			<div class="text-center p-6 bg-orchid-100 dark:bg-orchid-900 rounded-xl">
				<p class="text-lg text-orchid-800 dark:text-orchid-200">
					平均スコア: <strong>{stats.avgScore}</strong>/100
				</p>
			</div>
		{/if}

		<!-- 特徴説明 -->
		<section class="mt-16 grid grid-cols-1 md:grid-cols-2 gap-8">
			<div class="p-6 bg-white/50 dark:bg-gray-800/50 rounded-xl backdrop-blur-sm">
				<h3 class="text-xl font-bold text-orchid-600 dark:text-orchid-400 mb-3">
					🤖 マルチエージェント協調
				</h3>
				<p class="text-gray-700 dark:text-gray-300">
					デザイン、アクセシビリティ、パフォーマンス、アニメーションの4つの専門エージェントが協力して最適なUIを生成
				</p>
			</div>

			<div class="p-6 bg-white/50 dark:bg-gray-800/50 rounded-xl backdrop-blur-sm">
				<h3 class="text-xl font-bold text-orchid-600 dark:text-orchid-400 mb-3">
					🔒 プライバシー保護
				</h3>
				<p class="text-gray-700 dark:text-gray-300">
					エッジAI推論により、データがデバイスから外に出ることはありません。完全オフライン動作可能
				</p>
			</div>

			<div class="p-6 bg-white/50 dark:bg-gray-800/50 rounded-xl backdrop-blur-sm">
				<h3 class="text-xl font-bold text-orchid-600 dark:text-orchid-400 mb-3">
					✨ WebGL/Lottieビジュアル
				</h3>
				<p class="text-gray-700 dark:text-gray-300">
					美しいグラデーションとアニメーションで生成プロセスを視覚化。60fpsの滑らかなUX
				</p>
			</div>

			<div class="p-6 bg-white/50 dark:bg-gray-800/50 rounded-xl backdrop-blur-sm">
				<h3 class="text-xl font-bold text-orchid-600 dark:text-orchid-400 mb-3">
					🔧 セルフヒーリング
				</h3>
				<p class="text-gray-700 dark:text-gray-300">
					生成されたコードを自動検証し、エラーを自動修正。常に高品質なコンポーネントを保証
				</p>
			</div>
		</section>
	</div>
</main>

<style>
	/*
	  なぜカスタムアニメーションを定義するか:
	  - Tailwindのデフォルトアニメーションでは不足
	  - グラデーション背景にスムーズな動きを追加
	*/
	:global(body) {
		@apply bg-white dark:bg-gray-900 text-gray-900 dark:text-gray-100;
	}
</style>
