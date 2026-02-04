/**
 * AI Factory - 統合インターフェース
 *
 * このファイルの目的:
 * - 複数のAI Adapterを一元管理する
 * - AIタイプ（openai, anthropic, gemini）を指定するだけで適切なAdapterを返す
 * - 新しいAIプロバイダーの追加を容易にする
 *
 * なぜFactoryパターンなのか:
 * - オブジェクト生成ロジックを一箇所に集約
 * - クライアントコードはAIの内部実装を知る必要がない
 * - 新規AIの追加時、Factoryだけを修正すれば良い
 */

import { OpenAIAdapter } from './adapters/openai';
import { AnthropicAdapter } from './adapters/anthropic';
import { GeminiAdapter } from './adapters/gemini';
import type { AIAdapter } from './adapters/openai';

/**
 * サポートするAIの種類
 *
 * なぜ'openai' | 'anthropic' | 'gemini'と型定義するのか:
 * - TypeScriptの型安全性により、存在しないAIタイプを指定するとコンパイルエラーになる
 * - IDEの自動補完が効く
 */
export type AIType = 'openai' | 'anthropic' | 'gemini';

/**
 * AI Factory クラス
 *
 * シングルトンパターンで実装
 * なぜシングルトンなのか:
 * - アプリケーション全体で1つのインスタンスを共有
 * - Adapterのキャッシュを効率的に管理
 */
export class AIFactory {
  private static instance: AIFactory;
  private adapters: Map<AIType, AIAdapter>;

  /**
   * プライベートコンストラクタ
   *
   * なぜprivateなのか:
   * - シングルトンパターンの実装（外部から直接newできない）
   * - getInstance()経由でのみインスタンス取得可能
   */
  private constructor() {
    this.adapters = new Map();
  }

  /**
   * シングルトンインスタンスを取得
   *
   * なぜこのメソッドが必要か:
   * - アプリケーション全体で同じインスタンスを使い回す
   * - メモリ効率の向上
   */
  static getInstance(): AIFactory {
    if (!AIFactory.instance) {
      AIFactory.instance = new AIFactory();
    }
    return AIFactory.instance;
  }

  /**
   * AIタイプからAdapterを取得する
   *
   * この関数の処理フロー:
   * 1. キャッシュをチェック（既に作成済みのAdapterがあれば再利用）
   * 2. なければ新規作成
   * 3. キャッシュに保存
   * 4. 返却
   *
   * なぜキャッシュするのか:
   * - API Keyの検証やオブジェクト生成は重い処理
   * - 同じAIを複数回使う場合、毎回生成するのは無駄
   * - メモリ使用量を削減
   *
   * @param type - AIタイプ（'openai' | 'anthropic' | 'gemini'）
   * @returns AIAdapter実装インスタンス
   * @throws {Error} 環境変数が未設定の場合
   */
  getAdapter(type: AIType): AIAdapter {
    // キャッシュチェック
    // なぜMapを使うのか:
    // - オブジェクトのキーより高速
    // - キーの型を厳密に管理できる
    if (this.adapters.has(type)) {
      return this.adapters.get(type)!;
    }

    // 新規Adapter作成
    let adapter: AIAdapter;

    switch (type) {
      case 'openai':
        // 環境変数からAPI Keyを取得
        // なぜprocess.env.OPENAI_API_KEYなのか:
        // - サーバー側（Server Actions）でのみ実行されるため、環境変数に安全にアクセスできる
        // - クライアント側には露出されない
        const openaiKey = process.env.OPENAI_API_KEY;
        if (!openaiKey) {
          throw new Error('OPENAI_API_KEYが環境変数に設定されていません');
        }
        adapter = new OpenAIAdapter(openaiKey);
        break;

      case 'anthropic':
        const anthropicKey = process.env.ANTHROPIC_API_KEY;
        if (!anthropicKey) {
          throw new Error('ANTHROPIC_API_KEYが環境変数に設定されていません');
        }
        adapter = new AnthropicAdapter(anthropicKey);
        break;

      case 'gemini':
        const geminiKey = process.env.GOOGLE_AI_API_KEY;
        if (!geminiKey) {
          throw new Error('GOOGLE_AI_API_KEYが環境変数に設定されていません');
        }
        adapter = new GeminiAdapter(geminiKey);
        break;

      default:
        // TypeScriptの型安全性により、ここには到達しないはず
        // しかし念のためエラーハンドリング
        const exhaustiveCheck: never = type;
        throw new Error(`サポートされていないAIタイプです: ${exhaustiveCheck}`);
    }

    // キャッシュに保存
    this.adapters.set(type, adapter);

    return adapter;
  }

  /**
   * 利用可能なAIタイプの一覧を取得
   *
   * なぜこのメソッドが必要か:
   * - UI上で「どのAIが利用可能か」を表示するため
   * - 環境変数が設定されていないAIは除外される
   *
   * @returns 利用可能なAIタイプの配列
   */
  getAvailableAITypes(): AIType[] {
    const available: AIType[] = [];

    // 各AIのAPI Keyが設定されているかチェック
    // なぜチェックするのか:
    // - ユーザーが設定していないAIを選択してもエラーになるだけ
    // - UIで選択肢から除外することでUXを向上
    if (process.env.OPENAI_API_KEY) available.push('openai');
    if (process.env.ANTHROPIC_API_KEY) available.push('anthropic');
    if (process.env.GOOGLE_AI_API_KEY) available.push('gemini');

    return available;
  }

  /**
   * 特定のAIタイプが利用可能かチェック
   *
   * @param type - チェックするAIタイプ
   * @returns 利用可能ならtrue
   */
  isAvailable(type: AIType): boolean {
    return this.getAvailableAITypes().includes(type);
  }

  /**
   * キャッシュをクリア
   *
   * なぜクリアメソッドが必要か:
   * - テスト時にAdapterをリセットしたい場合
   * - API Keyを動的に変更した場合（通常は不要）
   */
  clearCache(): void {
    this.adapters.clear();
  }
}

/**
 * デフォルトエクスポート
 *
 * なぜシングルトンインスタンスをエクスポートするのか:
 * - import文で直接使える
 * - 毎回getInstance()を呼ぶ必要がない
 *
 * 使用例:
 * ```typescript
 * import { aiFactory } from '@/lib/ai';
 *
 * const adapter = aiFactory.getAdapter('openai');
 * const result = await adapter.generateCode('create a function');
 * ```
 */
export const aiFactory = AIFactory.getInstance();

/**
 * 型エクスポート
 *
 * なぜ型をエクスポートするのか:
 * - 他のファイルでAIResponse、AIOptionsなどの型を使用するため
 */
export type { AIAdapter, AIOptions, AIResponse, TokenUsage, ModelInfo } from './adapters/openai';
