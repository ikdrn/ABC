/**
 * TailwindCSS設定ファイル
 *
 * なぜTailwindCSSか:
 * - ユーティリティファーストで高速な開発が可能
 * - 未使用CSSの自動削除でバンドルサイズ最小化
 * - ダークモード対応が簡単
 * - アクセシビリティを考慮した色設定が容易
 */
/** @type {import('tailwindcss').Config} */
export default {
	content: ['./src/**/*.{html,js,svelte,ts}'],

	theme: {
		extend: {
			colors: {
				// OrchidUIのブランドカラー(蘭の紫)
				orchid: {
					50: '#faf5ff',
					100: '#f3e8ff',
					200: '#e9d5ff',
					300: '#d8b4fe',
					400: '#c084fc',
					500: '#a855f7', // メイン
					600: '#9333ea',
					700: '#7e22ce',
					800: '#6b21a8',
					900: '#581c87',
					950: '#3b0764'
				}
			},

			animation: {
				'gradient': 'gradient 8s ease infinite',
				'pulse-slow': 'pulse 3s cubic-bezier(0.4, 0, 0.6, 1) infinite',
				'spin-slow': 'spin 3s linear infinite'
			},

			keyframes: {
				gradient: {
					'0%, 100%': {
						'background-size': '200% 200%',
						'background-position': 'left center'
					},
					'50%': {
						'background-size': '200% 200%',
						'background-position': 'right center'
					}
				}
			}
		}
	},

	plugins: [],

	// ダークモード設定
	darkMode: 'class' // class戦略で明示的に制御
};
