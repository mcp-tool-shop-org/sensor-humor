<p align="center">
  <a href="README.ja.md">日本語</a> | <a href="README.zh.md">中文</a> | <a href="README.md">English</a> | <a href="README.fr.md">Français</a> | <a href="README.hi.md">हिन्दी</a> | <a href="README.it.md">Italiano</a> | <a href="README.pt-BR.md">Português (BR)</a>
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

[![M8ven Puntuación](https://m8ven.ai/badge/mcp/mcp-tool-shop-org/sensor-humor)](https://m8ven.ai/mcp/mcp-tool-shop-org/sensor-humor?s=readme)

Herramienta MCP que le da a tu LLM un compañero cómico persistente: personalidad basada en el estado de ánimo, respuestas basadas en la sesión, chistes recurrentes, burlas, comentarios sarcásticos y frases memorables, todo con integración de voz a través de Piper TTS (con control de la prosodia).

Diseñada para desarrolladores: comentarios sutiles sobre problemas en el código, mensajes de error secos y lacónicos, escalada caótica en caso de fallos en la compilación. Nunca sobrescribe el tono del LLM principal: una voz distinta que interviene cuando se le llama.

## Características

- **6 personajes definidos (no solo plantillas de chistes):** cada estado de ánimo está vinculado a un Perfil de Voz de Personaje de 5 capas (`Psyche`, `Theme`, `Rhetoric`, `Delivery`, `Stance`, `the_tell`), con dispositivos retóricos rotativos y construcción de una relación a largo plazo a lo largo de una sesión de codificación.
- **Autonomía consciente de la escala y dirección del "showrunner":** `SENSOR_HUMOR_AUTONOMY` (`auto` por defecto) mantiene los modelos locales de 7B estructuralmente guiados, al tiempo que desbloquea la autonomía total del personaje en **Gemini 4 Neon** y **GPU de Colab de 14B+**; además, ofrece `direction` en vivo en `mood_set` y `sidekick_react`.
- **3 backends de inferencia conectables (sin dependencias npm adicionales):**
- **Ollama local (`ollama`, por defecto):** `qwen2.5:7b` en bucle (`http://127.0.0.1:11434`).
- **Google Gemini 4 Neon (`neon`):** se puede integrar `GEMINI_API_KEY` (o `GOOGLE_API_KEY`) para ejecutar `gemini-4-neon` a través de la API de Interacciones de Google (`store: false`, privacidad sin estado, `thinking_level: "low"`, sincronización cómica rápida).
- **Unidades de computación de Google Colab (`colab`):** utiliza las unidades de Google AI/Colab Pro incluidas en una máquina virtual con GPU activa (`L4` por defecto, `T4`, `A100`, `G4`) a través de `google-colab-cli`, con protección del saldo/tasa de las unidades y cierre automático de la máquina virtual huérfana al salir.
- **Voz y prosodia adaptativas a la expresión (`voice`):** cada resultado cómico devuelve la prosodia Piper ONNX VITS (`length_scale`, `noise_scale`, `noise_w_scale`, `volume`), una `acting_cue`, una pausa predeterminada al inicio de cada turno `spoken_text` y una `voice_overrides` opcional (`energy`, `sarcasm`, `chaos`).
- **12 herramientas con MCP de 4 pistas (`ToolAnnotations`):** `mood_set`/`mood_get`, `sidekick_react`, `comic_timing`, `roast`, `heckle`, `catchphrase_generate`/`catchphrase_callback`, `running_gag`, `debug_status`, `debug_chain`, `session_reset`.
- **Nivel de seguridad y fiabilidad determinista:** aplicación del esquema JSON, filtro estricto de homoglifos/leetspeak de 6 etapas, puertas de similitud y conformidad lingüística, interruptor de circuito y una unión `degraded_reason` cerrada.

## Estados de ánimo

Cada estado de ánimo utiliza una plantilla de prompt de "rellenar los espacios en blanco" que obliga al modelo a adoptar una forma predecible y de alta calidad.

- **seco:** lacónico, minimalista, dolorosamente obvio (por defecto).
- **burlón:** burlas afectuosas y directas, etiquetas de veredicto/diagnóstico.
- **cínico:** realismo taciturno y despiadado ("Por supuesto:", "Predeciblemente:").
- **travieso:** travesuras juguetonas ("Oh, cariño", "Movimiento audaz").
- **caótico:** frase con sentido común, seguida de un giro absurdo repentino ("Según se informa...").
- **generación Z:** sarcasmo terminal de la generación Z, siempre conectada (reacción, comentario, MAYÚSCULAS, etiqueta).

Todos los estados de ánimo heredan la voz y la prosodia a través de mcp-voice-soundboard (se recomienda Piper).

## Requisitos

- Node.js 22+
- **Un backend de inferencia:**
- **Ollama local (por defecto):** Ollama en ejecución localmente con `qwen2.5:7b` descargado (`ollama pull qwen2.5:7b`), **o**
- **API de Google Gemini (`neon`):** `GEMINI_API_KEY` (o `GOOGLE_API_KEY`) para `gemini-4-neon`, **o**
- **Unidades de computación de Google Colab (`colab`):** `google-colab-cli` (`uv tool install google-colab-cli` en Linux, macOS o Windows WSL) autenticado con las unidades de computación disponibles.
- mcp-voice-soundboard instalado y en ejecución (se recomienda el backend de Piper, opcional).
- @modelcontextprotocol/sdk

## Instalación

```bash
npm install @mcptoolshop/sensor-humor
# or install a local dev checkout
npm install /path/to/sensor-humor
```

### Docker

Se publica una imagen de contenedor en GHCR en cada versión. sensor-humor utiliza MCP a través de stdio, por lo que ejecútalo de forma interactiva y apúntalo a un Ollama accesible:

```bash
docker run -i --rm -e OLLAMA_HOST=http://host.docker.internal:11434 \
  ghcr.io/mcp-tool-shop-org/sensor-humor:latest
```

### Configura tu cliente MCP

Registra sensor-humor como un servidor stdio en la configuración de MCP de tu cliente (`claude_desktop_config.json`, Cursor, VS Code o OpenCode):

#### Opción A: Ollama local (por defecto, sin transferencia de datos a la nube)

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

#### Opción B: Compañero Gemini 4 Neon (API de Google)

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

#### Opción C: Unidades de computación de Google Colab (`google-colab-cli`)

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

El servidor lee su configuración de este bloque `env` (o del shell que lo inicia); **no** carga automáticamente un archivo `.env`. Consulta [`.env.example`](.env.example) para ver todas las variables admitidas. Si instalaste el paquete globalmente, utiliza `"command": "sensor-humor"` sin `args`.

## Inicio rápido

1. Inicia Ollama:

```bash
ollama pull qwen2.5:7b
```

2. Inicia el servidor MCP de sensor-humor (transporte stdio):

```bash
cd sensor-humor
SENSOR_HUMOR_DEBUG=true npm start
```

3. Inicia voice-soundboard (modo Piper):

```bash
cd ../mcp-voice-soundboard
VOICE_SOUNDBOARD_ENGINE=piper VOICE_SOUNDBOARD_PIPER_MODEL_DIR=/path/to/piper/models npm start
```

4. En tu cliente MCP (Claude Code, Cursor, etc.):
- Agrega ambos servidores.
- Prueba la cadena:

```
mood_set(style: "roast")
roast(target: "800-line god function")
```

Se devolvió un comentario sarcástico. Si [mcp-voice-soundboard](https://github.com/mcp-tool-shop-org/mcp-voice-soundboard) también está configurado, `voice_speak(mood: "roast")` lo dice con la prosodia Piper adecuada para el estado de ánimo.

## Herramientas

Todas las herramientas heredan el estado de ánimo actual de la sesión.

| Herramienta | Firma | Descripción |
|------|-----------|-------------|
| `mood_set` | `(style, direction?, autonomy?, voice_overrides?)` | Establece el estado de ánimo del personaje activo (`dry`, `roast`, `chaotic`, `cheeky`, `cynic`, `zoomer`), dirección escénica opcional del "showrunner", nivel de autonomía y controles deslizantes de voz. |
| `mood_get` | `()` | Estado de ánimo actual, dirección/autonomía activa, etapa de relación, recuento de chistes, `allowed_techniques` y `voice` de referencia. |
| `sidekick_react` | `(moment, direction?, voice_overrides?)` | Reacción autónoma del personaje a un momento en vivo de la sesión; devuelve la expresión hablada `line`, la información oculta `subtext`, la elección `device_used`, la `delivery_beat` y la expresión adaptada a la expresión `voice`. |
| `comic_timing` | `(text, technique?, voice_overrides?)` | Reescribe con una expresión cómica (regla de tres, desvío de la atención, escalada, referencia, subestimación, automático) + `voice` prosodia. |
| `roast` | `(target, context?, technique?, voice_overrides?)` | Burlas afectuosas con la voz del estado de ánimo actual; devuelve la gravedad de 1 a 5 + `voice` prosodia. La superposición de técnica opcional debe ser válida para el estado de ánimo actual. |
| `heckle` | `(target, technique?, voice_overrides?)` | Comentario breve y directo + `voice` prosodia. Superposición de técnica opcional, la misma matriz de estado de ánimo × técnica que la burla. |
| `catchphrase_generate` | `(context?)` | Crea un fragmento reutilizable (almacenado en la sesión) + `voice` prosodia. |
| `catchphrase_callback` | `()` | Reutiliza la frase más utilizada (o nula) + `voice` prosodia. |
| `running_gag` | `(setup, tag)` | Planta un chiste recurrente que el compañero puede recordar más adelante (con protección de seguridad). Se convierte en un candidato para la referencia después de `SENSOR_HUMOR_GAG_MIN_DISTANCE` turnos; se retira después de `SENSOR_HUMOR_GAG_MAX_FIRES`. |
| `debug_status` | `()` | Estado del backend en vivo (Ollama, Gemini Neon o unidades de Colab), estado del perfil/autonomía/relación del personaje, recuentos de reserva/tasa y estado de la sesión. |
| `debug_chain` | `(limit?)` | Las últimas N trazas por llamada (herramienta, estado de ánimo, entrada, huella del mensaje, reintentos, validadores activados, latencia) — una sola llamada reconstruye la cadena de generación. |
| `session_reset` | `()` | Restablecer todo el estado de la sesión (estado de ánimo, dirección, motivos de conexión, chistes, elementos, frases hechas, trazas, contador de turnos). |

**Salida degradada (escrita, con ramificación de máquina):** cuando una herramienta no puede devolver una generación de modelo genuina, devuelve una línea predefinida en la voz, más `degraded: true` y un `degraded_reason` de un **conjunto cerrado**, sobre el cual un agente consumidor puede ramificarse exhaustivamente: `safety-filter` (se sustituyó una injuria/símil/fuga de metadatos) · `language` (el código del modelo cambió de la escritura latina y se sustituyó por una línea en inglés — una degradación de conformidad, no de seguridad) · `connection` · `timeout` · `model-not-found` · `auth` · `rate-limit` · `server` · `http` · `json-parse` · `validation` · `exhausted` · `unknown`. Una generación genuina no lleva **ninguna** marca `degraded`; su ausencia es la señal positiva. **Todas** las herramientas de comedia llevan esto, incluida `catchphrase_callback` (se marca una recuperación sustituida por motivos de seguridad, nunca se presenta como genuina). `roast`/`heckle` también reflejan el `mood` activo; `catchphrase_generate` devuelve `is_fresh` (`true` = recién creado, `false` = una frase hecha de la sesión existente reutilizada).

Llame a `debug_status` para obtener una respuesta de estado en una sola llamada: disponibilidad en vivo (más `unreachable_reason` cuando está inactivo — `connection` frente a `auth` frente a `timeout`), el modelo/host/tiempo de espera resuelto, estadísticas de generación que incluyen tanto `fallback_calls` (backend) **como** `safety_filter_fires` (con qué frecuencia el límite de seguridad sustituyó una línea) y un `prompt_fingerprint` + `active_prompt_key` que vinculan el texto del mensaje + modelo *activo* para que la desviación de la salida se pueda atribuir a un cambio entre el mensaje y el modelo, y una reducción silenciosa de la versión del mensaje (una solicitud v2 que retrocedió a v1) es visible.

## Prosodia del estado de ánimo (Voz de Piper)

Cada estado de ánimo se asigna a una voz y configuración de prosodia distintas de Piper:

| Estado de ánimo | Voz | length_scale | noise_scale | noise_w_scale | volumen | Personaje |
|------|-------|-------------|-------------|---------------|--------|-----------|
| dry | en_GB-alan-medium | 1.15 | 0.3 | 0.3 | 0.9 | Plano, cansado, metronómico |
| roast | en_US-ryan-high | 0.95 | 0.667 | 0.8 | 1.0 | Sarcasmo seguro |
| caótico | en_US-lessac-high | 0.88 | 0.8 | 0.9 | 1.1 | Presentador de noticias que dice tonterías |
| descarado | en_GB-cori-high | 1.05 | 0.5 | 0.6 | 0.95 | Cálido, juguetón, guiño |
| cínico | en_GB-alan-medium | 1.25 | 0.2 | 0.2 | 0.8 | Frío, plano, sin sorpresa |
| zoomer | en_US-lessac-high | 0.90 | 0.85 | 0.9 | 1.15 | Rápido, fuerte, energía de streamer |

## Variables de entorno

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

## Observabilidad y depuración

- Cada llamada a la herramienta registra: mensaje enviado, respuesta bruta de Ollama, salida analizada, actualización de la sesión.
- Voz: los registros de depuración muestran los parámetros de Piper aplicados por estado de ánimo.
- Establezca `SENSOR_HUMOR_DEBUG=true` para ver todo.

## Notas de calidad

- La calidad de la comedia proviene de la ingeniería de mensajes basada en esqueletos, no de un solo ajuste del modelo; cada estado de ánimo fuerza una forma predecible. Mida la tasa de éxito en su propio modelo/hardware con `scripts/ab-scorecard.ts` (plantilla en SCORECARD.md).
- Puerta de regresión de la estabilidad del mensaje (v1.2): los mensajes del estado de ánimo v1 están **congelados** (fijados por `tests/scorecard-frozen-prompts.test.ts`; para cambiar uno, aumente a `v2`, nunca edite en el lugar). Un conjunto dorado **determinista de forma + seguridad** + estadísticas se ejecuta en `npm test` (sin backend); `npm run scorecard` ejecuta la comprobación de desviación estadística en vivo: la tasa de éxito por estado de ánimo se basa en un intervalo de Wilson con un veredicto de tres valores: APROBADO / FALLIDO / INCONCLUSIVO y detención temprana SPRT. Mide la conformidad estructural + seguridad, **no** la diversión (la puntuación automatizada del humor no es fiable; la mejor correlación LLM frente a humano ≈ 0,2).
- Filtro de símil/comparación: regex de post-validación + reintento, luego una alternativa segura con voz de estado de ánimo si persiste una fuga.
- Filtro de conformidad del idioma: la comedia es en inglés, por lo que una puerta de entrada que no sea de escritura latina (una secuencia continua de palabras extranjeras **o** una alta proporción de letras que no son latinas, calculada solo sobre las letras) marca la salida con cambio de código; por ejemplo, `qwen2.5:7b` que se introduce en chino a mitad de la línea. Post-validación + un reintento solo en inglés, luego una alternativa en inglés sin entrada con `degraded_reason: language` (una degradación de *conformidad*, distinta de `safety-filter`, por lo que no se contabiliza en el contador de activación del filtro de seguridad). Solo detección: las palabras prestadas latinas acentuadas (`café`, `résumé`), la puntuación, los dígitos y los emojis nunca lo activan.
- Filtro de lenguaje agresivo: un regex determinista de lista de términos se ejecuta como una *puerta terminal* en **cada** herramienta de comedia (incluidas las frases hechas), se vuelve a comprobar después de cada reintento y se aplica antes de que se inserte cualquier alternativa. La ruta de detección primero desofusca: NFKC + eliminación de espacios de ancho cero/bidireccionales + plegado de homoglifos + plegado de leetspeak + eliminación de separadores intra-palabra + eliminación de marcas de combinación, para que las evasiones comunes (inserción de ancho cero, similares cirílicos/griegos, ancho completo, `r3tard`, `re-tard`, `retárd`) no puedan pasar una injuria por el límite de la palabra. Este es un **límite** determinista, no una barandilla; consulte Seguridad y confianza para conocer el límite real.
- Determinista: aplicación del esquema JSON, reintento en caso de salida incorrecta, aplicación de la herencia del estado de ánimo en todas las herramientas.
- Voz: Piper proporciona separación de prosodia (longitud/ruido/volumen por estado de ánimo); Kokoro fallback es solo de velocidad.
- Solo herramienta de desarrollo. El humor es subjetivo; desactive cualquier estado de ánimo a través del entorno o ajuste los mensajes si es necesario.

## Seguridad y confianza

- **Local por defecto:** se comunica con Ollama en `127.0.0.1` a través de HTTP. Optar por `SENSOR_HUMOR_PROVIDER=neon` establece la conexión a través de `https://` con la API de Interacciones de Google (`store: false` por defecto); optar por `SENSOR_HUMOR_PROVIDER=colab` ejecuta el proceso dentro de su entorno de Google Colab autenticado a través de `google-colab-cli`; apuntar `OLLAMA_HOST` a un servidor remoto con `OLLAMA_API_KEY` **impone `https://`** y falla de forma segura en caso de `http://` no cifrado y que no sea de bucle cerrado (a menos que `SENSOR_HUMOR_ALLOW_INSECURE_HTTP=true` se establezca explícitamente para un túnel privado de confianza).
- **Sistema de archivos:** ninguno por defecto. Con `SENSOR_HUMOR_PERSIST=true`, lee/escribe un archivo restringido al propietario, `~/.sensor-humor/session.json` (directorio `0700` / archivo `0600` en POSIX, 1 capacidad de preprocesamiento MiB, anula el directorio con `SENSOR_HUMOR_SESSION_DIR`), que contiene solo el estado de la sesión de humor, sin credenciales. Expira automáticamente después de 24 horas.
- **Secretos:** ninguno por defecto. `OLLAMA_API_KEY`, `GEMINI_API_KEY` y `GOOGLE_API_KEY` se leen estrictamente de las variables de entorno, se envían solo a través de encabezados autenticados y nunca se registran, persisten ni se muestran (`debug_status` solo informa sobre la presencia booleana); los JWT de `colab-runtime-proxy-token` se eliminan antes de los diagnósticos de stderr.
- **Límite indirecto de inyección de indicaciones:** la salida de la herramienta MCP fluye hacia la ventana de contexto de su LLM host. **No** dirija texto no confiable de terceros (chat público, páginas web extraídas, comentarios de problemas no confiables) a través de `sensor-humor` hacia un agente host privilegiado sin una moderación semántica posterior.
- **Sin telemetría:** no se recopila ni se envía nada.
- **El estado de la sesión se almacena en la memoria por defecto:** se detiene cuando se detiene el proceso del servidor; opte por la persistencia en el disco con `SENSOR_HUMOR_PERSIST`.
- **Sanitización de la entrada:** todo el texto proporcionado por el usuario se normaliza y se limpia antes de la inyección de indicaciones: Unicode NFKC, se eliminan los caracteres de ancho cero/bidireccionales/formato, los homoglifos comunes se reducen a ASCII, se eliminan los saltos de línea, se eliminan los caracteres de control, se limita la longitud.
- **Filtrado de salida (límite determinista + límite superior honesto):** una expresión regular de lista de términos base64-stored se ejecuta como una puerta de seguridad terminal en cada herramienta de humor (se vuelve a verificar después de cada reintento, se aplica antes de cualquier alternativa), y una alternativa de entrada del llamador se reduce a una línea estática y sin entrada en lugar de mostrar un token prohibido. La ruta de detección primero elimina la ofuscación, por lo que se evitan las técnicas comunes: inserción de ancho cero/bidireccional, homoglifos (cirílico/griego/ancho completo), leetspeak (`r3tard`), separadores intra-palabra (`re-tard`, `r.e.t.a.r.d`) y diacríticos combinados (`retárd`). Las entradas incorrectas también se eliminan de una sesión persistente manipulada o heredada al cargar. **Lo que NO hace:** es un filtro determinista de lista de términos, no un clasificador aprendido; no defiende contra variantes de insultos fuera de la lista/nuevas, espaciado de una sola letra (`r e t a r d`), arte ASCII/ofuscación espacial, cobertura completa de Unicode confusa o ataques semánticos/de elusión. Trátelo como un límite mínimo para una herramienta de humor de desarrollo local, no como una garantía de moderación para entradas públicas no confiables.
- **Formato de error de la herramienta:** los errores de tiempo de ejecución/herramienta devuelven el formato de error estructurado del estudio (`{code, message, hint, retryable}`); tenga en cuenta que los errores de validación de *esquema de entrada* (por ejemplo, un `mood` no válido) son detectados por el SDK de MCP antes de que se ejecute el controlador y se muestran como el error estándar `InvalidParams` del SDK, no este formato.

## Arquitectura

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

## Desarrollo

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

## Licencia

MIT

---

Creado por <a href="https://mcp-tool-shop.github.io/">MCP Tool Shop</a>
