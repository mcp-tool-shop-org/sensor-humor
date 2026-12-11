<p align="center">
  <a href="README.ja.md">日本語</a> | <a href="README.zh.md">中文</a> | <a href="README.es.md">Español</a> | <a href="README.fr.md">Français</a> | <a href="README.hi.md">हिन्दी</a> | <a href="README.md">English</a> | <a href="README.pt-BR.md">Português (BR)</a>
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

Strumento MCP che fornisce al tuo LLM un compagno comico persistente: personalità basata sull'umore, richiami consapevoli della sessione, gag ricorrenti, battute, insulti e frasi ad effetto, il tutto con integrazione vocale tramite Piper TTS (con controllo della prosodia).

Progettato per gli sviluppatori: commenti delicati sui problemi del codice, messaggi di errore asciutti e laconici, escalation caotica in caso di errori di compilazione. Non sovrascrive mai il tono dell'LLM host, ma offre una voce distinta che interviene quando viene chiamata.

## Funzionalità

- **6 personaggi definiti (non semplici modelli per battute):** ogni umore è collegato a un profilo vocale del personaggio a 5 livelli (`Psyche`, `Theme`, `Rhetoric`, `Delivery`, `Stance`, `the_tell`), con dispositivi retorici a rotazione e sviluppo di un rapporto duraturo durante una sessione di codifica.
- **Autonomia consapevole della scala e direzione del "capo":** `SENSOR_HUMOR_AUTONOMY` (`auto` predefinito) mantiene i modelli locali da 7B strutturalmente guidati, sbloccando al contempo la piena autonomia del personaggio su **Gemini 4 Neon** e **GPU Colab da 14B+**; inoltre, offre funzionalità `direction` in tempo reale su `mood_set` e `sidekick_react`.
- **3 backend di inferenza collegabili (nessuna dipendenza npm aggiuntiva):**
- **Ollama locale (`ollama`, predefinito):** `qwen2.5:7b` in loopback (`http://127.0.0.1:11434`)
- **Google Gemini 4 Neon (`neon`):** basta inserire `GEMINI_API_KEY` (o `GOOGLE_API_KEY`) per eseguire `gemini-4-neon` tramite l'API Interactions di Google (`store: false`, privacy senza stato, `thinking_level: "low"`, tempi di risposta comici rapidi)
- **Unità di calcolo Google Colab (`colab`):** utilizza le unità di calcolo Google AI/Colab Pro incluse su una VM GPU attiva (`L4` predefinito, `T4`, `A100`, `G4`) tramite `google-colab-cli`, con protezioni per il saldo/la tariffa delle unità di calcolo e chiusura automatica della VM orfana all'uscita.
- **Voce e prosodia adattive all'enunciato (`voice`):** ogni output comico restituisce la prosodia Piper ONNX VITS (`length_scale`, `noise_scale`, `noise_w_scale`, `volume`), una `acting_cue`, una pausa pre-turno modellata `spoken_text` e opzionalmente `voice_overrides` (`energy`, `sarcasm`, `chaos`).
- **12 strumenti con MCP a 4 suggerimenti (`ToolAnnotations`):** `mood_set`/`mood_get`, `sidekick_react`, `comic_timing`, `roast`, `heckle`, `catchphrase_generate`/`catchphrase_callback`, `running_gag`, `debug_status`, `debug_chain`, `session_reset`.
- **Livello di sicurezza e affidabilità deterministico:** applicazione dello schema JSON, filtro rigoroso di omoglifi/leetspeak a 6 fasi, controlli di similitudine e conformità linguistica, interruttore automatico e unione chiusa `degraded_reason`.

## Umore

Ogni umore utilizza un prompt di riempimento che forza il modello in una forma prevedibile e di alta qualità.

- **asciutto:** laconico, minimalista, palesemente ovvio (predefinito)
- **sarcastico:** battute affettuose e pungenti, etichette di verdetto/diagnosi
- **cinico:** realismo disilluso e silenziosamente crudele ("Certo:", "Prevedibilmente:")
- **sfacciato:** giocoso, malizioso ("Oh, tesoro", "Mossa audace")
- **caotico:** frase coerente, quindi improvvisa svolta assurda ("Si dice che...")
- **zoomer:** sarcasmo Gen-Z terminale e ossessionato da internet (reazione, frecciatina, MAIUSCOLO, tag)

