<p align="center">
  <a href="README.ja.md">日本語</a> | <a href="README.md">English</a> | <a href="README.es.md">Español</a> | <a href="README.fr.md">Français</a> | <a href="README.hi.md">हिन्दी</a> | <a href="README.it.md">Italiano</a> | <a href="README.pt-BR.md">Português (BR)</a>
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

[![M8ven Score](https://m8ven.ai/badge/mcp/mcp-tool-shop-org/sensor-humor)](https://m8ven.ai/mcp/mcp-tool-shop-org/sensor-humor?s=readme)

一种 MCP 工具，为您的 LLM 提供一个持久的喜剧搭档：基于情绪的个性、感知会话的回复、持续的笑话、嘲讽、挖苦和口头禅——所有这些都通过 Piper TTS（控制语调）进行语音集成。

专为开发者设计：对代码质量问题的温和批评、平淡无奇的错误消息、构建失败时的混乱升级。绝不会覆盖主 LLM 的语气——一种独特的语音，在需要时会适时地加入。

## 功能

- **6 个已设定的角色（而不是简单的笑话模板）：**每个情绪都与一个 5 层角色语音配置文件（`Psyche`、`Theme`、`Rhetoric`、`Delivery`、`Stance`、`the_tell`）相关联，轮换修辞手法，并在整个编码会话中建立长期的关系。
- **感知规模的自主性和总导演指导：**`SENSOR_HUMOR_AUTONOMY`（`auto` 默认值）使本地 7B 模型在结构上得到引导，同时在 **Gemini 4 Neon** 和 **14B+ Colab GPU** 上解锁完整的角色自主性——此外，还可以在 `mood_set` 和 `sidekick_react` 上进行实时 `direction`。
- **3 种可插拔的推理后端（无需额外的 npm 依赖）：**
- **本地 Ollama（`ollama`，默认）：**在环回地址（`http://127.0.0.1:11434`）上运行 `qwen2.5:7b`。
- **Google Gemini 4 Neon（`neon`）：**插入 `GEMINI_API_KEY`（或 `GOOGLE_API_KEY`）以通过 Google 的 Interactions API（`store: false` 无状态隐私，`thinking_level: "low"` 快速的喜剧节奏）运行 `gemini-4-neon`。
- **Google Colab 计算单元（`colab`）：**在温暖的 GPU 虚拟机（`L4` 默认值，`T4`、`A100`、`G4`）上使用 `google-colab-cli` 消耗捆绑的 Google AI / Colab Pro CU，并具有 CU 余额/速率保护以及退出时自动销毁孤立 VM 的功能。
- **适应性语音和语调（`voice`）：**每个喜剧输出都会返回 Piper ONNX VITS 语调（`length_scale`、`noise_scale`、`noise_w_scale`、`volume`）、一个 `acting_cue`、预先设置的、在每次对话前暂停的 `spoken_text`，以及可选的 `voice_overrides`（`energy`、`sarcasm`、`chaos`）。
- **12 个工具，带有 4 个提示的 MCP `ToolAnnotations`：**`mood_set`/`mood_get`、`sidekick_react`、`comic_timing`、`roast`、`heckle`、`catchphrase_generate`/`catchphrase_callback`、`running_gag`、`debug_status`、`debug_chain`、`session_reset`。
- **确定性的安全性和可靠性下限：**JSON 模式强制执行、6 阶段同形异义词/leet 语言严格过滤器、明喻和语言一致性门控、断路器以及封闭的 `degraded_reason` 联合。

## 情绪

每个情绪都使用一个填空式骨架提示，迫使模型进入可预测、高质量的状态。

- **平淡**——冷静、简约、令人痛苦地显而易见（默认）。
- **嘲讽**——友好的尖锐批评，判决/诊断标签。
- **愤世嫉俗**——玩世不恭、安静而恶毒的现实主义（“当然：”、“不出所料：”）。
- **俏皮**——顽皮的戏弄（“哦，亲爱的”、“大胆的举动”）。
- **混乱**——先是合理的句子，然后是突然的荒谬转折（“据报道……”）。
- **Z 世代**——终极网络化、残酷的 Z 世代俚语（反应、嘲讽、大写字母、标签）。

所有情绪都通过 mcp-voice-soundboard 继承语音 + 语调（推荐使用 Piper）。

## 要求

- Node.js 22 或更高版本
- **一种推理后端：**
- **本地 Ollama（默认）：** 本地运行的 Ollama，并已拉取 `qwen2.5:7b`（`ollama pull qwen2.5:7b`），**或者**
- **Google Gemini API（`neon`）：** 使用 `GEMINI_API_KEY`（或 `GOOGLE_API_KEY`）进行 `gemini-4-neon`，**或者**
- **Google Colab 计算单元（`colab`）：** 使用可用的计算单元进行身份验证，方法为 `google-colab-cli`（在 Linux 上为 `uv tool install google-colab-cli`，在 Windows WSL 上为 macOS）
- 已安装并运行 mcp-voice-soundboard（推荐使用 Piper 后端，可选）
- @modelcontextprotocol/sdk

## 安装

```bash
npm install @mcptoolshop/sensor-humor
# or install a local dev checkout
npm install /path/to/sensor-humor
```

### Docker

在每次发布时，都会将容器镜像发布到 GHCR。sensor-humor 通过 stdio 传输 MCP，因此以交互方式运行它，并将其指向一个可访问的 Ollama：

```bash
docker run -i --rm -e OLLAMA_HOST=http://host.docker.internal:11434 \
  ghcr.io/mcp-tool-shop-org/sensor-humor:latest
```

### 配置您的 MCP 客户端

在客户端的 MCP 配置（`claude_desktop_config.json`、Cursor、VS Code 或 OpenCode）中，将 sensor-humor 注册为 stdio 服务器：

#### 选项 A：本地 Ollama（默认，零云端数据传输）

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

#### 选项 B：Gemini 4 Neon 助手（Google API）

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

#### 选项 C：Google Colab 计算单元（`google-colab-cli`）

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

服务器从这个 `env` 块（或启动它的 shell）读取其配置——它不会自动加载 `.env` 文件。有关所有支持的变量，请参阅 [`.env.example`](.env.example)。如果您已全局安装该软件包，请使用 `"command": "sensor-humor"`，无需 `args`。

## 快速入门

1. 启动 Ollama：

```bash
ollama pull qwen2.5:7b
```

2. 启动 sensor-humor MCP 服务器（stdio 传输）：

```bash
cd sensor-humor
SENSOR_HUMOR_DEBUG=true npm start
```

3. 启动 voice-soundboard（Piper 模式）：

```bash
cd ../mcp-voice-soundboard
VOICE_SOUNDBOARD_ENGINE=piper VOICE_SOUNDBOARD_PIPER_MODEL_DIR=/path/to/piper/models npm start
```

4. 在您的 MCP 客户端（Claude Code、Cursor 等）中：
- 添加这两个服务器
- 测试链：

```
mood_set(style: "roast")
roast(target: "800-line god function")
```

返回文本嘲讽。如果也配置了 [mcp-voice-soundboard](https://github.com/mcp-tool-shop-org/mcp-voice-soundboard)，则 `voice_speak(mood: "roast")` 会以适合当前情绪的 Piper 语调进行语音朗读。

## 工具

所有工具都继承当前会话中的情绪。

| 工具 | 签名 | 描述 |
|------|-----------|-------------|
| `mood_set` | `(style, direction?, autonomy?, voice_overrides?)` | 设置活动角色情绪（`dry`、`roast`、`chaotic`、`cheeky`、`cynic`、`zoomer`）、可选的总导演舞台指示、自主性级别和语音滑块。 |
| `mood_get` | `()` | 当前情绪、活动方向/自主性、关系阶段、笑话数量、`allowed_techniques` 和基线 `voice`。 |
| `sidekick_react` | `(moment, direction?, voice_overrides?)` | 对实时会话时刻的自主角色反应——返回口语 `line`、隐蔽 `subtext`、选择的 `device_used`、`delivery_beat` 和适应性 `voice`。 |
| `comic_timing` | `(text, technique?, voice_overrides?)` | 以喜剧风格重写（三段论、误导、升级、回调、低调、自动）+ `voice` 语调。 |
| `roast` | `(target, context?, technique?, voice_overrides?)` | 以当前情绪的语音进行友好的嘲讽，返回 1-5 严重程度 + `voice` 语调。可选的技术叠加必须对当前情绪有效。 |
| `heckle` | `(target, technique?, voice_overrides?)` | 简短的尖锐嘲讽 + `voice` 语调。可选的技术叠加，与当前情绪×技术矩阵相同的嘲讽。 |
| `catchphrase_generate` | `(context?)` | 创建可重用的片段（存储在会话中）+ `voice` 语调。 |
| `catchphrase_callback` | `()` | 重用最常用的口头禅（或为空）+ `voice` 语调。 |
| `running_gag` | `(setup, tag)` | 设置一个循环片段，供助手稍后回调（具有安全保护）。在 `SENSOR_HUMOR_GAG_MIN_DISTANCE` 次对话后，它会成为一个回调候选，并在 `SENSOR_HUMOR_GAG_MAX_FIRES` 次对话后停止使用。 |
| `debug_status` | `()` | 实时后端运行状况（Ollama、Gemini Neon 或 Colab CU）、角色配置文件/自主性/关系状态、回退/速率计数和会话状态。 |
| `debug_chain` | `(limit?)` | 最近 N 次的每次调用记录（工具、情绪、输入、提示指纹、重试次数、触发的验证器、延迟）——一次调用可以重构生成流水线。 |
| `session_reset` | `()` | 重置所有会话状态（情绪、方向、关系模式、笑话、片段、常用语、记录、回合计数器）。 |

**质量下降的输出（已键入、可机器处理）：**当某个工具无法返回真实的生成内容时，它会返回一段预先准备好的语音内容，并附加 `degraded: true` 和一个来自**封闭集合**的 `degraded_reason`，供调用代理可以穷举地进行分支处理：`safety-filter`（已替换掉一个冒犯性词语/比喻/元泄漏）；`language`（模型切换到非拉丁字母，并替换为一句英文——这是一种符合性下降，而不是安全性下降）；`connection`；`timeout`；`model-not-found`；`auth`；`rate-limit`；`server`；`http`；`json-parse`；`validation`；`exhausted`；`unknown`。真实的生成内容**不**包含 `degraded` 标志——其不存在是积极的信号。**所有**喜剧工具都包含此标志，包括 `catchphrase_callback`（已标记安全性替换的回忆，绝不会冒充真实的）。`roast`/`heckle` 也反映了当前的 `mood`；`catchphrase_generate` 返回 `is_fresh`（`true` = 刚刚生成，`false` = 重复使用了现有的会话常用语）。

调用 `debug_status` 以获取一次性健康检查结果：实时可用性（以及 `unreachable_reason`，如果不可用——`connection` 与 `auth` 与 `timeout`），已解析的模型/主机/超时，生成统计信息，包括 `fallback_calls`（后端）**和** `safety_filter_fires`（安全性阈值替换了多少行），以及 `prompt_fingerprint` + `active_prompt_key`，它们将*活动*提示文本 + 模型绑定在一起，以便输出漂移可以归因于提示与模型的变化——并且可以检测到静默的提示版本降级（请求的 v2 降级到 v1）。

## 情绪语调（Piper 语音）

每种情绪都映射到一种不同的 Piper 语音 + 语调配置：

| 情绪 | 语音 | length_scale | noise_scale | noise_w_scale | volume | 角色 |
|------|-------|-------------|-------------|---------------|--------|-----------|
| dry | en_GB-alan-medium | 1.15 | 0.3 | 0.3 | 0.9 | 平淡、疲惫、单调 |
| roast | en_US-ryan-high | 0.95 | 0.667 | 0.8 | 1.0 | 自信的讽刺 |
| chaotic | en_US-lessac-high | 0.88 | 0.8 | 0.9 | 1.1 | 新闻播报员播报胡说八道 |
| cheeky | en_GB-cori-high | 1.05 | 0.5 | 0.6 | 0.95 | 温暖、调皮、俏皮的眨眼 |
| cynic | en_GB-alan-medium | 1.25 | 0.2 | 0.2 | 0.8 | 冷漠、平淡、毫无惊喜 |
| zoomer | en_US-lessac-high | 0.90 | 0.85 | 0.9 | 1.15 | 快速、响亮、直播能量 |

## 环境变量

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

## 可观察性和调试

- 每次工具调用都会记录：发送的提示、原始 Ollama 响应、解析后的输出、会话更新
- 语音：调试日志显示应用于每种情绪的 Piper 参数
- 将 `SENSOR_HUMOR_DEBUG=true` 设置为查看所有内容

## 质量说明

- 喜剧质量来自于基于骨架的提示工程，而不是单个模型旋钮——每种情绪都会强制执行可预测的模式。使用 `scripts/ab-scorecard.ts`（SCORECARD.md 中的模板）在您自己的模型/硬件上测量命中率。
- 提示稳定性回归门控（v1.2）：v1 情绪提示是**冻结**的（由 `tests/scorecard-frozen-prompts.test.ts` 固定——要更改一个，请将其升级到 `v2`，切勿直接编辑）。一个确定性的**形式 + 安全性**黄金集合 + 统计数据在 `npm test` 中运行（没有后端）；`npm run scorecard` 运行实时统计漂移检查——每种情绪的命中率都受到威尔逊区间的限制，结果为三值：PASS / FAIL / INCONCLUSIVE，并采用 SPRT 提前停止。它测量结构一致性 + 安全性，**而不是**趣味性（自动幽默评分不可靠——最佳 LLM 与人类的相关性约为 0.2）。
- 比喻/比较过滤器：后验证正则表达式 + 重试，然后在泄漏持续存在时使用情绪语音的安全回退。
- 语言一致性过滤器：喜剧是英语，因此非拉丁字母门控（连续的外语单词**或**高非拉丁字母比例，仅计算字母）会标记代码切换的输出——例如，`qwen2.5:7b` 在一行中切换到中文。后验证 + 一次仅限英语的重试，然后使用 `degraded_reason: language` 进行无输入的英语回退（一种*符合性*下降，与 `safety-filter` 不同，因此它不会影响安全过滤器计数器）。仅检测——带重音的拉丁借词（`café`、`résumé`）、标点符号、数字和表情符号都不会触发它。
- 粗俗语言过滤器：一个确定性的术语列表正则表达式在**每个**喜剧工具（包括常用语）上运行，作为*终端门控*，并在每次重试后重新检查，并在应用任何回退之前应用。检测路径首先进行去混淆——NFKC + 零宽度/双向去除 + 同形字折叠 + 俚语折叠 + 词内分隔符去除 + 组合标记去除——因此，常见的规避方法（零宽度插入、西里尔/希腊字母相似物、全角字符、`r3tard`、`re-tard`、`retárd`）无法绕过单词边界。这是一个确定性的**下限**，而不是护栏——有关诚实的上限，请参阅“安全与信任”。
- 确定性：JSON 模式强制执行，在输出错误时重试，所有工具中都强制执行情绪继承。
- 语音：Piper 提供语调分离（每种情绪的长度/噪声/音量）；Kokoro 回退仅提供速度。
- 仅供开发工具使用。幽默是主观的；如果需要，可以通过环境变量禁用任何情绪或调整提示。

## 安全与信任

- **默认情况下为本地模式**——通过 HTTP 与 `127.0.0.1` 上的 Ollama 进行通信。选择 `SENSOR_HUMOR_PROVIDER=neon` 将通过 `https://` 连接到 Google 的 Interactions API（默认值为 `store: false`）；选择 `SENSOR_HUMOR_PROVIDER=colab` 将在您经过身份验证的 Google Colab 运行时中通过 `google-colab-cli` 运行；将 `OLLAMA_HOST` 指向具有 `OLLAMA_API_KEY` 的远程服务器，**强制执行 `https://`**，并且在未加密的非环回 `http://` 上失败（除非明确为受信任的专用隧道设置了 `SENSOR_HUMOR_ALLOW_INSECURE_HTTP=true`）。
- **文件系统**——默认情况下没有。使用 `SENSOR_HUMOR_PERSIST=true`，它将读取/写入一个受所有者限制的文件 `~/.sensor-humor/session.json`（POSIX 上的 `0700` 目录 / `0600` 文件，1 MiB 预解析能力，使用 `SENSOR_HUMOR_SESSION_DIR` 覆盖目录），其中仅包含您会话的喜剧状态——不包含任何凭据。24 小时后自动过期。
- **密钥**——默认情况下没有。`OLLAMA_API_KEY`、`GEMINI_API_KEY` 和 `GOOGLE_API_KEY` 仅从环境变量中读取，仅通过经过身份验证的标头发送，并且绝不会记录、持久保存或回显（`debug_status` 仅报告布尔值）；在 stderr 诊断之前，会清除 `colab-runtime-proxy-token` JWT。
- **间接提示注入边界**——MCP 工具的输出流向您的主机 LLM 的上下文窗口。请勿将不受信任的第三方文本（公共聊天、抓取的网页、不受信任的评论）通过 `sensor-humor` 路由到特权主机代理，而无需进行下游的语义审核。
- **无遥测**——不收集或发送任何数据。
- **默认情况下，会话状态存储在内存中**——当服务器进程停止时，会话状态会消失；使用 `SENSOR_HUMOR_PERSIST` 选择磁盘持久化。
- **输入清理**——在进行提示注入之前，所有用户提供的文本都会被规范化和清理：Unicode NFKC 折叠、删除零宽度/双向/格式字符、将常见的同形异义词折叠为 ASCII、删除换行符、删除控制字符、限制长度。
- **输出过滤（确定性下限 + 诚实的上限）**——一个 base64-stored 术语列表正则表达式在每个喜剧工具上运行，作为终端安全门（在每次重试后重新检查，并在任何回退之前应用），并且调用者输入的回退会折叠为静态的、不包含输入的行，而不是回显被禁止的令牌。检测路径首先进行去混淆，因此可以消除常见的规避方法：零宽度/双向插入、同形异义词（西里尔/希腊/全角）、leet 语言（`r3tard`）、词内分隔符（`re-tard`、`r.e.t.a.r.d`）和组合重音符号（`retárd`）。在加载时，还会从被篡改/遗留的持久会话中删除不干净的条目。**它不执行以下操作：**它是一个确定性的术语列表过滤器，而不是一个学习的分类器——它不能防御列表之外/新的侮辱性变体、单字母间距（`r e t a r d`）、ASCII 艺术/空间混淆、完整的 Unicode 混淆覆盖或语义/越狱类攻击。将其视为本地开发幽默工具的最佳尝试下限，而不是对不受信任的公共输入的审核保证。
- **工具错误形式**——运行时/工具错误返回工作室的结构化错误形式（`{code, message, hint, retryable}`）；请注意，*输入模式*验证错误（例如，无效的 `mood`）由 MCP SDK 在处理程序运行之前捕获，并显示为 SDK 的标准 `InvalidParams` 错误，而不是这种形式。

## 架构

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

## 开发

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

## 许可证

MIT

---

由 <a href="https://mcp-tool-shop.github.io/">MCP 工具店</a> 构建
