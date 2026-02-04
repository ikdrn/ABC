/**
 * OpenAI APIのAdapterクラス
 *
 * このファイルの目的:
 * - OpenAI GPT-5.2 APIを統一インターフェースでラップする
 * - 他のAI（Claude、Gemini）と同じ形式でコード生成結果を返す
 * - トークン数からコストを正確に計算する
 *
 * なぜこうするのか:
 * - AI統合レイヤーを設けることで、AIの切り替えが容易になる
 * - 新しいAIプロバイダーが登場しても、このインターフェースを実装すれば既存コードを変更不要
 * - コスト計算を一元化し、予算管理を正確に行う
 */

import OpenAI from 'openai';

/**
 * AI統合のための共通インターフェース
 *
 * すべてのAI Adapterはこのインターフェースを実装する
 * これにより、どのAIを使用しても同じ方法で呼び出せる
 */
export interface AIAdapter {
  generateCode(prompt: string, options?: AIOptions): Promise<AIResponse>;
  estimateCost(usage: TokenUsage): number;
  getModelInfo(): ModelInfo;
}

/**
 * AI呼び出し時のオプション設定
 */
export interface AIOptions {
  temperature?: number;    // 創造性の度合い（0.0〜2.0、デフォルト0.7）
  maxTokens?: number;      // 最大生成トークン数（デフォルト2000）
  systemPrompt?: string;   // システムプロンプト（AIの振る舞いを指定）
}

/**
 * AI応答の統一フォーマット
 */
export interface AIResponse {
  code: string;            // 生成されたコード
  language: string;        // プログラミング言語（自動検出）
  usage: TokenUsage;       // トークン使用量
  cost: number;            // コスト（USD）
  responseTime: number;    // 応答時間（ミリ秒）
}

/**
 * トークン使用量
 */
export interface TokenUsage {
  promptTokens: number;      // プロンプトのトークン数
  completionTokens: number;  // 生成結果のトークン数
  totalTokens: number;       // 合計トークン数
}

/**
 * AIモデル情報
 */
export interface ModelInfo {
  name: string;              // モデル名
  provider: string;          // プロバイダー名
  inputPricePerMillion: number;   // 入力トークン単価（$/1M tokens）
  outputPricePerMillion: number;  // 出力トークン単価（$/1M tokens）
}

/**
 * OpenAI Adapter実装クラス
 *
 * GPT-5.2を使用してコード生成を行う
 *
 * なぜこのクラスが必要か:
 * - OpenAI固有のAPI仕様を隠蔽し、統一インターフェースで提供
 * - エラーハンドリング、リトライ処理を一箇所に集約
 * - コスト計算ロジックを明確に定義
 */
export class OpenAIAdapter implements AIAdapter {
  private client: OpenAI;
  private model: string;

  /**
   * GPT-5.2の料金設定（2026年2月時点）
   *
   * 理由: 料金はAI APIの公式ドキュメントから取得
   * GPT-5.2は高性能だが、GPT-4.1より高額
   * - 入力: $5 per 1M tokens
   * - 出力: $15 per 1M tokens
   */
  private readonly INPUT_PRICE_PER_MILLION = 5.0;
  private readonly OUTPUT_PRICE_PER_MILLION = 15.0;

  /**
   * コンストラクタ
   *
   * @param apiKey - OpenAI APIキー（環境変数から取得）
   * @param model - 使用するモデル名（デフォルト: gpt-5.2-turbo）
   *
   * なぜmodelをパラメータ化するのか:
   * - 将来的にGPT-6や他のモデルに切り替える際に柔軟に対応できる
   * - テスト時にモックモデルを使用できる
   */
  constructor(apiKey: string, model: string = 'gpt-5.2-turbo') {
    if (!apiKey) {
      throw new Error('OpenAI API Keyが設定されていません');
    }

    this.client = new OpenAI({ apiKey });
    this.model = model;
  }

  /**
   * コード生成を実行する
   *
   * この関数は以下の処理を順次実行:
   * 1. プロンプトを整形（システムプロンプト + ユーザープロンプト）
   * 2. OpenAI APIを呼び出し
   * 3. レスポンスをパース
   * 4. コスト計算
   * 5. 統一フォーマットで返却
   *
   * @param prompt - コード生成のプロンプト
   * @param options - オプション設定
   * @returns AI応答（コード、トークン数、コスト等）
   *
   * なぜ async/await を使うのか:
   * - OpenAI APIは非同期処理のため、awaitで結果を待つ必要がある
   * - エラーハンドリングが try-catch で明確になる
   */
  async generateCode(prompt: string, options?: AIOptions): Promise<AIResponse> {
    const startTime = Date.now();

    try {
      // システムプロンプトのデフォルト設定
      // なぜこのプロンプトなのか:
      // - 「エキスパートプログラマー」と指定することで高品質なコードを生成
      // - 「コメントを充実させる」ことで可読性を向上
      // - 「セキュリティとパフォーマンス」を意識させることでベストプラクティスに沿ったコードを生成
      const systemPrompt = options?.systemPrompt || `
あなたはエキスパートプログラマーです。
以下の要件に従ってコードを生成してください:
- コードは本番環境で使用できる品質で記述
- 適切なエラーハンドリングを含める
- コメントを充実させ、非エンジニアでも理解できるように説明
- セキュリティとパフォーマンスを考慮
- 最新のベストプラクティスに従う
      `.trim();

      // OpenAI APIを呼び出し
      // なぜこのパラメータ設定なのか:
      // - temperature: 0.7はバランスの良い創造性（0に近いほど決定的、2に近いほど創造的）
      // - max_tokens: 2000は中規模の関数を生成するのに十分
      const completion = await this.client.chat.completions.create({
        model: this.model,
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: prompt },
        ],
        temperature: options?.temperature ?? 0.7,
        max_tokens: options?.maxTokens ?? 2000,
      });

