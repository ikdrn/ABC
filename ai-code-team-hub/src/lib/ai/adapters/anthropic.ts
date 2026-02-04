/**
 * Anthropic Claude APIのAdapterクラス
 *
 * このファイルの目的:
 * - Anthropic Claude 4.5 APIを統一インターフェースでラップする
 * - OpenAI Adapterと同じ形式でコード生成結果を返す
 *
 * なぜClaude 4.5なのか:
 * - 2026年2月時点で最新のClaude（Opus 4.5）
 * - コーディングタスクで高い性能を発揮
 * - 長いコンテキストウィンドウ（200K tokens）
 */

import Anthropic from '@anthropic-ai/sdk';
import type { AIAdapter, AIOptions, AIResponse, TokenUsage, ModelInfo } from './openai';

/**
 * Anthropic Adapter実装クラス
 */
export class AnthropicAdapter implements AIAdapter {
  private client: Anthropic;
  private model: string;

  /**
   * Claude 4.5 Opusの料金設定（2026年2月時点）
   *
   * 理由: Claudeは入出力で単価が異なる
   * - 入力: $15 per 1M tokens（GPTの3倍）
   * - 出力: $75 per 1M tokens（GPTの5倍）
   *
   * なぜGPTより高いのか:
   * - Claudeは長いコンテキストと高品質な応答を提供するため
   * - 複雑なタスクではGPTより優れた結果を出すことが多い
   */
  private readonly INPUT_PRICE_PER_MILLION = 15.0;
  private readonly OUTPUT_PRICE_PER_MILLION = 75.0;

  constructor(apiKey: string, model: string = 'claude-opus-4-5-20251101') {
    if (!apiKey) {
      throw new Error('Anthropic API Keyが設定されていません');
    }

    this.client = new Anthropic({ apiKey });
    this.model = model;
  }

  /**
   * コード生成を実行する
   *
   * Claudeの特徴:
   * - systemパラメータで詳細な指示が可能
   * - 長い会話履歴を保持できる（200K tokens）
   * - コーディングタスクで高精度
   */
  async generateCode(prompt: string, options?: AIOptions): Promise<AIResponse> {
    const startTime = Date.now();

    try {
      const systemPrompt = options?.systemPrompt || `
あなたはエキスパートプログラマーです。
以下の要件に従ってコードを生成してください:
- コードは本番環境で使用できる品質で記述
- 適切なエラーハンドリングを含める
- コメントを充実させ、非エンジニアでも理解できるように説明
- セキュリティとパフォーマンスを考慮
- 最新のベストプラクティスに従う
      `.trim();

      // Anthropic APIを呼び出し
      // なぜmax_tokensが必須なのか:
      // - Claude APIの仕様上、max_tokensパラメータは必須
      // - 無限ループを防ぐため
      const message = await this.client.messages.create({
        model: this.model,
        max_tokens: options?.maxTokens ?? 4096,  // Claudeはデフォルト4096（GPTの2倍）
        temperature: options?.temperature ?? 0.7,
        system: systemPrompt,
        messages: [
          { role: 'user', content: prompt },
        ],
      });

      // レスポンスからコードを抽出
      // なぜcontent[0]なのか:
      // - Claudeは複数のコンテンツブロックを返す場合があるが、通常は最初のブロックがメインの応答
      const generatedCode = message.content[0]?.type === 'text'
        ? message.content[0].text
        : '';

      // トークン使用量を取得
      // なぜinput_tokensとoutput_tokensなのか:
      // - Claudeの用語はOpenAIと異なる（prompt → input, completion → output）
      const usage: TokenUsage = {
        promptTokens: message.usage.input_tokens,
        completionTokens: message.usage.output_tokens,
        totalTokens: message.usage.input_tokens + message.usage.output_tokens,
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
        throw new Error(`Anthropic API呼び出しに失敗しました: ${error.message}`);
      }
      throw error;
    }
  }

  /**
   * コスト計算
   *
   * Claudeは高額だが、複雑なタスクでは価値がある
   */
  estimateCost(usage: TokenUsage): number {
    const inputCost = (usage.promptTokens / 1_000_000) * this.INPUT_PRICE_PER_MILLION;
    const outputCost = (usage.completionTokens / 1_000_000) * this.OUTPUT_PRICE_PER_MILLION;

    return inputCost + outputCost;
  }

  getModelInfo(): ModelInfo {
    return {
      name: this.model,
      provider: 'Anthropic',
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
