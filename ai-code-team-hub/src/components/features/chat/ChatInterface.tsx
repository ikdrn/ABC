/**
 * AIチャットインターフェースコンポーネント
 *
 * このファイルの目的:
 * - ユーザーがAIとチャット形式でコード生成できるUIを提供
 * - 複数AI（GPT、Claude、Gemini）の切り替えが可能
 * - 生成されたコードをハイライト表示
 *
 * なぜReact Server Componentsではなく Client Componentなのか:
 * - ユーザー入力、状態管理が必要なため
 * - インタラクティブなUIはClient Componentで実装
 */

'use client';

/**
 * 'use client'ディレクティブ
 *
 * なぜ必要なのか:
 * - このコンポーネントがクライアント側でレンダリングされることをNext.jsに伝える
 * - useState、useEffectなどのReact Hooksが使用可能になる
 */

import { useState } from 'react';
import { generateCode } from '@/actions/ai';
import type { AIType } from '@/lib/ai';

/**
 * AIチャットインターフェース
 *
 * 主要機能:
 * - プロンプト入力
 * - AI選択（GPT、Claude、Gemini）
 * - コード生成実行
 * - 生成結果の表示
 * - コスト・トークン数の表示
 */
export function ChatInterface() {
  // ユーザー入力のプロンプト
  // なぜuseStateなのか:
  // - ユーザーの入力に応じてUIを更新する必要がある
  // - Reactの状態管理により、入力と表示が同期される
  const [prompt, setPrompt] = useState('');

  // 選択中のAIタイプ
  // デフォルトは'openai'（GPT-5.2）
  // なぜデフォルトがopenaiなのか:
  // - 最も広く使われているAI
  // - バランスの取れた性能とコスト
  const [selectedAI, setSelectedAI] = useState<AIType>('openai');

  // 生成されたコード
  const [generatedCode, setGeneratedCode] = useState<string>('');

  // プログラミング言語（シンタックスハイライト用）
  const [language, setLanguage] = useState<string>('');

  // コスト情報
  const [cost, setCost] = useState<number>(0);

  // トークン使用量
  const [tokens, setTokens] = useState<number>(0);

  // 応答時間
  const [responseTime, setResponseTime] = useState<number>(0);

  // ローディング状態
  // なぜローディング状態が必要なのか:
  // - AI APIは5〜10秒かかる場合がある
  // - ユーザーに「処理中」を伝える必要がある
  const [isLoading, setIsLoading] = useState(false);

  // エラーメッセージ
  const [error, setError] = useState<string>('');

  /**
   * コード生成を実行する
   *
   * この関数の処理フロー:
   * 1. ローディング開始
   * 2. Server Action（generateCode）を呼び出し
   * 3. 結果を状態に保存
   * 4. ローディング終了
   *
   * なぜasync関数なのか:
   * - Server Actionsは非同期処理（ネットワーク通信）
   * - awaitで結果を待つ必要がある
   */
  const handleGenerate = async () => {
    // バリデーション
    // なぜクライアント側でもバリデーションするのか:
    // - サーバーにリクエストを送る前に不正な入力を弾く
    // - ユーザー体験の向上（即座にエラー表示）
    if (!prompt.trim()) {
      setError('プロンプトを入力してください');
      return;
    }

    if (prompt.length < 10) {
      setError('プロンプトは10文字以上で入力してください');
      return;
    }

    // エラーをクリア
    setError('');

    // ローディング開始
    setIsLoading(true);

    try {
      // Server Actionを呼び出し
      // なぜawaitなのか:
      // - 非同期処理の結果を待つ必要がある
      // - 結果が返ってくるまで次の処理に進まない
      const result = await generateCode(prompt, selectedAI);

      // エラーハンドリング
      // なぜ result.success をチェックするのか:
      // - Server Actionsは例外を投げず、エラーをレスポンスに含める
      // - success: false の場合、エラーメッセージを表示
      if (!result.success) {
        setError(result.error.message);
        return;
      }

      // 成功時、結果を状態に保存
      // なぜ複数のsetStateを呼ぶのか:
      // - React 18以降、複数のsetStateは自動的にバッチ処理される
      // - 1回のレンダリングで済む（パフォーマンス向上）
      setGeneratedCode(result.data.code);
      setLanguage(result.data.language);
      setCost(result.data.cost);
      setTokens(result.data.usage.totalTokens);
      setResponseTime(result.data.responseTime);
    } catch (err) {
      // 予期しないエラー
      // なぜtry-catchが必要なのか:
      // - ネットワークエラー、予期しない例外をキャッチ
      // - アプリケーションがクラッシュするのを防ぐ
      setError('コード生成に失敗しました');
      console.error(err);
    } finally {
      // ローディング終了
      // なぜfinallyブロックなのか:
      // - 成功・失敗に関わらず必ず実行される
      // - ローディング状態を確実に解除
      setIsLoading(false);
    }
  };

  /**
   * コードをクリップボードにコピー
   *
   * なぜこの機能が必要か:
   * - 生成されたコードをIDEに貼り付けて使用するため
   * - ワンクリックでコピーできると便利
   */
  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(generatedCode);
      alert('コードをクリップボードにコピーしました');
    } catch (err) {
      alert('コピーに失敗しました');
    }
  };

  /**
   * JSXレンダリング
   *
   * UIの構成:
   * - プロンプト入力エリア
   * - AI選択ボタン
   * - 生成ボタン
   * - 生成結果表示エリア
   * - コスト・トークン数表示
   */
  return (
    <div className="flex flex-col gap-6 p-6 max-w-4xl mx-auto">
      {/* ヘッダー */}
      <div>
        <h1 className="text-2xl font-bold mb-2">AI Code Generator</h1>
        <p className="text-gray-600">
          複数のAI（GPT、Claude、Gemini）を使ってコードを生成できます
        </p>
      </div>

      {/* AI選択 */}
      {/* なぜボタン形式なのか:
          - 視覚的に分かりやすい
          - クリック1回で切り替え可能 */}
      <div>
        <label className="block text-sm font-medium mb-2">AI選択</label>
        <div className="flex gap-2">
          {/* GPTボタン */}
          <button
            onClick={() => setSelectedAI('openai')}
            className={`px-4 py-2 rounded-lg font-medium transition-colors ${
              selectedAI === 'openai'
                ? 'bg-blue-600 text-white'  // 選択中は青色
                : 'bg-gray-200 text-gray-700 hover:bg-gray-300'  // 未選択はグレー
            }`}
          >
            GPT-5.2
          </button>

          {/* Claudeボタン */}
          <button
            onClick={() => setSelectedAI('anthropic')}
            className={`px-4 py-2 rounded-lg font-medium transition-colors ${
              selectedAI === 'anthropic'
                ? 'bg-purple-600 text-white'
                : 'bg-gray-200 text-gray-700 hover:bg-gray-300'
            }`}
          >
            Claude 4.5
          </button>

          {/* Geminiボタン */}
          <button
            onClick={() => setSelectedAI('gemini')}
            className={`px-4 py-2 rounded-lg font-medium transition-colors ${
              selectedAI === 'gemini'
                ? 'bg-green-600 text-white'
                : 'bg-gray-200 text-gray-700 hover:bg-gray-300'
            }`}
          >
            Gemini Pro
          </button>
        </div>
      </div>

      {/* プロンプト入力 */}
      <div>
        <label htmlFor="prompt" className="block text-sm font-medium mb-2">
          プロンプト（10〜5000文字）
        </label>
        <textarea
          id="prompt"
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          placeholder="例: Create a function that calculates fibonacci numbers"
          className="w-full h-32 p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
        />
        {/* 文字数表示
            なぜ表示するのか:
            - 10〜5000文字の制限があるため
            - ユーザーが残り文字数を把握できる */}
        <div className="text-sm text-gray-500 mt-1">
          {prompt.length} / 5000 文字
        </div>
      </div>

      {/* エラーメッセージ */}
      {/* なぜerror && で条件付きレンダリングなのか:
          - errorが空文字列の場合は表示しない
          - エラーがある場合のみ赤色で強調表示 */}
      {error && (
        <div className="p-3 bg-red-100 border border-red-300 rounded-lg text-red-700">
          {error}
        </div>
      )}

      {/* 生成ボタン */}
      <button
        onClick={handleGenerate}
        disabled={isLoading}  // ローディング中は無効化
        className={`px-6 py-3 rounded-lg font-medium transition-colors ${
          isLoading
            ? 'bg-gray-400 cursor-not-allowed'  // ローディング中はグレーアウト
            : 'bg-blue-600 text-white hover:bg-blue-700'  // 通常は青色
        }`}
      >
        {/* なぜテキストを動的に変えるのか:
            - ユーザーに処理状況を伝えるため
            - 「処理中...」でAI APIを呼び出していることが分かる */}
        {isLoading ? '処理中...' : 'コード生成'}
      </button>

      {/* 生成結果 */}
      {/* なぜgeneratedCode &&なのか:
          - コードが生成されるまで表示しない
          - 生成後のみ表示エリアが出現 */}
      {generatedCode && (
        <div className="border border-gray-300 rounded-lg overflow-hidden">
          {/* ヘッダー（言語名、コピーボタン） */}
          <div className="bg-gray-100 px-4 py-2 flex justify-between items-center">
            <span className="text-sm font-medium text-gray-700">
              {language || 'Code'}
            </span>
            <button
              onClick={handleCopy}
              className="px-3 py-1 text-sm bg-white border border-gray-300 rounded hover:bg-gray-50"
            >
              コピー
            </button>
          </div>

          {/* コード表示
              なぜpreとcodeタグなのか:
              - preは整形済みテキスト（インデント保持）
              - codeは等幅フォントで表示 */}
          <pre className="p-4 overflow-x-auto bg-gray-50">
            <code className="text-sm">{generatedCode}</code>
          </pre>

          {/* メタ情報（コスト、トークン数、応答時間） */}
          <div className="bg-gray-100 px-4 py-2 text-sm text-gray-600 flex gap-6">
            <div>
              <span className="font-medium">コスト:</span> ${cost.toFixed(4)}
            </div>
            <div>
              <span className="font-medium">トークン数:</span> {tokens.toLocaleString()}
            </div>
            <div>
              <span className="font-medium">応答時間:</span> {(responseTime / 1000).toFixed(2)}秒
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
