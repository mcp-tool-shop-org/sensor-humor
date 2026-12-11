<p align="center">
  <a href="README.md">English</a> | <a href="README.zh.md">中文</a> | <a href="README.es.md">Español</a> | <a href="README.fr.md">Français</a> | <a href="README.hi.md">हिन्दी</a> | <a href="README.it.md">Italiano</a> | <a href="README.pt-BR.md">Português (BR)</a>
</p>

<p align="center">
  <img src="https://raw.githubusercontent.com/mcp-tool-shop-org/brand/main/logos/sensor-humor/readme.png" width="400" alt="sensor-humor" />
</p>

<p align="center">
  <a href="https://www.npmjs.com/package/@mcptoolshop/sensor-humor"><img src="https://img.shields.io/npm/v/@mcptoolshop/sensor-humor?label=npm&color=cb3837" alt="npm version"></a>
  <a href="https://github.com/mcp-tool-shop-org/sensor-humor/actions/workflows/ci.yml"><img src="https://img.shields.io/github/actions/workflow/status/mcp-tool-shop-org/sensor-humor/ci.yml?branch=main&label=CI" alt="CI"></a>
  <a href="https://github.com/mcp-tool-shop-org/sensor-humor/blob/main/LICENSE"><img src="https://img.shields.io/badge/license-MIT-blue.svg" alt="MIT License"></a>
  <a href="https://mcp-tool-shop-org.github.io/sensor-humor/"><img src="https://img.shields.io/badge/landing-page-34d399" alt="Landing Page"></a>
  <a href="https://scorecard.dev/viewer/?uri=github.com/mcp-tool-shop-org/sensor-humor"><img src="https://api.scorecard.dev/projects/github.com/mcp-tool-shop-org/sensor-humor/badge" alt="OpenSSF Scorecard"></a>
  <a href="https://www.bestpractices.dev/projects/17786"><img src="https://www.bestpractices.dev/projects/17786/badge" alt="OpenSSF Best Practices"></a>
</p>

