/**
 * Next.js 15 設定ファイル
 *
 * このファイルは、Next.jsの動作をカスタマイズします。
 * Edge Runtimeやサーバーアクションの設定を含みます。
 */

/** @type {import('next').NextConfig} */
const nextConfig = {
  // React 19のServer Componentsを有効化
  experimental: {
    // Server Actionsをデフォルトで有効化
    serverActions: {
      // Server Actionsのボディサイズ制限（デフォルト1MB）
      bodySizeLimit: '2mb',
    },
  },

  // Edge Runtimeを使用する場合の設定
  // Vercel Edgeにデプロイすると、世界中のエッジロケーションで実行されます
  // これにより、ユーザーに最も近いサーバーでリクエストを処理できます
  //
  // 2026年のトレンド: Serverless + Edge Computing
  // 市場規模が211億ドルに到達し、5GとIoT対応が加速しています
  runtime: 'experimental-edge',

  // 画像最適化の設定
  images: {
    // 外部画像のドメインを許可
    domains: ['lh3.googleusercontent.com', 'avatars.githubusercontent.com'],
  },

  // TypeScriptの厳格モード
  typescript: {
    // ビルド時に型エラーがあっても続行する
    // 開発時はfalseに設定することを推奨
    ignoreBuildErrors: false,
  },

  // ESLintの設定
  eslint: {
    // ビルド時にESLintエラーがあっても続行する
    // 開発時はfalseに設定することを推奨
    ignoreDuringBuilds: false,
  },
};

module.exports = nextConfig;
