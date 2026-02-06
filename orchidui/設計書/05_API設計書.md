# API設計書

## 1. 概要

OrchidUIはクライアントサイドアプリケーションのため、HTTPベースのREST APIは存在しません。本ドキュメントでは、内部モジュール間のインターフェース(TypeScript API)を定義します。

**設計原則**:
- **型安全性**: 全てのインターフェースにTypeScript型定義を提供
- **明確な責務**: 各APIは単一の責務を持つ
- **エラーハンドリング**: 全ての非同期APIはエラーを適切にthrow
- **ドキュメント**: JSDocで全公開APIを文書化

## 2. Orchestrator API

### 2.1 インターフェース定義

```typescript
/**
 * マルチエージェント・オーケストレーターのメインインターフェース
 *
 * LangGraphを使用して4つのエージェントを協調させ、
 * 高品質なSvelteコンポーネントを生成する。
 */
export interface IOrchestrator {
  /**
   * コンポーネント生成を開始
   *
   * @param prompt - ユーザーのテキストプロンプト
   * @param options - 生成オプション
   * @returns 生成されたコンポーネント結果
   *
   * @throws {ValidationError} 生成されたコンポーネントが検証に失敗した場合
   * @throws {InferenceError} LLM推論が失敗した場合
   *
   * @example
   * ```typescript
   * const orchestrator = new Orchestrator();
   * const result = await orchestrator.generate(
   *   "ダークモード対応のプロフィールカードを作成",
   *   { darkMode: true }
   * );
   * console.log(result.code); // Svelteコンポーネントコード
   * ```
   */
  generate(
    prompt: string,
    options?: GenerationOptions
  ): Promise<ComponentResult>;

  /**
   * エージェント状態を監視するためのストリーム
   *
   * @param callback - エージェント状態更新時のコールバック
   * @returns ストリーム解除関数
   *
   * @example
   * ```typescript
   * const unsubscribe = orchestrator.subscribeAgentState((state) => {
   *   console.log(`${state.agentType}: ${state.progress}%`);
   * });
   * // 後で解除
   * unsubscribe();
   * ```
   */
  subscribeAgentState(
    callback: (state: AgentState) => void
  ): () => void;

  /**
   * オーケストレーション処理をキャンセル
   *
   * @throws {Error} キャンセル不可能な状態の場合
   *
   * @example
   * ```typescript
   * const promise = orchestrator.generate(prompt);
   * // ユーザーがキャンセルボタンをクリック
   * await orchestrator.cancel();
   * ```
   */
  cancel(): Promise<void>;
}

/**
 * 生成オプション
 */
export interface GenerationOptions {
  /** ダークモード対応するか */
  darkMode?: boolean;
  /** アニメーション有効化 */
  enableAnimation?: boolean;
  /** WCAG基準レベル */
  wcagLevel?: '2.0-AA' | '2.1-AA' | '2.2-AA';
  /** 最大バンドルサイズ(KB) */
  maxBundleSize?: number;
  /** タイムアウト(ms) */
  timeout?: number;
}

/**
 * コンポーネント生成結果
 */
export interface ComponentResult {
  /** 生成されたSvelteコンポーネントコード */
  code: string;
  /** コンポーネント名 */
  name: string;
  /** 各軸のスコア */
  scores: {
    design: number;        // 0-100
    accessibility: number; // 0-100
    performance: number;   // 0-100
    animation: number;     // 0-100
    overall: number;       // 平均スコア
  };
  /** メタデータ */
  metadata: {
    /** 使用したLLMモデル */
    modelId: string;
    /** 各エージェントの貢献度 */
    agentContributions: Record<AgentType, number>;
    /** 解決された競合 */
    conflicts: Conflict[];
    /** 生成時間(ms) */
    generationTime: number;
    /** セルフヒーリング試行回数 */
    retryCount: number;
  };
}

/**
 * エージェント状態
 */
export interface AgentState {
  /** エージェント種別 */
  agentType: AgentType;
  /** ステータス */
  status: 'idle' | 'running' | 'completed' | 'error';
  /** 進捗率(0-100) */
  progress: number;
  /** 現在の処理内容 */
  currentTask?: string;
  /** エラーメッセージ */
  error?: string;
}

export type AgentType = 'design' | 'accessibility' | 'performance' | 'animation';
```

