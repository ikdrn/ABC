import { sveltekit } from '@sveltejs/kit/vite';
import { defineConfig } from 'vite';

/**
 * Vite設定ファイル
 *
 * なぜこの設定か:
 * - optimizeDeps.exclude: WebGPU関連のWASMバイナリは最適化対象から除外
 *   ブラウザで直接ロードする必要があるため
 * - build.target: ES2022をターゲットにして最新機能を活用
 *   WebGPU等のモダンAPIを使用するため、古いブラウザサポートは不要
 * - server.fs.allow: IndexedDBからのモデルファイル読み込みを許可
 */
export default defineConfig({
	plugins: [sveltekit()],

	optimizeDeps: {
		exclude: [
			'@thorvg/thorvg-web', // WASMバイナリを含むため除外
		]
	},

	build: {
		target: 'es2022', // WebGPU対応ブラウザをターゲット
		minify: 'terser',
		rollupOptions: {
			output: {
				// コード分割で初回ロードを高速化
				manualChunks: {
					'agents': [
						'src/lib/agents/orchestrator',
						'src/lib/agents/design-agent',
						'src/lib/agents/a11y-agent',
						'src/lib/agents/perf-agent',
						'src/lib/agents/anim-agent'
					],
					'llm': ['src/lib/llm/model-loader', 'src/lib/llm/edge-runtime'],
					'validation': ['src/lib/validation/validator']
				}
			}
		}
	},

	server: {
		fs: {
			// モデルファイルアクセスを許可
			allow: ['..']
		}
	},

	test: {
		include: ['src/**/*.{test,spec}.{js,ts}'],
		environment: 'jsdom'
	}
});