Tutti gli umori ereditano voce e prosodia tramite mcp-voice-soundboard (si consiglia Piper).

## Requisiti

- Node.js 22+
- **Un backend di inferenza:**
- **Ollama locale (predefinito):** Ollama in esecuzione localmente con `qwen2.5:7b` scaricato (`ollama pull qwen2.5:7b`), **oppure**
- **Google Gemini API (`neon`):** `GEMINI_API_KEY` (o `GOOGLE_API_KEY`) per `gemini-4-neon`, **oppure**
- **Unità di calcolo Google Colab (`colab`):** `google-colab-cli` (`uv tool install google-colab-cli` su Linux, macOS o Windows WSL) autenticato con le unità di calcolo disponibili.
- mcp-voice-soundboard installato e in esecuzione (si consiglia il backend Piper, opzionale)
- @modelcontextprotocol/sdk

## Installazione

```bash
npm install @mcptoolshop/sensor-humor
# or install a local dev checkout
npm install /path/to/sensor-humor
```

### Docker

Un'immagine container viene pubblicata su GHCR con ogni rilascio. sensor-humor comunica tramite MCP su stdio, quindi eseguilo in modo interattivo e puntalo a un Ollama accessibile:

```bash
docker run -i --rm -e OLLAMA_HOST=http://host.docker.internal:11434 \
  ghcr.io/mcp-tool-shop-org/sensor-humor:latest
```

### Configura il tuo client MCP

Registra sensor-humor come server stdio nella configurazione MCP del tuo client (`claude_desktop_config.json`, Cursor, VS Code o OpenCode):

#### Opzione A: Ollama locale (predefinito, nessun trasferimento di dati al cloud)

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

#### Opzione B: Gemini 4 Neon Sidekick (API Google)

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

#### Opzione C: Unità di calcolo Google Colab (`google-colab-cli`)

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

Il server legge la sua configurazione da questo blocco `env` (o dalla shell che lo avvia); non carica automaticamente un file `.env`. Consulta [`.env.example`](.env.example) per tutte le variabili supportate. Se hai installato il pacchetto a livello globale, usa `"command": "sensor-humor"` senza `args`.

## Avvio rapido

1. Avvia Ollama:

```bash
ollama pull qwen2.5:7b
```

2. Avvia il server MCP di sensor-humor (trasporto stdio):

```bash
cd sensor-humor
SENSOR_HUMOR_DEBUG=true npm start
```

3. Avvia voice-soundboard (modalità Piper):

```bash
cd ../mcp-voice-soundboard
VOICE_SOUNDBOARD_ENGINE=piper VOICE_SOUNDBOARD_PIPER_MODEL_DIR=/path/to/piper/models npm start
```

4. Nel tuo client MCP (Claude Code, Cursor, ecc.):
- Aggiungi entrambi i server
- Prova la catena:

```
mood_set(style: "roast")
roast(target: "800-line god function")
```