## 3. Edge LLM API

### 3.1 インターフェース定義

```typescript
/**
 * エッジLLMランタイムのインターフェース
 *
 * WebGPUを使用してオンデバイスでLLM推論を実行する。
 * プライバシー保護とレイテンシ削減を実現。
 */
export interface IEdgeLLMRuntime {
  /**
   * LLMモデルを初期化
   *
   * @param modelId - モデルID('llama-3.2-1b', 'gemini-3-270m'等)
   * @throws {ModelLoadError} モデルロードに失敗した場合
   * @throws {WebGPUError} WebGPUが利用不可能な場合
   *
   * @example
   * ```typescript
   * const llm = new EdgeLLMRuntime();
   * await llm.initialize('llama-3.2-1b');
   * ```
   */
  initialize(modelId: string): Promise<void>;

  /**
   * プロンプトから推論を実行
   *
   * @param prompt - 入力プロンプト
   * @param options - 推論オプション
   * @returns LLM生成結果
   * @throws {InferenceError} 推論が失敗した場合
   *
   * @example
   * ```typescript
   * const response = await llm.inference(
   *   "Create a button component",
   *   { temperature: 0.7, maxTokens: 500 }
   * );
   * console.log(response);
   * ```
   */
  inference(
    prompt: string,
    options?: InferenceOptions
  ): Promise<string>;

  /**
   * ストリーミング推論
   *
   * @param prompt - 入力プロンプト
   * @param options - 推論オプション
   * @returns トークン生成AsyncIterator
   *
   * @example
   * ```typescript
   * for await (const token of llm.inferenceStream(prompt)) {
   *   process.stdout.write(token);
   * }
   * ```
   */
  inferenceStream(
    prompt: string,
    options?: InferenceOptions
  ): AsyncIterableIterator<string>;

  /**
   * モデルをアンロード
   *
   * メモリを解放し、GPUリソースを開放する。
   */
  unload(): Promise<void>;

  /**
   * キャッシュをクリア
   */
  clearCache(): void;
}

/**
 * 推論オプション
 */
export interface InferenceOptions {
  /** サンプリング温度(0.0-2.0) */
  temperature?: number;
  /** 最大生成トークン数 */
  maxTokens?: number;
  /** top-pサンプリング */
  topP?: number;
  /** top-kサンプリング */
  topK?: number;
  /** 繰り返しペナルティ */
  repetitionPenalty?: number;
  /** 停止トークン */
  stopTokens?: string[];
  /** タイムアウト(ms) */
  timeout?: number;
}
```

## 4. Validator API

### 4.1 インターフェース定義

