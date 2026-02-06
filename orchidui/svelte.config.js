import adapter from '@sveltejs/adapter-static';
import { vitePreprocess } from '@sveltejs/vite-plugin-svelte';

/**
 * Svelte設定ファイル
 *
 * なぜadapter-staticか:
 * - エッジAIを使用するため、完全にクライアントサイドで動作
 * - サーバーレスでホスティング可能(GitHub Pages, Netlify等)
 * - プライバシー保護のため、サーバーにデータを送信しない
 */
/** @type {import('@sveltejs/kit').Config} */
const config = {
	preprocess: vitePreprocess(),

	kit: {
		adapter: adapter({
			pages: 'build',
			assets: 'build',
			fallback: 'index.html', // SPAモード
			precompress: true,
			strict: true
		}),

		// プリレンダリングは無効化(動的生成のため)
		prerender: {
			handleMissingId: 'warn'
		}
	},

	// Svelte 5の新機能を有効化
	compilerOptions: {
		runes: true // $state, $derived, $effect等のrunes API
	}
};

export default config;