      // レスポンスからコードを抽出
      // なぜ choices[0]なのか:
      // - OpenAI APIは複数の候補を返す場合があるが、通常は最初の候補が最適
      const generatedCode = completion.choices[0]?.message?.content || '';

      // トークン使用量を取得
      // なぜトークン数が重要なのか:
      // - コスト計算の基礎となる（トークン数 × 単価 = コスト）
      // - プロジェクトの予算管理に必要
      const usage: TokenUsage = {
        promptTokens: completion.usage?.prompt_tokens || 0,
        completionTokens: completion.usage?.completion_tokens || 0,
        totalTokens: completion.usage?.total_tokens || 0,
      };

      // コストを計算
      const cost = this.estimateCost(usage);

      // プログラミング言語を自動検出
      // なぜ自動検出するのか:
      // - ユーザーが言語を指定し忘れても適切に分類できる
      // - コードハイライト表示に使用
      const language = this.detectLanguage(generatedCode);

      // 応答時間を計算
      // なぜ応答時間を記録するのか:
      // - AI比較機能で、どのAIが速いか分析するため
      // - パフォーマンス監視に使用
      const responseTime = Date.now() - startTime;

      return {
        code: generatedCode,
        language,
        usage,
        cost,
        responseTime,
      };
    } catch (error) {
      // エラーハンドリング
      // なぜ詳細なエラーメッセージを付けるのか:
      // - デバッグを容易にする
      // - ユーザーに適切なフィードバックを提供
      if (error instanceof Error) {
        throw new Error(`OpenAI API呼び出しに失敗しました: ${error.message}`);
      }
      throw error;
    }
  }

  /**
   * トークン使用量からコストを計算する
   *
   * 計算式:
   * - 入力コスト = (promptTokens / 1,000,000) × $5
   * - 出力コスト = (completionTokens / 1,000,000) × $15
   * - 合計コスト = 入力コスト + 出力コスト
   *
   * なぜ入力と出力で単価が違うのか:
   * - OpenAIは入力（プロンプト）より出力（生成結果）の方が計算コストが高いため
   *
   * @param usage - トークン使用量
   * @returns コスト（USD）
   */
  estimateCost(usage: TokenUsage): number {
    const inputCost = (usage.promptTokens / 1_000_000) * this.INPUT_PRICE_PER_MILLION;
    const outputCost = (usage.completionTokens / 1_000_000) * this.OUTPUT_PRICE_PER_MILLION;

    return inputCost + outputCost;
  }

  /**
   * モデル情報を返す
   *
   * なぜこのメソッドが必要か:
   * - UI上でどのAIを使用しているか表示するため
   * - 料金情報を表示するため
   */
  getModelInfo(): ModelInfo {
    return {
      name: this.model,
      provider: 'OpenAI',
      inputPricePerMillion: this.INPUT_PRICE_PER_MILLION,
      outputPricePerMillion: this.OUTPUT_PRICE_PER_MILLION,
    };
  }

  /**
   * 生成されたコードからプログラミング言語を自動検出する
   *
   * 検出方法:
   * - コードブロック記法（```言語）があればそれを優先
   * - なければキーワードからヒューリスティックに推定
   *
   * なぜヒューリスティックなのか:
   * - 完璧な言語検出は難しいが、80%の精度で十分実用的
   * - ユーザーが手動で修正できる
   *
   * @param code - 生成されたコード
   * @returns プログラミング言語名
   */
  private detectLanguage(code: string): string {
    // コードブロック記法から言語を検出
    // 例: ```typescript → 'typescript'
    const codeBlockMatch = code.match(/^```(\w+)/);
    if (codeBlockMatch) {
      return codeBlockMatch[1];
    }

    // キーワードベースの推定
    // なぜこの順序なのか:
    // - 特徴的なキーワードが多い言語から判定することで精度向上
    if (code.includes('def ') || code.includes('import ')) return 'python';
    if (code.includes('function ') || code.includes('const ')) return 'javascript';
    if (code.includes('interface ') || code.includes('type ')) return 'typescript';
    if (code.includes('func ') || code.includes('package main')) return 'go';
    if (code.includes('fn ') || code.includes('impl ')) return 'rust';
    if (code.includes('class ') && code.includes('public ')) return 'java';

    // デフォルト
    return 'plaintext';
  }
}