```typescript
/**
 * コンポーネント検証インターフェース
 *
 * 生成されたSvelteコンポーネントを複数の軸で検証し、
 * 品質を保証する。
 */
export interface IComponentValidator {
  /**
   * 総合検証を実行
   *
   * TypeScript、Accessibility、Performanceの各軸で
   * 並列に検証を実行する。
   *
   * @param component - 検証対象のコンポーネントコード
   * @returns 検証結果
   * @throws {ValidationError} 検証が失敗した場合
   *
   * @example
   * ```typescript
   * const validator = new ComponentValidator();
   * const result = await validator.validate(componentCode);
   * if (result.isValid) {
   *   console.log('検証成功!');
   * } else {
   *   console.error('エラー:', result.errors);
   * }
   * ```
   */
  validate(component: string): Promise<ValidationResult>;

  /**
   * TypeScript型チェックのみ実行
   *
   * @param code - TypeScriptコード
   * @returns TypeScript検証結果
   */
  checkTypeScript(code: string): Promise<TSCheckResult>;

  /**
   * アクセシビリティチェックのみ実行
   *
   * @param component - Svelteコンポーネントコード
   * @param wcagLevel - WCAG基準レベル
   * @returns A11y検証結果
   */
  checkAccessibility(
    component: string,
    wcagLevel?: '2.0-AA' | '2.1-AA' | '2.2-AA'
  ): Promise<A11yCheckResult>;

  /**
   * パフォーマンスチェックのみ実行
   *
   * @param component - Svelteコンポーネントコード
   * @returns Performance検証結果
   */
  checkPerformance(component: string): Promise<PerfCheckResult>;
}

/**
 * 検証結果
 */
export interface ValidationResult {
  /** 検証成功したか */
  isValid: boolean;
  /** 総合スコア(0-100) */
  overallScore: number;
  /** 各軸のスコア */
  scores: {
    typescript: number;
    accessibility: number;
    performance: number;
  };
  /** エラーリスト */
  errors: ValidationError[];
  /** 警告リスト */
  warnings: ValidationWarning[];
  /** 検証時間(ms) */
  duration: number;
}

/**
 * TypeScript検証結果
 */
export interface TSCheckResult {
  /** 型エラーがないか */
  hasErrors: boolean;
  /** 診断情報 */
  diagnostics: Array<{
    message: string;
    line: number;
    column: number;
    severity: 'error' | 'warning' | 'info';
  }>;
}

/**
 * アクセシビリティ検証結果
 */
export interface A11yCheckResult {
  /** WCAG準拠しているか */
  isCompliant: boolean;
  /** 検出された問題 */
  issues: Array<{
    rule: string;
    impact: 'critical' | 'serious' | 'moderate' | 'minor';
    message: string;
    element: string;
    suggestion: string;
  }>;
}

/**
 * パフォーマンス検証結果
 */
export interface PerfCheckResult {
  /** バンドルサイズ(bytes) */
  bundleSize: number;
  /** 推定レンダリング時間(ms) */
  estimatedRenderTime: number;
  /** メトリクス */
  metrics: {
    componentCount: number;
    storeCount: number;
    reactiveDependencies: number;
  };
}
```

## 5. Auto-Fix API

### 5.1 インターフェース定義

```typescript
/**
 * 自動修正エンジンインターフェース
 *
 * 検出されたエラーを自動的に修正する。
 */
export interface IAutoFixEngine {
  /**
   * エラーを自動修正
   *
   * @param errors - 修正対象のエラーリスト
   * @param code - 元のコード
   * @param options - 修正オプション
   * @returns 修正結果
   *
   * @example
   * ```typescript
   * const fixer = new AutoFixEngine();
   * const result = await fixer.fix(
   *   validationErrors,
   *   originalCode,
   *   { maxRetries: 3 }
   * );
   * if (result.success) {
   *   console.log('修正成功:', result.fixedCode);
   * }
   * ```
   */
  fix(
    errors: ValidationError[],
    code: string,
    options?: FixOptions
  ): Promise<FixResult>;

  /**
   * 修正戦略を登録
   *
   * カスタム修正ロジックを追加できる。
   *
   * @param errorPattern - エラーパターン(正規表現)
   * @param strategy - 修正戦略関数
   *
   * @example
   * ```typescript
   * fixer.registerStrategy(
   *   /Missing prop '(.+)'/,
   *   (code, match) => {
   *     const propName = match[1];
   *     return code.replace(
   *       '<script>',
   *       `<script>\n  export let ${propName};`
   *     );
   *   }
   * );
   * ```
   */
  registerStrategy(
    errorPattern: RegExp,
    strategy: FixStrategy
  ): void;
}

/**
 * 修正オプション
 */
export interface FixOptions {
  /** 最大リトライ回数 */
  maxRetries?: number;
  /** タイムアウト(ms) */
  timeout?: number;
  /** LLMを使った修正を許可 */
  allowLLMFix?: boolean;
}

/**
 * 修正結果
 */
export interface FixResult {
  /** 修正成功したか */
  success: boolean;
  /** 修正後のコード */
  fixedCode?: string;
  /** 適用された修正内容 */
  appliedFixes: Array<{
    error: ValidationError;
    strategy: string;
    diff: string;
  }>;
  /** 修正試行回数 */
  retryCount: number;
  /** エラー(修正失敗時) */
  error?: Error;
}

/**
 * 修正戦略関数型
 */
export type FixStrategy = (
  code: string,
  match: RegExpMatchArray
) => string | Promise<string>;
```