[![M8ven スコア](https://m8ven.ai/badge/mcp/mcp-tool-shop-org/sensor-humor)](https://m8ven.ai/mcp/mcp-tool-shop-org/sensor-humor?s=readme)

LLMに、持続的なユーモラスな相棒を与えるMCPツール：ムードに基づいた個性、セッションを意識したコールバック、継続的なジョーク、皮肉、からかい、キャッチフレーズ。これらすべてに、Piper TTS（プロソディ制御）を介した音声統合を搭載。

開発者向けに設計：コードの臭いに対する穏やかな批判、辛辣なエラーメッセージ、ビルド失敗時の混沌としたエスカレーション。ホストLLMのトーンを上書きすることはありません。呼び出されたときに響く、独特の音声。

## 機能

- **6人の個性的なキャラクター（単なるジョークのテンプレートではありません）：** 各ムードは、5層のキャラクターボイスプロファイル（`Psyche`、`Theme`、`Rhetoric`、`Delivery`、`Stance`、`the_tell`）に接続され、修辞的な表現をローテーションさせ、コーディングセッション全体で長期的な関係を構築します。
- **スケールに対応した自律性とショーランナーの指示：** `SENSOR_HUMOR_AUTONOMY`（デフォルトは`auto`）は、ローカルの7Bモデルを構造的にガイドし、**Gemini 4 Neon**および**14B+ Colab GPU**で完全なキャラクターの自律性を実現します。さらに、`mood_set`および`sidekick_react`でライブの`direction`を実行します。
- **3つのプラグイン可能な推論バックエンド（追加のnpm依存関係なし）：**
- **ローカルOllama（`ollama`、デフォルト）：** ループバック（`http://127.0.0.1:11434`）で`qwen2.5:7b`を実行します。
- **Google Gemini 4 Neon（`neon`）：** `GEMINI_API_KEY`（または`GOOGLE_API_KEY`）をドロップインして、GoogleのインタラクションAPI（`store: false`ステートレスプライバシー、`thinking_level: "low"`迅速なコメディのタイミング）を介して`gemini-4-neon`を実行します。
- **Google Colab Compute Units（`colab`）：** バンドルされたGoogle AI / Colab Pro CUを、ウォームGPU VM（`L4`デフォルト、`T4`、`A100`、`G4`）で`google-colab-cli`を介して実行します。CUの残高/レートガードと、終了時の自動的な孤立VMの破棄機能を備えています。
- **発話に適応する音声とプロソディ（`voice`）：** すべてのコメディ出力は、Piper ONNX VITSプロソディ（`length_scale`、`noise_scale`、`noise_w_scale`、`volume`）、`acting_cue`、ターン前のポーズが調整された`spoken_text`、およびオプションの`voice_overrides`（`energy`、`sarcasm`、`chaos`）を返します。
- **4つのヒントを持つMCPの12のツール（`ToolAnnotations`）：** `mood_set`/`mood_get`、`sidekick_react`、`comic_timing`、`roast`、`heckle`、`catchphrase_generate`/`catchphrase_callback`、`running_gag`、`debug_status`、`debug_chain`、`session_reset`
- **決定的な安全性と信頼性の下限：** JSONスキーマの強制、6段階のホモグラフ/leet speakの厳しいフィルター、比喩と言語適合性のゲート、サーキットブレーカー、およびクローズドな`degraded_reason`ユニオン。

## ムード

各ムードは、モデルを予測可能で高品質な形に強制する、穴埋め式のスケルトンプロンプ​​トを使用します。

- **dry（辛辣）：** ドライ、ミニマリスト、痛いほど明白（デフォルト）
- **roast（皮肉）：** 友好的な辛辣な批判、評価/診断ラベル
- **cynic（シニシスト）：** 倦怠感、静かに悪意のあるリアリズム（「もちろん」、「予想通り」）
- **cheeky（いたずら好き）：** 遊び心のあるからかい（「あら、かわいそうに」、「大胆な行動」）
- **chaotic（混沌）：** 根拠のある文、そして突然の不条理な展開（「報告によると…」）
- **zoomer（ズーマー）：** 終末的なオンラインの乱暴なZ世代のスラング（反応、ジョーク、大文字、タグ）

すべてのムードは、mcp-voice-soundboard（Piperを推奨）を介して音声とプロソディを継承します。

## 要件

- Node.js 22 以降
- **推論バックエンドは1つのみ:**
- **ローカルの Ollama（デフォルト）：** `qwen2.5:7b` を使用してローカルで実行される Ollama（`ollama pull qwen2.5:7b`）、または
- **Google Gemini API（`neon`）：** `gemini-4-neon` に対して `GEMINI_API_KEY`（または `GOOGLE_API_KEY`）を使用、または
- **Google Colab Compute Units（`colab`）：** 利用可能な Compute Units で認証された `google-colab-cli`（Linux の場合は `uv tool install google-colab-cli`、または Windows WSL の場合は macOS）
- mcp-voice-soundboard がインストールされ、実行されている（Piper バックエンドを推奨、オプション）
- @modelcontextprotocol/sdk

## インストール

```bash
npm install @mcptoolshop/sensor-humor
# or install a local dev checkout
npm install /path/to/sensor-humor
```

### Docker

コンテナイメージは、各リリース時にGHCRに公開されます。sensor-humorは、stdio経由でMCPを話すため、対話的に実行し、アクセス可能なOllamaに接続します。

```bash
docker run -i --rm -e OLLAMA_HOST=http://host.docker.internal:11434 \
  ghcr.io/mcp-tool-shop-org/sensor-humor:latest
```

### MCPクライアントを構成します

クライアントのMCP構成（`claude_desktop_config.json`、Cursor、VS Code、またはOpenCode）で、sensor-humorをstdioサーバーとして登録します。

#### オプションA：ローカルOllama（デフォルト、クラウドへのデータ送信なし）

```json
{
  "mcpServers": {
    "sensor-humor": {
      "command": "npx",
      "args": ["-y", "@mcptoolshop/sensor-humor"],
      "env": {
        "SENSOR_HUMOR_PROVIDER": "ollama",
        "SENSOR_HUMOR_MODEL": "qwen2.5:7b",
        "OLLAMA_HOST": "http://127.0.0.1:11434"
      }
    }
  }
}
```

#### オプションB：Gemini 4 Neon Sidekick（Google API）

```json
{
  "mcpServers": {
    "sensor-humor": {
      "command": "npx",
      "args": ["-y", "@mcptoolshop/sensor-humor"],
      "env": {
        "SENSOR_HUMOR_PROVIDER": "neon",
        "SENSOR_HUMOR_MODEL": "gemini-4-neon",
        "GEMINI_API_KEY": "your-google-ai-studio-key"
      }
    }
  }
}
```

#### オプションC：Google Colab Compute Units（`google-colab-cli`）

```json
{
  "mcpServers": {
    "sensor-humor": {
      "command": "npx",
      "args": ["-y", "@mcptoolshop/sensor-humor"],
      "env": {
        "SENSOR_HUMOR_PROVIDER": "colab",
        "SENSOR_HUMOR_COLAB_GPU": "L4",
        "SENSOR_HUMOR_MODEL": "qwen2.5:14b",
        "SENSOR_HUMOR_COLAB_MIN_BALANCE": "2.0"
      }
    }
  }
}
```

サーバーはこの `env` ブロック（または起動元のシェル）から設定を読み取ります — `.env` ファイルを自動的に読み込むことは**ありません**。サポートされているすべての変数については [`.env.example`](.env.example) を参照してください。パッケージをグローバルにインストールした場合は、`args` を指定せずに `"command": "sensor-humor"` を使用してください。

## クイックスタート

1. Ollamaを起動します。

```bash
ollama pull qwen2.5:7b
```

2. sensor-humor MCPサーバー（stdioトランスポート）を起動します。

```bash
cd sensor-humor
SENSOR_HUMOR_DEBUG=true npm start
```

3. voice-soundboard（Piperモード）を起動します。

```bash
cd ../mcp-voice-soundboard
VOICE_SOUNDBOARD_ENGINE=piper VOICE_SOUNDBOARD_PIPER_MODEL_DIR=/path/to/piper/models npm start
```

4. MCPクライアント（Claude Code、Cursorなど）で：
- 両方のサーバーを追加します。
- テストチェーン：

```
mood_set(style: "roast")
roast(target: "800-line god function")
```

テキストの皮肉が返されます。[mcp-voice-soundboard](https://github.com/mcp-tool-shop-org/mcp-voice-soundboard)も構成されている場合、`voice_speak(mood: "roast")`はムードに適したPiperのプロソディでそれを話します。

## ツール

すべてのツールは、現在のセッションのムードを継承します。

| ツール | 署名 | 説明 |
|------|-----------|-------------|
| `mood_set` | `(style, direction?, autonomy?, voice_overrides?)` | アクティブなキャラクターのムード（`dry`、`roast`、`chaotic`、`cheeky`、`cynic`、`zoomer`）、オプションのショーランナーの指示、自律性のレベル、および音声スライダーを設定します。 |
| `mood_get` | `()` | 現在のムード、アクティブな指示/自律性、関係の段階、ジョークの数、`allowed_techniques`、およびベースラインの`voice`。 |
| `sidekick_react` | `(moment, direction?, voice_overrides?)` | ライブセッションの瞬間に応答する自律的なキャラクターの反応。発話された`line`、秘密の`subtext`、選択された`device_used`、`delivery_beat`、および発話に適応した`voice`を返します。 |
| `comic_timing` | `(text, technique?, voice_overrides?)` | コメディの表現（三段論法、ミスディレクション、エスカレーション、コールバック、控えめさ、自動）で書き換えます。+ `voice`プロソディ。 |
| `roast` | `(target, context?, technique?, voice_overrides?)` | 現在のムードの音声での友好的な皮肉。深刻度1〜5 + `voice`プロソディを返します。オプションのテクニックのオーバーレイは、現在のムードに対して有効である必要があります。 |
| `heckle` | `(target, technique?, voice_overrides?)` | 短い辛辣なジョーク + `voice`プロソディ。オプションのテクニックのオーバーレイ。同じムード×テクニックのマトリックスとして機能します。 |
| `catchphrase_generate` | `(context?)` | 再利用可能なジョークを作成します（セッションに保存されます）。+ `voice`プロソディ。 |
| `catchphrase_callback` | `()` | 最も頻繁に使用されるキャッチフレーズ（またはnull）を再利用します。+ `voice`プロソディ。 |
| `running_gag` | `(setup, tag)` | サイドキックが後で呼び出すことができる、再利用可能なジョークを配置します（安全対策）。ターンが`SENSOR_HUMOR_GAG_MIN_DISTANCE`回経過すると、コールバック候補になり、`SENSOR_HUMOR_GAG_MAX_FIRES`回実行されると廃止されます。 |
| `debug_status` | `()` | ライブバックエンドの状態（Ollama、Gemini Neon、またはColab CU）、キャラクタープロファイル/自律性/関係の状態、フォールバック/レートの数、およびセッションの状態。 |
| `debug_chain` | `(limit?)` | 過去の N 回分の各呼び出しのトレース（ツール、ムード、入力、プロンプトフィンガープリント、再試行回数、トリガーされたバリデーター、レイテンシー）—一回の呼び出しで生成パイプラインを再構築します。 |
| `session_reset` | `()` | すべてのセッション状態をリセットします（ムード、方向性、ラポールモチーフ、ジョーク、要素、キャッチフレーズ、トレース、ターンカウンター）。 |

**品質の低い出力（タイプされたもの、機械的にブランチ化可能なもの）：**ツールが適切なモデル生成を返せない場合、音声による定型文と`degraded: true`、および**閉じたセット**からの`degraded_reason`を返します。これにより、消費エージェントは、次の項目を網羅的にブランチ化できます：`safety-filter`（侮辱/比喩/メタリークが置き換えられた）、`language`（モデルがラテン文字から別の文字セットに切り替わり、英語の文が置き換えられた—これは安全性の問題ではなく、コンプライアンスの問題です）、`connection`、`timeout`、`model-not-found`、`auth`、`rate-limit`、`server`、`http`、`json-parse`、`validation`、`exhausted`、`unknown`。適切な生成には**一切**`degraded`フラグは含まれません。その存在しないことが肯定的なシグナルです。**すべての**コメディツールにこのフラグが含まれます。これには、`catchphrase_callback`（安全性を考慮して置き換えられたリコールがフラグ付けされ、適切なものとして提示されることはありません）も含まれます。`roast`/`heckle`も、アクティブな`mood`を反映しています。`catchphrase_generate`は`is_fresh`を返します（`true` = 新規作成、`false` = 既存のセッションキャッチフレーズの再利用）。

1回の呼び出しでヘルスチェックを行うために、`debug_status`を呼び出します：ライブ接続性（および、接続できない場合の`unreachable_reason`—`connection`、`auth`、`timeout`）、解決されたモデル/ホスト/タイムアウト、両方の`fallback_calls`（バックエンド）**および**`safety_filter_fires`（安全性の基準がどの程度文を置き換えたか）を含む生成統計、および、*アクティブな*プロンプトテキストとモデルをバインドする`prompt_fingerprint` + `active_prompt_key`。これにより、出力のずれは、プロンプトとモデルの変更に起因すると判断できます。また、プロンプトバージョンのサイレントなダウングレード（要求されたv2がv1にフォールバックした場合）も確認できます。

## ムードプロソディ（パイパーボイス）

各ムードは、個別のパイパーボイスとプロソディ設定に対応します。

| ムード | ボイス | length_scale | noise_scale | noise_w_scale | volume | キャラクター |
|------|-------|-------------|-------------|---------------|--------|-----------|
| dry | en_GB-alan-medium | 1.15 | 0.3 | 0.3 | 0.9 | 平板で、疲れていて、メトロノームのような |
| roast | en_US-ryan-high | 0.95 | 0.667 | 0.8 | 1.0 | 自信に満ちた皮肉 |
| chaotic | en_US-lessac-high | 0.88 | 0.8 | 0.9 | 1.1 | ナンセンスを語るニュースキャスター |
| cheeky | en_GB-cori-high | 1.05 | 0.5 | 0.6 | 0.95 | 温かく、からかい、いたずらっぽいウィンク |
| cynic | en_GB-alan-medium | 1.25 | 0.2 | 0.2 | 0.8 | 冷たく、平板で、驚きがない |
| zoomer | en_US-lessac-high | 0.90 | 0.85 | 0.9 | 1.15 | 速く、大きく、ストリーマーのようなエネルギー |

## 環境変数

```bash
# provider & character autonomy
SENSOR_HUMOR_PROVIDER=ollama            # ollama (default) | neon (Google Gemini API) | colab (Colab Compute Units)
SENSOR_HUMOR_MODEL=qwen2.5:7b          # defaults by provider: qwen2.5:7b (ollama) | gemini-4-neon (neon) | qwen2.5:14b (colab)
SENSOR_HUMOR_AUTONOMY=auto              # auto (autonomous on neon & >=14B colab, guided on 7B) | skeleton | guided | autonomous

# Google Gemini 4 Neon (when SENSOR_HUMOR_PROVIDER=neon)
GEMINI_API_KEY=                         # Google AI Studio / Gemini API key (or GOOGLE_API_KEY)
SENSOR_HUMOR_THINKING_LEVEL=low         # low (default) | medium | high | xhigh
SENSOR_HUMOR_GEMINI_STORE=false         # false (default, zero cloud retention) | true

# Google Colab Compute Units (when SENSOR_HUMOR_PROVIDER=colab)
SENSOR_HUMOR_COLAB_GPU=L4               # T4 | L4 (default) | A100 | G4 | H100 | CPU
SENSOR_HUMOR_COLAB_HIGH_MEM=false       # pass --high-mem to colab new
SENSOR_HUMOR_COLAB_SESSION=sensor-humor # active Colab session name
SENSOR_HUMOR_COLAB_AUTO_START=true      # auto-provision VM if session isn't running
SENSOR_HUMOR_COLAB_STOP_ON_EXIT=true    # auto-stop self-provisioned VM on MCP shutdown
SENSOR_HUMOR_COLAB_MIN_BALANCE=1.0      # minimum CU balance required to auto-provision
SENSOR_HUMOR_COLAB_MAX_RATE=            # optional max CU/hr rate ceiling

# general & Ollama settings
SENSOR_HUMOR_DEBUG=true                 # verbose prompt/response dumps
SENSOR_HUMOR_TIMEOUT_MS=30000           # call timeout in ms (default: 30000)
SENSOR_HUMOR_TEMPERATURE=0.55           # Ollama/Colab generation temperature, clamped 0.0-2.0
SENSOR_HUMOR_PROMPT_VERSION=1           # prompt set version (dry.v2 exemplar; v1 fallback)
SENSOR_HUMOR_PERSIST=false              # persist session to ~/.sensor-humor/session.json (0700/0600, 1 MiB cap, 24h expiry)
SENSOR_HUMOR_SESSION_DIR=               # override the session directory (default: ~/.sensor-humor)
SENSOR_HUMOR_MAX_RETRIES=1              # generation retries on bad output (0-3; default: 1)
SENSOR_HUMOR_GAG_MIN_DISTANCE=2         # turns before a planted running_gag is callback-eligible
SENSOR_HUMOR_GAG_MAX_FIRES=3            # times a running gag fires before it retires
SENSOR_HUMOR_FULL_TRACE=false           # debug_chain also captures full prompt/raw/parsed text
OLLAMA_HOST=http://127.0.0.1:11434     # Ollama API host (default: http://127.0.0.1:11434)
OLLAMA_API_KEY=                         # Bearer token for remote Ollama over https:// (refuses plain http:// off-loopback)

# voice integration (in voice-soundboard)
VOICE_SOUNDBOARD_ENGINE=piper           # or kokoro (default)
VOICE_SOUNDBOARD_PIPER_MODEL_DIR=/path/to/piper/models
```

## 可視性とデバッグ

- すべてのツール呼び出しは、送信されたプロンプト、生のOllamaレスポンス、解析された出力、セッションの更新をログに記録します。
- ボイス：デバッグログには、ムードごとに適用されるパイパーパラメーターが表示されます。
- すべてを表示するには、`SENSOR_HUMOR_DEBUG=true`を設定します。

## 品質に関する注意

- コメディの品質は、単一のモデルの調整ではなく、スケルトンベースのプロンプトエンジニアリングから生まれます。各ムードは、予測可能な形状を強制します。`scripts/ab-scorecard.ts`（SCORECARD.mdのテンプレート）を使用して、独自のモデル/ハードウェアでヒット率を測定します。
- プロンプトの安定性回帰ゲート（v1.2）：v1のムードプロンプトは**固定**されています（`tests/scorecard-frozen-prompts.test.ts`によって固定されており、変更するには、`v2`に引き上げ、その場で編集することはできません）。決定的な**形式 + 安全性**のゴールデンセットと統計が、`npm test`（バックエンドなし）で実行されます。`npm run scorecard`は、ライブの統計的ドリフトチェックを実行します。ムードごとのヒット率は、3値のPASS / FAIL / INCONCLUSIVEの判定とSPRTによる早期停止を備えたウィルソンの区間に基づいてゲート処理されます。これは、構造的なコンプライアンスと安全性を測定し、面白さ（自動化されたユーモアのスコアリングは信頼性が低い—最高のLLMと人間の相関関係は約0.2）は測定しません。
- 比喩/比較フィルター：ポストバリデーション正規表現 + 再試行、次に、リークが持続する場合、ムードに応じた安全なフォールバック。
- 言語コンプライアンスフィルター：コメディは英語であるため、ラテン文字以外の文字セットゲート（連続する外国語の単語のシーケンス**または**ラテン文字以外の文字の比率が高い—文字のみで計算）は、文字セットが切り替わった出力をフラグ付けします。たとえば、`qwen2.5:7b`が文の途中で中国語に切り替わるなどです。ポストバリデーション + 英語のみでの1回の再試行、次に、入力なしの英語フォールバックと`degraded_reason: language`（*コンプライアンス*の問題であり、`safety-filter`とは異なるため、安全フィルターのトリガー回数にはカウントされません）。検出のみ—アクセント付きのラテン語の借用語（`café`、`résumé`）、句読点、数字、絵文字は、これをトリガーしません。
- 攻撃的な言葉フィルター：決定的な用語リストの正規表現が、**すべての**コメディツール（キャッチフレーズを含む）に対して*最終的なゲート*として実行され、再試行のたびに再チェックされ、フォールバックが挿入される前に適用されます。検出パスは、最初に難読化を解除します—NFKC + ゼロ幅/双方向ストリップ + ホモグラフフォールド + 難読化された文字のフォールド + 単語内の区切り文字のストリップ + 結合マークのストリップ—これにより、一般的な回避策（ゼロ幅の挿入、キリル文字/ギリシャ文字に似た文字、全角文字、`r3tard`、`re-tard`、`retárd`）によって、侮辱的な言葉が単語の境界を越えて検出されないようにします。これは決定的な**下限**であり、安全ネットではありません。セキュリティと信頼を参照して、実際の制限を確認してください。
- 決定論的：JSONスキーマの強制、不良出力時の再試行、すべてのツールにわたるムードの継承の強制。
- ボイス：パイパーは、プロソディの分離（ムードごとの長さ/ノイズ/音量）を提供します。ココロのフォールバックは、速度のみです。
- 開発ツールサイドキックのみ。ユーモアは主観的なものです。必要に応じて、環境変数を使用してムードを無効にするか、プロンプトを調整します。

## セキュリティと信頼

- **デフォルトではローカル** — `127.0.0.1` 経由で HTTP を介して Ollama と通信します。 `SENSOR_HUMOR_PROVIDER=neon` を選択すると、Google の Interactions API (デフォルトは `store: false`) を介して `https://` で接続します。 `SENSOR_HUMOR_PROVIDER=colab` を選択すると、認証された Google Colab ランタイム内で `google-colab-cli` を介して実行されます。 `OLLAMA_HOST` を `OLLAMA_API_KEY` を使用してリモートサーバーに設定すると、**`https://` が強制**され、暗号化されていない非ループバック `http://` の場合は接続に失敗します (ただし、信頼できるプライベートトンネルに対して `SENSOR_HUMOR_ALLOW_INSECURE_HTTP=true` が明示的に設定されている場合は例外)。
- **ファイルシステム** — デフォルトでは使用しません。 `SENSOR_HUMOR_PERSIST=true` を使用すると、所有者のみがアクセスできる 1 つのファイル `~/.sensor-humor/session.json` (POSIX では `0700` ディレクトリ / `0600` ファイル、1 MiB の事前解析キャップ、`SENSOR_HUMOR_SESSION_DIR` を使用してディレクトリをオーバーライド) を読み書きします。このファイルには、セッションのコメディ状態のみが含まれ、認証情報は含まれません。24 時間後に自動的に期限切れになります。
- **機密情報** — デフォルトでは使用しません。 `OLLAMA_API_KEY`、`GEMINI_API_KEY`、および `GOOGLE_API_KEY` は、環境変数からのみ厳密に読み取られ、認証されたヘッダーを介してのみ送信され、ログに記録、保存、またはエコーバックされることはありません (`debug_status` はブール値の存在のみを報告します)。 `colab-runtime-proxy-token` JWT は、stderr の診断を行う前に削除されます。
- **間接的なプロンプトインジェクション境界** — MCP ツールの出力は、ホスト LLM のコンテキストウィンドウに流れ込みます。信頼できないサードパーティのテキスト (公開チャット、スクレイピングされた Web ページ、信頼できない問題のコメント) を `sensor-humor` 経由で、下流のセマンティックモデレーションなしで、特権のあるホストエージェントにルーティングしないでください。
- **テレメトリなし** — 収集または送信されるデータはありません。
- **デフォルトではセッション状態はメモリ内** — サーバープロセスが停止すると終了します。 `SENSOR_HUMOR_PERSIST` を使用して、ディスクへの永続化を有効にすることができます。
- **入力のサニタイズ** — ユーザーが提供したすべてのテキストは、プロンプトインジェクションの前に正規化およびサニタイズされます。Unicode NFKC フォールド、ゼロ幅/双方向/フォーマット文字の削除、一般的なホモグラフを ASCII にフォールド、改行の削除、制御文字の削除、長さの制限。
- **出力フィルタリング (決定的な下限 + 正直な上限)** — base64-stored の用語リスト正規表現が、すべてのコメディツールでターミナルセーフティゲートとして実行されます (各再試行後に再チェックされ、フォールバックの前に適用されます)。また、呼び出し元からの入力フォールバックは、禁止されたトークンをエコーバックするのではなく、静的で入力のない行に折りたたまれます。検出パスは最初に難読化を解除するため、一般的な回避策は効果がありません。ゼロ幅/双方向挿入、ホモグラフ (キリル文字/ギリシャ文字/全角文字)、leet speak (`r3tard`)、単語内の区切り文字 (`re-tard`、`r.e.t.a.r.d`)、および結合されたアクセント記号 (`retárd`)。不正なエントリは、ロード時に改ざんまたはレガシーの永続化されたセッションからも削除されます。**これを行わないこと:** これは決定的な用語リストフィルターであり、学習された分類器ではありません。リストにない/新しい侮辱のバリアント、1 文字のスペース (`r e t a r d`)、ASCII アート / 空間的な難読化、完全な Unicode の互換性のあるカバレッジ、またはセマンティック / ジェイルブレイククラスの攻撃に対しては防御しません。ローカル開発ユーモアツールのための、可能な限り最高の安全策として扱い、信頼できない公開入力に対するモデレーションの保証として扱わないでください。
- **ツールのエラー形式** — ランタイム/ツールのエラーは、スタジオの構造化エラー形式 (`{code, message, hint, retryable}`) を返します。*入力スキーマ* の検証エラー (無効な `mood` など) は、ハンドラーが実行される前に MCP SDK によってキャッチされ、SDK の標準の `InvalidParams` エラーとして表示されます。この形式ではありません。

## アーキテクチャ

```
Host LLM (Claude, etc.)
  | calls tool
  v
sensor-humor MCP server (TypeScript, stdio)
  | builds mood prompt + session state
  v
Ollama (`qwen2.5:7b` local) | Gemini 4 Neon (`gemini-4-neon`) | Google Colab GPU (`qwen2.5:14b`)
  | returns JSON (schema-enforced)
  v
sensor-humor validates -> updates session -> returns to host
  | host optionally calls
  v
mcp-voice-soundboard (Piper backend)
  | maps mood -> prosody preset
  v
Piper TTS (local ONNX) -> audio
```

## 開発

```bash
# build
npm run build

# watch & rebuild
npm run dev

# run tests
npm test

# run with debug
SENSOR_HUMOR_DEBUG=true npm start
```

## ライセンス

MIT

---

MCP Tool Shop によって作成されました <a href="https://mcp-tool-shop.github.io/"></a>