Testo sarcastico restituito. Se [mcp-voice-soundboard](https://github.com/mcp-tool-shop-org/mcp-voice-soundboard) è configurato, `voice_speak(mood: "roast")` lo pronuncia con la prosodia Piper appropriata all'umore.

## Strumenti

Tutti gli strumenti ereditano l'umore corrente dalla sessione.

| Strumento | Firma | Descrizione |
|------|-----------|-------------|
| `mood_set` | `(style, direction?, autonomy?, voice_overrides?)` | Imposta l'umore del personaggio attivo (`dry`, `roast`, `chaotic`, `cheeky`, `cynic`, `zoomer`), direzione scenica opzionale, livello di autonomia e cursori vocali. |
| `mood_get` | `()` | Umore corrente, direzione/autonomia attiva, fase del rapporto, conteggio delle gag, `allowed_techniques` e `voice` di base. |
| `sidekick_react` | `(moment, direction?, voice_overrides?)` | Reazione autonoma del personaggio a un momento della sessione in diretta: restituisce `line` parlato, `subtext` nascosto, `device_used` scelto, `delivery_beat` e `voice` adattato all'enunciato. |
| `comic_timing` | `(text, technique?, voice_overrides?)` | Riscrivi con una consegna comica (regola dei tre, depistaggio, escalation, richiamo, understatement, automatico) + `voice` prosodia. |
| `roast` | `(target, context?, technique?, voice_overrides?)` | Battuta affettuosa con la voce dell'umore corrente, restituisce una gravità da 1 a 5 + `voice` prosodia. L'overlay della tecnica opzionale deve essere valido per l'umore corrente. |
| `heckle` | `(target, technique?, voice_overrides?)` | Breve frecciatina + `voice` prosodia. Overlay della tecnica opzionale, stessa matrice umore × tecnica di sarcastico. |
| `catchphrase_generate` | `(context?)` | Crea un frammento riutilizzabile (memorizzato nella sessione) + `voice` prosodia. |
| `catchphrase_callback` | `()` | Riutilizza la frase più usata (o null) + `voice` prosodia. |
| `running_gag` | `(setup, tag)` | Inserisci una gag ricorrente a cui il compagno può fare riferimento in seguito (con protezione della sicurezza). Diventa un candidato per il richiamo dopo `SENSOR_HUMOR_GAG_MIN_DISTANCE` turni; viene eliminato dopo `SENSOR_HUMOR_GAG_MAX_FIRES`. |
| `debug_status` | `()` | Stato del backend in tempo reale (Ollama, Gemini Neon o unità di calcolo Colab), profilo del personaggio/autonomia/stato del rapporto, conteggi di fallback/tariffa e stato della sessione. |
| `debug_chain` | `(limit?)` | Le ultime N tracce per chiamata (strumento, tono, input, impronta del prompt, tentativi, validatori attivati, latenza) — una singola chiamata ricostruisce la pipeline di generazione. |
| `session_reset` | `()` | Ripristina tutto lo stato della sessione (tono, direzione, elementi caratteristici, battute, frammenti, frasi tipiche, tracce, contatore di turni). |

**Output degradato (digitato, modificabile tramite rami):** quando uno strumento non può restituire una generazione di modello autentica, restituisce una frase predefinita insieme a `degraded: true` e a un `degraded_reason` da un **set chiuso**, su cui un agente può ramificare esaustivamente: `safety-filter` (è stata sostituita un'imprecazione/similitudine/perdita di informazioni) · `language` (il codice del modello è passato dallo script latino ed è stata sostituita una frase in inglese — una degradazione della conformità, non della sicurezza) · `connection` · `timeout` · `model-not-found` · `auth` · `rate-limit` · `server` · `http` · `json-parse` · `validation` · `exhausted` · `unknown`. Una generazione autentica non contiene **nessun** flag `degraded`; la sua assenza è il segnale positivo. **Tutti** gli strumenti comici lo contengono, incluso `catchphrase_callback` (un richiamo sostituito per motivi di sicurezza è contrassegnato, ma non viene mai presentato come autentico). `roast`/`heckle` riflettono anche l'attivo `mood`; `catchphrase_generate` restituisce `is_fresh` (`true` = appena creato, `false` = una frase tipica di una sessione esistente riutilizzata).

Chiama `debug_status` per una risposta sullo stato di una singola chiamata: raggiungibilità in tempo reale (più `unreachable_reason` quando non è disponibile — `connection` rispetto a `auth` rispetto a `timeout`), il modello/host/timeout risolti, statistiche di generazione che includono sia `fallback_calls` (backend) **che** `safety_filter_fires` (quanto spesso il limite di sicurezza ha sostituito una frase) e un `prompt_fingerprint` + `active_prompt_key` che collegano il testo del prompt *attivo* + il modello in modo che la deriva dell'output possa essere attribuita a una modifica del prompt rispetto al modello — e una silenziosa riduzione della versione del prompt (una richiesta v2 che è tornata a v1) è visibile.

## Prosodia del tono (voce Piper)

Ogni tono corrisponde a una distinta voce Piper + configurazione della prosodia:

| Tono | Voce | length_scale | noise_scale | noise_w_scale | volume | Personaggio |
|------|-------|-------------|-------------|---------------|--------|-----------|
| dry | en_GB-alan-medium | 1.15 | 0.3 | 0.3 | 0.9 | Piatt, stanco, metronomico |
| roast | en_US-ryan-high | 0.95 | 0.667 | 0.8 | 1.0 | Sarcasmo sicuro di sé |
| caotico | en_US-lessac-high | 0.88 | 0.8 | 0.9 | 1.1 | Conduttore di notizie che racconta assurdità |
| sfacciato | en_GB-cori-high | 1.05 | 0.5 | 0.6 | 0.95 | Caldo, scherzoso, ammiccante |
| cinico | en_GB-alan-medium | 1.25 | 0.2 | 0.2 | 0.8 | Freddo, piatto, senza sorprese |
| zoomer | en_US-lessac-high | 0.90 | 0.85 | 0.9 | 1.15 | Veloce, forte, energia da streamer |

## Variabili d'ambiente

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

## Osservabilità e debug

- Ogni chiamata allo strumento registra: prompt inviato, risposta grezza di Ollama, output analizzato, aggiornamento della sessione
- Voce: i log di debug mostrano i parametri di Piper applicati per ogni tono
- Imposta `SENSOR_HUMOR_DEBUG=true` per vedere tutto

## Note sulla qualità

- La qualità della comicità deriva dall'ingegneria del prompt basata su scheletri, non da una singola impostazione del modello: ogni tono impone una forma prevedibile. Misura il tasso di successo sul tuo modello/hardware con `scripts/ab-scorecard.ts` (modello in SCORECARD.md)
- Gate di regressione della stabilità del prompt (v1.2): i prompt del tono v1 sono **congelati** (fissati da `tests/scorecard-frozen-prompts.test.ts` — per modificarne uno, aumentalo a `v2`, non modificarlo direttamente). Un set **deterministico di forma + sicurezza** + statistiche vengono eseguiti in `npm test` (nessun backend); `npm run scorecard` esegue il controllo statistico della deriva in tempo reale: il tasso di successo per tono è limitato da un intervallo di Wilson con un verdetto a tre valori: PASS / FAIL / INCONCLUSIVE e arresto anticipato SPRT. Misura la conformità strutturale + la sicurezza, **non** la comicità (il punteggio automatizzato dell'umorismo è inaffidabile — la migliore correlazione LLM rispetto a umano ≈ 0,2)
- Filtro di similitudini/paragoni: regex di post-validazione + nuovo tentativo, quindi un fallback sicuro con la voce del tono se la perdita persiste
- Filtro di conformità linguistica: la comicità è in inglese, quindi un gate non latino (una sequenza contigua di parole straniere **oppure** un elevato rapporto di lettere non latine, calcolato solo sulle lettere) contrassegna l'output con codice modificato — ad esempio, `qwen2.5:7b` che a metà frase passa al cinese. Post-validazione + un nuovo tentativo in inglese, quindi un fallback in inglese senza input con `degraded_reason: language` (una degradazione della *conformità*, distinta da `safety-filter`, quindi non influisce sul contatore dei filtri di sicurezza attivati). Solo rilevamento: le parole in prestito latine accentate (`café`, `résumé`), la punteggiatura, le cifre e le emoji non lo attivano
- Filtro di linguaggio volgare: una regex deterministica dell'elenco dei termini viene eseguita come *gate terminale* su **ogni** strumento comico (incluse le frasi tipiche), viene ricontrollata dopo ogni nuovo tentativo e applicata prima che venga interpolato qualsiasi fallback. Il percorso di rilevamento prima esegue la de-offuscazione: NFKC + rimozione di caratteri a larghezza zero/bidi + piegatura di omoglifi + piegatura di leetspeak + rimozione di separatori intra-parola + rimozione di segni di combinazione — in modo che le comuni tecniche di elusione (inserimento a larghezza zero, caratteri simili cirillici/greci, caratteri a larghezza intera, `r3tard`, `re-tard`, `retárd`) non possano far superare il confine di una parola a un'imprecazione. Si tratta di un **limite** deterministico, non di una barriera di sicurezza: vedi Sicurezza e affidabilità per il limite reale.
- Deterministico: applicazione dello schema JSON, nuovo tentativo in caso di output errato, applicazione dell'ereditarietà del tono in tutti gli strumenti
- Voce: Piper fornisce separazione della prosodia (lunghezza/rumore/volume per tono); il fallback di Kokoro è solo sulla velocità
- Solo strumento di sviluppo. L'umorismo è soggettivo; disabilita qualsiasi tono tramite variabile d'ambiente o modifica i prompt, se necessario.

## Sicurezza e affidabilità

- **Locale predefinito:** comunica con Ollama su `127.0.0.1` tramite HTTP. L'attivazione di `SENSOR_HUMOR_PROVIDER=neon` stabilisce una connessione tramite `https://` all'API Interactions di Google (`store: false` per impostazione predefinita); l'attivazione di `SENSOR_HUMOR_PROVIDER=colab` esegue il codice all'interno dell'ambiente Google Colab autenticato tramite `google-colab-cli`; l'indirizzamento di `OLLAMA_HOST` a un server remoto con `OLLAMA_API_KEY` **applica `https://`** e fallisce in caso di connessioni non crittografate e non locali `http://` (a meno che `SENSOR_HUMOR_ALLOW_INSECURE_HTTP=true` non sia esplicitamente impostato per un tunnel privato attendibile).
- **File system:** nessuno per impostazione predefinita. Con `SENSOR_HUMOR_PERSIST=true` legge/scrive un singolo file con restrizioni di proprietà, `~/.sensor-humor/session.json` (directory `0700` / file `0600` su POSIX, 1 limite di pre-analisi MiB, sovrascrive la directory con `SENSOR_HUMOR_SESSION_DIR`), contenente solo lo stato della sessione relativo all'umorismo, senza credenziali. Scade automaticamente dopo 24 ore.
- **Segreti:** nessuno per impostazione predefinita. `OLLAMA_API_KEY`, `GEMINI_API_KEY` e `GOOGLE_API_KEY` vengono letti esclusivamente dalle variabili d'ambiente, inviati solo tramite intestazioni autenticate e mai registrati, memorizzati o ripetuti (`debug_status` segnala solo la presenza booleana); i JWT `colab-runtime-proxy-token` vengono eliminati prima delle diagnosi su stderr.
- **Confine indiretto per l'iniezione di prompt:** l'output dello strumento MCP viene indirizzato alla finestra di contesto dell'LLM host. **Non** instradare testo non attendibile di terze parti (chat pubbliche, pagine web estratte, commenti di problemi non attendibili) tramite `sensor-humor` in un agente host privilegiato senza una moderazione semantica a valle.
- **Nessuna telemetria:** non vengono raccolti né inviati dati.
- **Lo stato della sessione è memorizzato in memoria per impostazione predefinita:** termina quando il processo del server si arresta; è possibile attivare la persistenza su disco con `SENSOR_HUMOR_PERSIST`.
- **Sanitizzazione dell'input:** tutto il testo fornito dall'utente viene normalizzato e sanificato prima dell'iniezione del prompt: Unicode NFKC fold, rimozione di caratteri a larghezza zero/bidi/formato, omoglifi comuni convertiti in ASCII, rimozione di interruzioni di riga, rimozione di caratteri di controllo, limite di lunghezza.
- **Filtraggio dell'output (limite deterministico + limite superiore onesto):** un'espressione regolare di tipo base64-stored viene eseguita come barriera di sicurezza terminale su ogni strumento di umorismo (ricontrollata dopo ogni tentativo, applicata prima di qualsiasi fallback) e un fallback dell'input del chiamante si riduce a una riga statica e priva di input anziché ripetere un token vietato. Il percorso di rilevamento prima esegue la de-offuscazione, in modo che le comuni tecniche di elusione vengano neutralizzate: inserimento a larghezza zero/bidi, omoglifi (cirillico/greco/a larghezza intera), leetspeak (`r3tard`), separatori intra-parola (`re-tard`, `r.e.t.a.r.d`) e diacritici combinati (`retárd`). Le voci non valide vengono inoltre eliminate da una sessione persistente compromessa o obsoleta al momento del caricamento. **Cosa NON fa:** è un filtro di tipo deterministico basato su una lista di termini, non un classificatore appreso; non protegge da varianti di insulti non presenti nella lista o nuove, spaziature di una lettera (`r e t a r d`), ASCII-art / offuscamento spaziale, copertura completa di caratteri Unicode confondibili o attacchi semantici/di tipo jailbreak. Consideralo come un limite minimo per uno strumento di umorismo locale, non come una garanzia di moderazione per input pubblici non attendibili.
- **Formato degli errori dello strumento:** gli errori di runtime/strumento restituiscono il formato di errore strutturato dello studio (`{code, message, hint, retryable}`); tieni presente che gli errori di convalida dello *schema di input* (ad esempio, un `mood` non valido) vengono rilevati dall'SDK MCP prima dell'esecuzione dell'handler e vengono visualizzati come errore standard `InvalidParams` dell'SDK, non in questo formato.

## Architettura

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

## Sviluppo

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

## Licenza

MIT

---

Creato da <a href="https://mcp-tool-shop.github.io/">MCP Tool Shop</a>