## 6. WebGL/Lottie API

### 6.1 インターフェース定義

```typescript
/**
 * WebGLキャンバス制御インターフェース
 */
export interface IWebGLCanvas {
  /**
   * WebGLコンテキストを初期化
   *
   * @param canvas - HTML Canvas要素
   * @throws {WebGLError} WebGL初期化に失敗した場合
   */
  initialize(canvas: HTMLCanvasElement): void;

  /**
   * シェーダープログラムをロード
   *
   * @param vertexShader - 頂点シェーダーコード
   * @param fragmentShader - フラグメントシェーダーコード
   * @returns プログラムID
   */
  loadShader(vertexShader: string, fragmentShader: string): number;

  /**
   * ユニフォーム変数を更新
   *
   * @param programId - プログラムID
   * @param uniforms - ユニフォーム変数のマップ
   *
   * @example
   * ```typescript
   * canvas.updateUniforms(programId, {
   *   u_time: performance.now() / 1000,
   *   u_resolution: [width, height],
   * });
   * ```
   */
  updateUniforms(programId: number, uniforms: Record<string, any>): void;

  /**
   * レンダリングを実行
   */
  render(): void;

  /**
   * リソースを解放
   */
  dispose(): void;
}

/**
 * Lottieプレイヤーインターフェース
 */
export interface ILottiePlayer {
  /**
   * Lottieアニメーションをロード
   *
   * @param src - Lottie JSONファイルパスまたはオブジェクト
   * @param container - コンテナ要素
   * @returns アニメーションインスタンス
   */
  load(
    src: string | object,
    container: HTMLElement
  ): Promise<LottieAnimation>;

  /**
   * 再生
   */
  play(): void;

  /**
   * 一時停止
   */
  pause(): void;

  /**
   * 停止
   */
  stop(): void;

  /**
   * フレームシーク
   *
   * @param frame - フレーム番号
   */
  goToFrame(frame: number): void;

  /**
   * 再生速度設定
   *
   * @param speed - 再生速度(1.0 = 通常)
   */
  setSpeed(speed: number): void;
}

export interface LottieAnimation {
  /** 総フレーム数 */
  totalFrames: number;
  /** フレームレート */
  frameRate: number;
  /** 再生中か */
  isPlaying: boolean;
  /** 現在のフレーム */
  currentFrame: number;
}
```

## 7. Data Repository API

### 7.1 インターフェース定義

```typescript
/**
 * コンポーネントリポジトリインターフェース
 *
 * IndexedDBへのコンポーネント永続化を担当。
 */
export interface IComponentRepository {
  /**
   * コンポーネントを保存
   *
   * @param component - 保存するコンポーネント
   * @returns 保存されたコンポーネントID
   */
  save(component: ComponentSchema): Promise<string>;

  /**
   * IDで検索
   *
   * @param id - コンポーネントID
   * @returns コンポーネント(存在しない場合null)
   */
  findById(id: string): Promise<ComponentSchema | null>;

  /**
   * タグで検索
   *
   * @param tag - タグ名
   * @returns マッチしたコンポーネントリスト
   */
  findByTag(tag: string): Promise<ComponentSchema[]>;

  /**
   * スコア順に取得
   *
   * @param limit - 取得件数
   * @returns 高スコア順のコンポーネントリスト
   */
  findTopScored(limit?: number): Promise<ComponentSchema[]>;

  /**
   * 最近作成順に取得
   *
   * @param limit - 取得件数
   * @returns 新しい順のコンポーネントリスト
   */
  findRecent(limit?: number): Promise<ComponentSchema[]>;

  /**
   * プロンプト全文検索
   *
   * @param query - 検索クエリ
   * @returns マッチしたコンポーネントリスト
   */
  searchByPrompt(query: string): Promise<ComponentSchema[]>;

  /**
   * 削除
   *
   * @param id - コンポーネントID
   */
  delete(id: string): Promise<void>;

  /**
   * 全件削除
   */
  deleteAll(): Promise<void>;
}

/**
 * モデルリポジトリインターフェース
 */
export interface IModelRepository {
  /**
   * モデルを保存
   *
   * @param model - 保存するモデル
   */
  save(model: ModelSchema): Promise<void>;

  /**
   * モデルを取得
   *
   * @param modelId - モデルID
   * @returns モデル(存在しない場合null)
   */
  findById(modelId: string): Promise<ModelSchema | null>;

  /**
   * 全モデルを取得
   *
   * @returns モデルリスト
   */
  findAll(): Promise<ModelSchema[]>;

  /**
   * モデルを削除
   *
   * @param modelId - モデルID
   */
  delete(modelId: string): Promise<void>;
}
```

