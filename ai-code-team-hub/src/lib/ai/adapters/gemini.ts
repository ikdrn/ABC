/**
 * Google Gemini APIのAdapterクラス
 *
 * このファイルの目的:
 * - Google Gemini APIを統一インターフェースでラップする
 * - 他のAIと同じ形式でコード生成結果を返す
 *
 * なぜGeminiなのか:
 * - Googleの最新AIモデル
 * - 無料枠が大きい（APIコストが他より低い）
 * - マルチモーダル対応（画像、動画も処理可能）
 */

import { GoogleGenerativeAI } from '@google/generative-ai';
import type { AIAdapter, AIOptions, AIResponse, TokenUsage, ModelInfo } from './openai';

/**
 * Google Gemini Adapter実装クラス
 */
export class GeminiAdapter implements AIAdapter {
  private client: GoogleGenerativeAI;
  private model: string;

  /**
   * Gemini Proの料金設定（2026年2月時点）
   *
   * 理由: Geminiは他のAIより低価格
   * - 入力: $1.25 per 1M tokens（GPTの1/4）
   * - 出力: $5 per 1M tokens（GPTの1/3）
   *
   * なぜ安いのか:
   * - Googleは検索エンジンなど他のサービスでマネタイズできるため
   * - AI普及を優先し、価格競争力を重視
   */
  private readonly INPUT_PRICE_PER_MILLION = 1.25;
  private readonly OUTPUT_PRICE_PER_MILLION = 5.0;

  constructor(apiKey: string, model: string = 'gemini-pro') {
    if (!apiKey) {
      throw new Error('Google AI API Keyが設定されていません');
    }

    this.client = new GoogleGenerativeAI(apiKey);
    this.model = model;
  }

  /**
   * コード生成を実行する
   *
   * Geminiの特徴:
   * - 高速な応答時間
   * - 低コスト
   * - マルチモーダル対応
   */
  async generateCode(prompt: string, options?: AIOptions): Promise<AIResponse> {
    const startTime = Date.now();

    try {
      const model = this.client.getGenerativeModel({ model: this.model });

      const systemPrompt = options?.systemPrompt || `
あなたはエキスパートプログラマーです。
以下の要件に従ってコードを生成してください:
- コードは本番環境で使用できる品質で記述
- 適切なエラーハンドリングを含める
- コメントを充実させ、非エンジニアでも理解できるように説明
- セキュリティとパフォーマンスを考慮
- 最新のベストプラクティスに従う
      `.trim();

      // Gemini APIを呼び出し
      // なぜgenerateContentなのか:
      // - Gemini APIの標準メソッド
      // - システムプロンプトとユーザープロンプトを結合して送信
      const fullPrompt = `${systemPrompt}\n\n${prompt}`;

      const result = await model.generateContent({
        contents: [{ role: 'user', parts: [{ text: fullPrompt }] }],
        generationConfig: {
          temperature: options?.temperature ?? 0.7,
          maxOutputTokens: options?.maxTokens ?? 2048,
        },
      });

      const response = await result.response;
      const generatedCode = response.text();

      // トークン使用量を取得
      // なぜusageMetadataなのか:
      // - Geminiの用語（promptTokenCount, candidatesTokenCount）
      const usage: TokenUsage = {
        promptTokens: response.usageMetadata?.promptTokenCount || 0,
        completionTokens: response.usageMetadata?.candidatesTokenCount || 0,
        totalTokens: response.usageMetadata?.totalTokenCount || 0,
      };

      const cost = this.estimateCost(usage);
      const language = this.detectLanguage(generatedCode);
      const responseTime = Date.now() - startTime;

      return {
        code: generatedCode,
        language,
        usage,
        cost,
        responseTime,
      };
    } catch (error) {
      if (error instanceof Error) {
        throw new Error(`Google AI API呼び出しに失敗しました: ${error.message}`);
      }
      throw error;
    }
  }

  /**
   * コスト計算
   *
   * Geminiは低コストなので、予算制約のあるプロジェクトに最適
   */
  estimateCost(usage: TokenUsage): number {
    const inputCost = (usage.promptTokens / 1_000_000) * this.INPUT_PRICE_PER_MILLION;
    const outputCost = (usage.completionTokens / 1_000_000) * this.OUTPUT_PRICE_PER_MILLION;

    return inputCost + outputCost;
  }

  getModelInfo(): ModelInfo {
    return {
      name: this.model,
      provider: 'Google',
      inputPricePerMillion: this.INPUT_PRICE_PER_MILLION,
      outputPricePerMillion: this.OUTPUT_PRICE_PER_MILLION,
    };
  }

  private detectLanguage(code: string): string {
    const codeBlockMatch = code.match(/^```(\w+)/);
    if (codeBlockMatch) return codeBlockMatch[1];

    if (code.includes('def ') || code.includes('import ')) return 'python';
    if (code.includes('function ') || code.includes('const ')) return 'javascript';
    if (code.includes('interface ') || code.includes('type ')) return 'typescript';
    if (code.includes('func ') || code.includes('package main')) return 'go';
    if (code.includes('fn ') || code.includes('impl ')) return 'rust';
    if (code.includes('class ') && code.includes('public ')) return 'java';

    return 'plaintext';
  }
}
