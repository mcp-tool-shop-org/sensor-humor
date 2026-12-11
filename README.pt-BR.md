<p align="center">
  <a href="README.ja.md">日本語</a> | <a href="README.zh.md">中文</a> | <a href="README.es.md">Español</a> | <a href="README.fr.md">Français</a> | <a href="README.hi.md">हिन्दी</a> | <a href="README.it.md">Italiano</a> | <a href="README.md">English</a>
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

[![M8ven Pontuação](https://m8ven.ai/badge/mcp/mcp-tool-shop-org/sensor-humor)](https://m8ven.ai/mcp/mcp-tool-shop-org/sensor-humor?s=readme)

Ferramenta MCP que oferece ao seu LLM um companheiro cômico persistente: personalidade baseada no humor, respostas adaptadas à sessão, piadas recorrentes, comentários sarcásticos, provocações e frases de efeito — tudo com integração de voz via Piper TTS (com controle da prosódia).

Criada para desenvolvedores: críticas suaves sobre problemas no código, mensagens de erro secas e diretas, escalada caótica em caso de falhas na compilação. Nunca substitui o tom do LLM principal — voz distinta que se manifesta quando solicitado.

## Recursos

- **6 personagens distintos (não apenas modelos de piadas):** cada humor está ligado a um Perfil de Voz de Personagem de 5 camadas (`Psyche`, `Theme`, `Rhetoric`, `Delivery`, `Stance`, `the_tell`), com dispositivos retóricos rotativos e construção de relacionamento ao longo de uma sessão de codificação.
- **Autonomia adaptada à escala e direção do "showrunner":** `SENSOR_HUMOR_AUTONOMY` (`auto` padrão) mantém os modelos locais de 7B estruturalmente guiados, ao mesmo tempo em que desbloqueia a autonomia total do personagem no **Gemini 4 Neon** e nas **GPUs Colab de 14B+** — além de `direction` ao vivo em `mood_set` e `sidekick_react`.
- **3 backends de inferência plugáveis (sem dependências extras do npm):**
- **Ollama local (`ollama`, padrão):** `qwen2.5:7b` em loopback (`http://127.0.0.1:11434`).
- **Google Gemini 4 Neon (`neon`):** basta inserir `GEMINI_API_KEY` (ou `GOOGLE_API_KEY`) para executar `gemini-4-neon` por meio da API de Interações do Google (`store: false`, privacidade sem estado, `thinking_level: "low"`, tempo de resposta rápido para piadas).
- **Unidades de Computação do Google Colab (`colab`):** utilize as Unidades de Computação do Google AI/Colab Pro incluídas em uma VM GPU ativa (`L4` padrão, `T4`, `A100`, `G4`) por meio de `google-colab-cli`, com proteções de saldo/taxa de CU e desligamento automático da VM "órfã" ao sair.
- **Voz e prosódia adaptáveis à fala (`voice`):** cada saída cômica retorna a prosódia Piper ONNX VITS (`length_scale`, `noise_scale`, `noise_w_scale`, `volume`), uma `acting_cue`, uma pausa pré-turno moldada `spoken_text` e uma `voice_overrides` opcional (`energy`, `sarcasm`, `chaos`).
- **12 ferramentas com MCP de 4 dicas `ToolAnnotations`:** `mood_set`/`mood_get`, `sidekick_react`, `comic_timing`, `roast`, `heckle`, `catchphrase_generate`/`catchphrase_callback`, `running_gag`, `debug_status`, `debug_chain`, `session_reset`.
- **Nível de segurança e confiabilidade determinístico:** aplicação do esquema JSON, filtro rigoroso de homoglifos/leetspeak em 6 etapas, mecanismos de conformidade de símiles e linguagem, disjuntor e uma união `degraded_reason` fechada.

## Humores

Cada humor usa um modelo de prompt de preenchimento que força o modelo a adotar uma forma previsível e de alta qualidade.

- **seco** — direto, minimalista, dolorosamente óbvio (padrão).
- **sarcástico** — comentários afetuosos e pontuais, rótulos de veredicto/diagnóstico.
- **cínico** — realismo taciturno e amargo ("Claro", "Previsivelmente:").
- **atrevido** — brincadeira divertida ("Oh, querida", "Atitude ousada").
- **caótico** — frase fundamentada, seguida de uma reviravolta absurda repentina ("Aparentemente...").
- **geração Z** — sarcasmo terminal da geração Z, sempre online (reação, comentário, TUDO EM MAIÚSCULAS, tag).

Todos os humores herdam voz e prosódia por meio do mcp-voice-soundboard (Piper recomendado).

## Requisitos

- Node.js 22+
- **Um backend de inferência:**
- **Ollama local (padrão):** Ollama em execução localmente com `qwen2.5:7b` baixado (`ollama pull qwen2.5:7b`), **ou**
- **API do Google Gemini (`neon`):** `GEMINI_API_KEY` (ou `GOOGLE_API_KEY`) para `gemini-4-neon`, **ou**
- **Unidades de Computação do Google Colab (`colab`):** `google-colab-cli` (`uv tool install google-colab-cli` no Linux, macOS ou Windows WSL) autenticado com as Unidades de Computação disponíveis.
- mcp-voice-soundboard instalado e em execução (backend Piper recomendado, opcional).
- @modelcontextprotocol/sdk

## Instalação

```bash
npm install @mcptoolshop/sensor-humor
# or install a local dev checkout
npm install /path/to/sensor-humor
```

### Docker

Uma imagem de contêiner é publicada no GHCR em cada lançamento. sensor-humor usa MCP por meio do stdio, portanto, execute-o interativamente e direcione-o para um Ollama acessível:

```bash
docker run -i --rm -e OLLAMA_HOST=http://host.docker.internal:11434 \
  ghcr.io/mcp-tool-shop-org/sensor-humor:latest
```

### Configure seu cliente MCP

Registre sensor-humor como um servidor stdio na configuração MCP do seu cliente (`claude_desktop_config.json`, Cursor, VS Code ou OpenCode):

#### Opção A: Ollama local (padrão, sem envio de dados para a nuvem)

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

#### Opção B: Companheiro Gemini 4 Neon (API do Google)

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

#### Opção C: Unidades de Computação do Google Colab (`google-colab-cli`)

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

O servidor lê sua configuração deste bloco `env` (ou do shell que o inicia) — ele **não** carrega automaticamente um arquivo `.env`. Consulte [`.env.example`](.env.example) para todas as variáveis suportadas. Se você instalou o pacote globalmente, use `"command": "sensor-humor"` sem `args`.

## Início Rápido

1. Inicie o Ollama:

```bash
ollama pull qwen2.5:7b
```

2. Inicie o servidor MCP sensor-humor (transporte stdio):

```bash
cd sensor-humor
SENSOR_HUMOR_DEBUG=true npm start
```

3. Inicie o voice-soundboard (modo Piper):

```bash
cd ../mcp-voice-soundboard
VOICE_SOUNDBOARD_ENGINE=piper VOICE_SOUNDBOARD_PIPER_MODEL_DIR=/path/to/piper/models npm start
```

4. No seu cliente MCP (Claude Code, Cursor, etc.):
- Adicione ambos os servidores.
- Teste a cadeia:

```
mood_set(style: "roast")
roast(target: "800-line god function")
```

Texto sarcástico retornado. Se o [mcp-voice-soundboard](https://github.com/mcp-tool-shop-org/mcp-voice-soundboard) também estiver configurado, `voice_speak(mood: "roast")` o pronuncia com a prosódia Piper apropriada para o humor.

## Ferramentas

Todas as ferramentas herdam o humor atual da sessão.

| Ferramenta | Assinatura | Descrição |
|------|-----------|-------------|
| `mood_set` | `(style, direction?, autonomy?, voice_overrides?)` | Defina o humor do personagem ativo (`dry`, `roast`, `chaotic`, `cheeky`, `cynic`, `zoomer`), direção de palco opcional do "showrunner", nível de autonomia e controles deslizantes de voz. |
| `mood_get` | `()` | Humor atual, direção/autonomia ativa, estágio de relacionamento, contagem de piadas, `allowed_techniques` e `voice` de referência. |
| `sidekick_react` | `(moment, direction?, voice_overrides?)` | Reação autônoma do personagem a um momento ao vivo da sessão — retorna `line` falado, `subtext` oculto, `device_used` escolhido, `delivery_beat` e `voice` adaptada à fala. |
| `comic_timing` | `(text, technique?, voice_overrides?)` | Reescreva com entrega cômica (regra de três, desvio de atenção, escalada, retorno, subestimação, automático) + `voice` prosódia. |
| `roast` | `(target, context?, technique?, voice_overrides?)` | Comentário afetuoso no humor da voz atual, retorna severidade de 1 a 5 + `voice` prosódia. A sobreposição de técnica opcional deve ser válida para o humor atual. |
| `heckle` | `(target, technique?, voice_overrides?)` | Comentário curto e pontual + `voice` prosódia. Sobreposição de técnica opcional, mesma matriz humor × técnica do comentário sarcástico. |
| `catchphrase_generate` | `(context?)` | Crie um trecho reutilizável (armazenado na sessão) + `voice` prosódia. |
| `catchphrase_callback` | `()` | Reutilize a frase de efeito mais usada (ou nula) + `voice` prosódia. |
| `running_gag` | `(setup, tag)` | Plante um trecho recorrente que o companheiro possa usar mais tarde (com proteção de segurança). Torna-se um candidato de retorno após `SENSOR_HUMOR_GAG_MIN_DISTANCE` turnos; é desativado após `SENSOR_HUMOR_GAG_MAX_FIRES`. |
| `debug_status` | `()` | Estado de integridade do backend ao vivo (Ollama, Gemini Neon ou Unidades de Computação do Colab), perfil/autonomia/estado de relacionamento do personagem, contagens de fallback/taxa e estado da sessão. |
| `debug_chain` | `(limit?)` | As últimas N traçagens por chamada (ferramenta, humor, entrada, impressão digital do prompt, tentativas, validadores ativados, latência) — uma única chamada reconstrói o pipeline de geração. |
| `session_reset` | `()` | Redefinir todo o estado da sessão (humor, direção, motivos de rapport, piadas, elementos, frases de efeito, traçagens, contador de turnos). |

**Saída degradada (digitada, com ramificação na máquina):** quando uma ferramenta não consegue retornar uma geração de modelo genuína, ela retorna uma frase pré-definida na voz do sistema, mais `degraded: true` e um `degraded_reason` de um **conjunto fechado**, no qual um agente consumidor pode ramificar-se exaustivamente: `safety-filter` (uma gíria/comparação/vazamento de metadados foi substituída) · `language` (o código do modelo mudou do alfabeto latino e uma frase em inglês foi substituída — uma degradação de conformidade, não de segurança) · `connection` · `timeout` · `model-not-found` · `auth` · `rate-limit` · `server` · `http` · `json-parse` · `validation` · `exhausted` · `unknown`. Uma geração genuína não contém **nenhuma** flag `degraded` — sua ausência é o sinal positivo. **Todas** as ferramentas de comédia possuem isso, incluindo `catchphrase_callback` (uma substituição de segurança é sinalizada, nunca apresentada como genuína). `roast`/`heckle` também ecoam o `mood` ativo; `catchphrase_generate` retorna `is_fresh` (`true` = recém-criada, `false` = uma frase de efeito de sessão existente reutilizada).

Chame `debug_status` para obter uma resposta de verificação em uma única chamada: alcance em tempo real (mais `unreachable_reason` quando inativo — `connection` vs `auth` vs `timeout`), o modelo/host/tempo limite resolvido, estatísticas de geração, incluindo tanto `fallback_calls` (backend) **quanto** `safety_filter_fires` (com que frequência o limite de segurança substituiu uma frase) e um `prompt_fingerprint` + `active_prompt_key` que vinculam o texto do prompt *ativo* + modelo, para que o desvio na saída possa ser atribuído a uma mudança no prompt em relação ao modelo — e uma redução silenciosa da versão do prompt (um v2 solicitado que regrediu para v1) é visível.

## Prosódia do humor (voz Piper)

Cada humor é mapeado para uma voz Piper + configuração de prosódia distinta:

| Humor | Voz | length_scale | noise_scale | noise_w_scale | volume | Personagem |
|------|-------|-------------|-------------|---------------|--------|-----------|
| dry | en_GB-alan-medium | 1.15 | 0.3 | 0.3 | 0.9 | Plano, cansado, metronômico |
| roast | en_US-ryan-high | 0.95 | 0.667 | 0.8 | 1.0 | Sarcasmo confiante |
| caótico | en_US-lessac-high | 0.88 | 0.8 | 0.9 | 1.1 | Apresentador de notícias transmitindo absurdos |
| atrevido | en_GB-cori-high | 1.05 | 0.5 | 0.6 | 0.95 | Quente, provocador, piscadela brincalhona |
| cínico | en_GB-alan-medium | 1.25 | 0.2 | 0.2 | 0.8 | Frio, plano, sem surpresas |
| zoomer | en_US-lessac-high | 0.90 | 0.85 | 0.9 | 1.15 | Rápido, alto, energia de streamer |

## Variáveis de ambiente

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

## Observabilidade e depuração

- Cada chamada de ferramenta registra: prompt enviado, resposta bruta do Ollama, saída analisada, atualização da sessão
- Voz: os logs de depuração mostram os parâmetros do Piper aplicados por humor
- Defina `SENSOR_HUMOR_DEBUG=true` para ver tudo

## Notas de qualidade

- A qualidade da comédia vem da engenharia de prompts baseada em esqueletos, não de um único ajuste de modelo — cada humor força uma forma previsível. Meça a taxa de acerto em seu próprio modelo/hardware com `scripts/ab-scorecard.ts` (modelo em SCORECARD.md)
- Barreira de regressão da estabilidade do prompt (v1.2): os prompts de humor v1 são **congelados** (fixados por `tests/scorecard-frozen-prompts.test.ts` — para alterar um, aumente para `v2`, nunca edite no local). Um conjunto dourado **determinístico** de forma + segurança + estatísticas é executado em `npm test` (sem backend); `npm run scorecard` executa a verificação estatística de desvio em tempo real — a taxa de acerto por humor é limitada em um intervalo de Wilson com um veredicto de três valores: PASS / FAIL / INCONCLUSIVE e parada antecipada SPRT. Ele mede a conformidade estrutural + segurança, **não** o humor (a pontuação automatizada do humor é pouco confiável — a melhor correlação LLM vs. humano ≈ 0,2)
- Filtro de comparação/metáfora: regex de pós-validação + nova tentativa e, em seguida, uma alternativa de segurança com voz de humor, se o vazamento persistir
- Filtro de conformidade de idioma: a comédia é em inglês, portanto, uma barreira não latina (uma sequência contínua de palavras estrangeiras **ou** uma alta proporção de letras não latinas, calculada apenas sobre as letras) sinaliza a saída com mudança de código — por exemplo, `qwen2.5:7b` deslizando para o chinês no meio da frase. Pós-validação + uma nova tentativa apenas em inglês e, em seguida, uma alternativa em inglês sem entrada com `degraded_reason: language` (uma degradação de *conformidade*, distinta de `safety-filter`, portanto, não conta para o contador de ativação do filtro de segurança). Apenas detecção — palavras emprestadas latinas acentuadas (`café`, `résumé`), pontuação, dígitos e emojis nunca a acionam
- Filtro de linguagem agressiva: uma regex determinística de lista de termos é executada como um *portão terminal* em **todas** as ferramentas de comédia (incluindo frases de efeito), verificada novamente após cada nova tentativa e aplicada antes que qualquer alternativa seja interpolada. O caminho de detecção primeiro desofusca — NFKC + remoção de largura zero/bidi + dobra de homoglifos + dobra de leetspeak + remoção de separador intra-palavra + remoção de marca de combinação — para que as evasões comuns (inserção de largura zero, semelhantes cirílicos/gregos, largura total, `r3tard`, `re-tard`, `retárd`) não consigam passar uma gíria pela fronteira da palavra. Este é um **limite** determinístico, não uma proteção — consulte Segurança e confiança para o limite honesto
- Determinístico: aplicação do esquema JSON, nova tentativa em caso de saída ruim, herança de humor aplicada em todas as ferramentas
- Voz: Piper oferece separação de prosódia (comprimento/ruído/volume por humor); Kokoro fallback é apenas de velocidade
- Apenas um ajudante de ferramenta de desenvolvimento. O humor é subjetivo; desative qualquer humor por meio de variáveis de ambiente ou ajuste os prompts, se necessário.

## Segurança e confiança

- **Local por padrão** — comunica com o Ollama em `127.0.0.1` via HTTP. Ao optar por `SENSOR_HUMOR_PROVIDER=neon`, a conexão é estabelecida através de `https://` para a API de Interações do Google (`store: false` por padrão); ao optar por `SENSOR_HUMOR_PROVIDER=colab`, a execução ocorre dentro do seu ambiente Google Colab autenticado via `google-colab-cli`; ao direcionar `OLLAMA_HOST` para um servidor remoto com `OLLAMA_API_KEY`, **impõe `https://`** e falha ao detectar conexões não criptografadas e não locais `http://` (a menos que `SENSOR_HUMOR_ALLOW_INSECURE_HTTP=true` seja explicitamente definido para um túnel privado confiável).
- **Sistema de arquivos** — nenhum por padrão. Com `SENSOR_HUMOR_PERSIST=true`, ele lê/grava um único arquivo com restrições de proprietário, `~/.sensor-humor/session.json` (diretório `0700` / arquivo `0600` no POSIX, 1 capacidade de pré-análise MiB, substitui o diretório com `SENSOR_HUMOR_SESSION_DIR`), contendo apenas o estado de "comédia" da sua sessão — sem credenciais. Expira automaticamente após 24 horas.
- **Segredos** — nenhum por padrão. `OLLAMA_API_KEY`, `GEMINI_API_KEY` e `GOOGLE_API_KEY` são lidos estritamente de variáveis de ambiente, enviados apenas através de cabeçalhos autenticados e nunca registrados, persistidos ou exibidos (`debug_status` relata apenas a presença booleana); os JWTs `colab-runtime-proxy-token` são removidos antes dos diagnósticos em stderr.
- **Barreira indireta contra injeção de prompts** — as saídas da ferramenta MCP são direcionadas para a janela de contexto do seu LLM host. **Não** direcione texto não confiável de terceiros (chat público, páginas da web coletadas, comentários de problemas não confiáveis) através de `sensor-humor` para um agente host privilegiado sem moderação semântica subsequente.
- **Sem telemetria** — nada é coletado ou enviado.
- **O estado da sessão está na memória por padrão** — termina quando o processo do servidor é interrompido; opte pela persistência em disco com `SENSOR_HUMOR_PERSIST`.
- **Sanitização de entrada** — todo o texto fornecido pelo usuário é normalizado e higienizado antes da injeção de prompt: normalização Unicode NFKC, caracteres de largura zero/bidirecionais/formatação removidos, homoglifos comuns convertidos para ASCII, quebras de linha removidas, caracteres de controle removidos, comprimento limitado.
- **Filtragem de saída (limite determinístico + limite superior honesto)** — uma expressão regular de lista de termos base64-stored é executada como uma barreira de segurança terminal em cada ferramenta de "comédia" (verificada novamente após cada tentativa, aplicada antes de qualquer alternativa), e uma alternativa de entrada do chamador é reduzida a uma linha estática e sem entrada, em vez de exibir um token proibido. O caminho de detecção primeiro remove a ofuscação, para que as técnicas de evasão comuns sejam derrotadas: inserção de largura zero/bidirecional, homoglifos (cirílico/grego/largura total), leetspeak (`r3tard`), separadores intra-palavra (`re-tard`, `r.e.t.a.r.d`) e diacríticos combinados (`retárd`). Entradas "sujas" também são removidas de uma sessão persistida adulterada/legada durante o carregamento. **O que NÃO faz:** é um filtro determinístico de lista de termos, não um classificador aprendido — não se defende contra variantes de insultos fora da lista/novas, espaçamento de uma letra (`r e t a r d`), arte ASCII / ofuscação espacial, cobertura total de caracteres Unicode confusos ou ataques semânticos/de "jailbreak". Considere-o como um limite de esforço máximo para uma ferramenta de humor local, e não como uma garantia de moderação para entrada pública não confiável.
- **Formato de erro da ferramenta** — erros de tempo de execução/ferramenta retornam o formato de erro estruturado do estúdio (`{code, message, hint, retryable}`); observe que os erros de validação de *esquema de entrada* (por exemplo, um `mood` inválido) são detectados pelo SDK MCP antes que o manipulador seja executado e aparecem como o erro padrão `InvalidParams` do SDK, e não este formato.

## Arquitetura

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

## Desenvolvimento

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

## Licença

MIT

---

Criado por <a href="https://mcp-tool-shop.github.io/">MCP Tool Shop</a>