## 8. イベントバスAPI

### 8.1 インターフェース定義

```typescript
/**
 * イベントバスインターフェース
 *
 * モジュール間の疎結合な通信を実現。
 */
export interface IEventBus {
  /**
   * イベントを発行
   *
   * @param eventType - イベント種別
   * @param payload - イベントペイロード
   *
   * @example
   * ```typescript
   * eventBus.emit('agent:completed', {
   *   agentType: 'design',
   *   result: designResult,
   * });
   * ```
   */
  emit<T = any>(eventType: string, payload?: T): void;

  /**
   * イベントを購読
   *
   * @param eventType - イベント種別
   * @param handler - イベントハンドラ
   * @returns 購読解除関数
   *
   * @example
   * ```typescript
   * const unsubscribe = eventBus.on('agent:completed', (data) => {
   *   console.log(`${data.agentType} completed`);
   * });
   * // 後で解除
   * unsubscribe();
   * ```
   */
  on<T = any>(
    eventType: string,
    handler: (payload: T) => void
  ): () => void;

  /**
   * 一度だけ購読
   *
   * @param eventType - イベント種別
   * @param handler - イベントハンドラ
   */
  once<T = any>(
    eventType: string,
    handler: (payload: T) => void
  ): void;

  /**
   * 購読解除
   *
   * @param eventType - イベント種別
   * @param handler - イベントハンドラ
   */
  off<T = any>(
    eventType: string,
    handler: (payload: T) => void
  ): void;

  /**
   * 全イベントクリア
   */
  clear(): void;
}

/**
 * 定義済みイベント
 */
export enum EventType {
  // エージェント関連
  AGENT_STARTED = 'agent:started',
  AGENT_PROGRESS = 'agent:progress',
  AGENT_COMPLETED = 'agent:completed',
  AGENT_ERROR = 'agent:error',

  // 生成関連
  GENERATION_STARTED = 'generation:started',
  GENERATION_COMPLETED = 'generation:completed',
  GENERATION_CANCELLED = 'generation:cancelled',
  GENERATION_ERROR = 'generation:error',

  // 検証関連
  VALIDATION_STARTED = 'validation:started',
  VALIDATION_COMPLETED = 'validation:completed',
  VALIDATION_ERROR = 'validation:error',

  // セルフヒーリング関連
  HEALING_STARTED = 'healing:started',
  HEALING_RETRY = 'healing:retry',
  HEALING_SUCCESS = 'healing:success',
  HEALING_FAILURE = 'healing:failure',

  // モデル関連
  MODEL_DOWNLOAD_STARTED = 'model:download:started',
  MODEL_DOWNLOAD_PROGRESS = 'model:download:progress',
  MODEL_DOWNLOAD_COMPLETED = 'model:download:completed',
  MODEL_DOWNLOAD_ERROR = 'model:download:error',
}
```

## 9. まとめ

本API設計書では、OrchidUIの主要モジュールのインターフェースを定義しました。

**設計の要点**:
1. **型安全性**: 全APIにTypeScript型定義とJSDoc
2. **明確な責務**: 各インターフェースは単一の責務
3. **拡張性**: カスタム戦略の登録(Auto-Fix)やイベント駆動設計
4. **エラーハンドリング**: 全非同期APIは適切な例外をthrow
5. **ドキュメント**: 使用例を含む詳細なJSDoc

次のテスト仕様書で、各APIの詳細なテストケースを定義します。
