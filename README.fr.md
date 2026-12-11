<p align="center">
  <a href="README.ja.md">日本語</a> | <a href="README.zh.md">中文</a> | <a href="README.es.md">Español</a> | <a href="README.md">English</a> | <a href="README.hi.md">हिन्दी</a> | <a href="README.it.md">Italiano</a> | <a href="README.pt-BR.md">Português (BR)</a>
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

Outil MCP qui donne à votre LLM un acolyte comique permanent : personnalité basée sur l’humeur, rappels tenant compte de la session, blagues récurrentes, sarcasmes, railleries et phrases toutes faites, le tout avec intégration vocale via Piper TTS (prosodie contrôlée).

Conçu pour les développeurs : remarques subtiles sur les problèmes de code, messages d’erreur secs et laconiques, escalade chaotique en cas d’échec de la compilation. N’écrase jamais le ton du LLM hôte, mais propose une voix distincte qui intervient lorsqu’on le lui demande.

## Fonctionnalités

- **6 personnages définis (pas de simples modèles de blagues) :** chaque humeur est associée à un profil vocal de personnage à 5 niveaux (`Psyche`, `Theme`, `Rhetoric`, `Delivery`, `Stance`, `the_tell`), des dispositifs rhétoriques rotatifs et une relation durable qui se construit au fil d’une session de codage.
- **Autonomie adaptée à l’échelle et direction du « showrunner » :** `SENSOR_HUMOR_AUTONOMY` (`auto` par défaut) maintient une orientation structurelle pour les modèles locaux de 7 milliards de paramètres, tout en débloquant une autonomie complète du personnage sur **Gemini 4 Neon** et **les GPU Colab de 14 milliards de paramètres et plus** – ainsi que des `direction` en direct sur `mood_set` et `sidekick_react`.
- **3 backends d’inférence modulaires (zéro dépendance npm supplémentaire) :**
- **Ollama local (`ollama`, par défaut) :** `qwen2.5:7b` en boucle (`http://127.0.0.1:11434`).
- **Google Gemini 4 Neon (`neon`) :** intégration en `GEMINI_API_KEY` (ou `GOOGLE_API_KEY`) pour exécuter `gemini-4-neon` via l’API Interactions de Google (`store: false`, confidentialité sans état, `thinking_level: "low"`, rapidité de l’humour).
- **Unités de calcul Google Colab (`colab`) :** utilisation des unités de calcul Google AI/Colab Pro incluses sur une machine virtuelle GPU prête à l’emploi (`L4` par défaut, `T4`, `A100`, `G4`) via `google-colab-cli`, avec des protections de solde/taux et une désactivation automatique des machines virtuelles orphelines à la fermeture.
- **Voix et prosodie adaptatives à l’énoncé (`voice`) :** chaque sortie comique renvoie la prosodie Piper ONNX VITS (`length_scale`, `noise_scale`, `noise_w_scale`, `volume`), une `acting_cue`, une pause pré-tour façonnée `spoken_text`, et une `voice_overrides` optionnelle (`energy`, `sarcasm`, `chaos`).
- **12 outils avec 4 indices MCP `ToolAnnotations` :** `mood_set`/`mood_get`, `sidekick_react`, `comic_timing`, `roast`, `heckle`, `catchphrase_generate`/`catchphrase_callback`, `running_gag`, `debug_status`, `debug_chain`, `session_reset`.
- **Niveau de sécurité et de fiabilité déterministe :** application du schéma JSON, filtre strict en 6 étapes pour les homoglyphes/leetspeak, portes de conformité de la similitude et du langage, disjoncteur et union fermée `degraded_reason`.

## Humeurs

Chaque humeur utilise un modèle de base à compléter qui force le modèle à adopter une forme prévisible et de haute qualité.

- **sec** — laconique, minimaliste, douloureusement évident (par défaut).
- **sarcasme** — sarcasmes affectueux et pointus, étiquettes de verdict/diagnostic.
- **cynique** — réalisme cynique et discret (« Bien sûr », « Prévisiblement »).
- **espiègle** — taquineries ludiques (« Oh, mon chéri », « Audacieuse »).
- **chaotique** — phrase ancrée, puis rebondissement absurde soudain (« Selon les informations… »).
- **zoomer** — sarcasme de la génération Z, constamment en ligne (« Réaction », « Remarque », MAJUSCULES, balise).

Toutes les humeurs héritent de la voix et de la prosodie via mcp-voice-soundboard (Piper recommandé).

## Prérequis

- Node.js 22+
- **Un backend d’inférence :**
- **Ollama local (par défaut) :** Ollama en cours d’exécution localement avec `qwen2.5:7b` téléchargé (`ollama pull qwen2.5:7b`), **ou**
- **API Google Gemini (`neon`) :** `GEMINI_API_KEY` (ou `GOOGLE_API_KEY`) pour `gemini-4-neon`, **ou**
- **Unités de calcul Google Colab (`colab`) :** `google-colab-cli` (`uv tool install google-colab-cli` sous Linux, macOS ou Windows WSL) authentifié avec les unités de calcul disponibles.
- mcp-voice-soundboard installé et en cours d’exécution (backend Piper recommandé, facultatif).
- @modelcontextprotocol/sdk

## Installation

```bash
npm install @mcptoolshop/sensor-humor
# or install a local dev checkout
npm install /path/to/sensor-humor
```

### Docker

Une image de conteneur est publiée sur GHCR à chaque version. sensor-humor utilise MCP via stdio, il est donc préférable de l’exécuter de manière interactive et de le pointer vers un Ollama accessible.

```bash
docker run -i --rm -e OLLAMA_HOST=http://host.docker.internal:11434 \
  ghcr.io/mcp-tool-shop-org/sensor-humor:latest
```

### Configurez votre client MCP

Enregistrez sensor-humor en tant que serveur stdio dans la configuration MCP de votre client (`claude_desktop_config.json`, Cursor, VS Code ou OpenCode) :

#### Option A : Ollama local (par défaut, pas de transfert de données vers le cloud)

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

#### Option B : Acolyte Gemini 4 Neon (API Google)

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

#### Option C : Unités de calcul Google Colab (`google-colab-cli`)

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

Le serveur lit sa configuration à partir de ce bloc `env` (ou du shell qui le lance) ; il ne charge **pas** automatiquement un fichier `.env`. Consultez [`.env.example`](.env.example) pour toutes les variables prises en charge. Si vous avez installé le package globalement, utilisez `"command": "sensor-humor"` sans `args`.

## Démarrage rapide

1. Démarrez Ollama :

```bash
ollama pull qwen2.5:7b
```

2. Démarrez le serveur MCP sensor-humor (transport stdio) :

```bash
cd sensor-humor
SENSOR_HUMOR_DEBUG=true npm start
```

3. Démarrez voice-soundboard (mode Piper) :

```bash
cd ../mcp-voice-soundboard
VOICE_SOUNDBOARD_ENGINE=piper VOICE_SOUNDBOARD_PIPER_MODEL_DIR=/path/to/piper/models npm start
```

4. Dans votre client MCP (Claude Code, Cursor, etc.) :
- Ajoutez les deux serveurs.
- Testez la chaîne :

```
mood_set(style: "roast")
roast(target: "800-line god function")
```

Sarcasme textuel renvoyé. Si [mcp-voice-soundboard](https://github.com/mcp-tool-shop-org/mcp-voice-soundboard) est également configuré, `voice_speak(mood: "roast")` le prononce avec la prosodie Piper appropriée à l’humeur.

## Outils

Tous les outils héritent de l’humeur actuelle de la session.

| Outil | Signature | Description |
|------|-----------|-------------|
| `mood_set` | `(style, direction?, autonomy?, voice_overrides?)` | Définir l’humeur du personnage actif (`dry`, `roast`, `chaotic`, `cheeky`, `cynic`, `zoomer`), direction scénique facultative, niveau d’autonomie et curseurs de voix. |
| `mood_get` | `()` | Humeur actuelle, direction/autonomie active, stade de la relation, nombre de blagues, `allowed_techniques` et `voice` de base. |
| `sidekick_react` | `(moment, direction?, voice_overrides?)` | Réaction autonome du personnage à un moment donné de la session : renvoie une `line` prononcée, une `subtext` secrète, une `device_used` choisie, une `delivery_beat` et une `voice` adaptative à l’énoncé. |
| `comic_timing` | `(text, technique?, voice_overrides?)` | Réécriture avec une présentation comique (règle de trois, diversion, escalade, rappel, sous-entendu, automatique) + `voice` prosodie. |
| `roast` | `(target, context?, technique?, voice_overrides?)` | Sarcasme affectueux dans la voix de l’humeur actuelle, renvoie une sévérité de 1 à 5 + `voice` prosodie. Une superposition de technique facultative doit être valide pour l’humeur actuelle. |
| `heckle` | `(target, technique?, voice_overrides?)` | Brève remarque pointue + `voice` prosodie. Superposition de technique facultative, même matrice humeur × technique que le sarcasme. |
| `catchphrase_generate` | `(context?)` | Créer un élément réutilisable (stocké dans la session) + `voice` prosodie. |
| `catchphrase_callback` | `()` | Réutiliser la phrase la plus utilisée (ou null) + `voice` prosodie. |
| `running_gag` | `(setup, tag)` | Planter un élément récurrent auquel l’acolyte peut se référer plus tard (sécurité garantie). Devient un candidat au rappel après `SENSOR_HUMOR_GAG_MIN_DISTANCE` tours ; disparaît après `SENSOR_HUMOR_GAG_MAX_FIRES`. |
| `debug_status` | `()` | État du backend en direct (Ollama, Gemini Neon ou unités de calcul Colab), état du profil/autonomie/relation du personnage, nombre de tentatives/taux et état de la session. |
| `debug_chain` | `(limit?)` | Les N dernières traces par appel (outil, tonalité, entrée, empreinte de l’invite, tentatives, validateurs déclenchés, latence) — un seul appel permet de reconstituer le processus de génération. |
| `session_reset` | `()` | Réinitialiser l’état de toutes les sessions (tonalité, direction, motifs de rapport, blagues, éléments, expressions, traces, compteur de tours). |

**Sortie dégradée (tapée, pouvant être divisée en branches par une machine) :** lorsqu’un outil ne peut pas renvoyer une génération de modèle authentique, il renvoie une phrase préenregistrée, ainsi que `degraded: true` et un élément `degraded_reason` provenant d’un **ensemble fermé**, sur lequel un agent consommateur peut se baser pour effectuer une division exhaustive : `safety-filter` (un terme péjoratif/une comparaison/une fuite de métadonnées a été substitué) ; `language` (le code du modèle a basculé hors de l’alphabet latin et une phrase en anglais a été substituée — une dégradation de la conformité, et non de la sécurité) ; `connection` ; `timeout` ; `model-not-found` ; `auth` ; `rate-limit` ; `server` ; `http` ; `json-parse` ; `validation` ; `exhausted` ; `unknown`. Une génération authentique ne contient **aucun** indicateur `degraded` ; son absence est le signal positif. **Tous** les outils de comédie contiennent cet indicateur, y compris `catchphrase_callback` (un rappel substitué pour des raisons de sécurité est signalé, mais il n’est jamais présenté comme authentique). `roast`/`heckle` reflètent également l’indicateur `mood` actif ; `catchphrase_generate` renvoie `is_fresh` (`true` = nouvellement créé, `false` = une expression existante réutilisée dans la session).

Appelez `debug_status` pour obtenir une réponse rapide en un seul appel : accessibilité en direct (plus `unreachable_reason` en cas de panne — `connection` par rapport à `auth` par rapport à `timeout`), le modèle/hôte/délai résolu, les statistiques de génération, y compris à la fois `fallback_calls` (backend) **et** `safety_filter_fires` (la fréquence à laquelle le seuil de sécurité a substitué une phrase), ainsi qu’un élément `prompt_fingerprint` + `active_prompt_key` qui lient le texte de l’invite *active* et le modèle, de sorte que la dérive de la sortie puisse être attribuée à un changement d’invite par rapport au modèle, et qu’une dégradation silencieuse de la version de l’invite (une requête v2 qui est revenue à v1) soit visible.

## Tonalité prosodique (voix Piper)

Chaque tonalité correspond à une voix Piper et à une configuration prosodique distinctes :

| Tonalité | Voix | length_scale | noise_scale | noise_w_scale | volume | Personnage |
|------|-------|-------------|-------------|---------------|--------|-----------|
| dry | en_GB-alan-medium | 1.15 | 0.3 | 0.3 | 0.9 | Plat, fatigué, métronome |
| roast | en_US-ryan-high | 0.95 | 0.667 | 0.8 | 1.0 | Sarcasme confiant |
| chaotic | en_US-lessac-high | 0.88 | 0.8 | 0.9 | 1.1 | Présentateur de nouvelles débitant des absurdités |
| cheeky | en_GB-cori-high | 1.05 | 0.5 | 0.6 | 0.95 | Chaleureux, taquin, clin d’œil joueur |
| cynic | en_GB-alan-medium | 1.25 | 0.2 | 0.2 | 0.8 | Froid, plat, aucune surprise |
| zoomer | en_US-lessac-high | 0.90 | 0.85 | 0.9 | 1.15 | Rapide, fort, énergie de streamer |

## Variables d’environnement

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

## Observabilité et débogage

- Chaque appel d’outil enregistre : l’invite envoyée, la réponse brute d’Ollama, la sortie analysée, la mise à jour de la session.
- Voix : les journaux de débogage affichent les paramètres Piper appliqués par tonalité.
- Définissez `SENSOR_HUMOR_DEBUG=true` pour voir tout.

## Notes sur la qualité

- La qualité de la comédie provient de l’ingénierie d’invites basée sur un squelette, et non d’un seul paramètre de modèle ; chaque tonalité impose une forme prévisible. Mesurez le taux de réussite sur votre propre modèle/matériel avec `scripts/ab-scorecard.ts` (modèle dans SCORECARD.md).
- Barrière de régression de la stabilité de l’invite (v1.2) : les invites de tonalité v1 sont **figées** (fixées par `tests/scorecard-frozen-prompts.test.ts` — pour en modifier une, passez à `v2`, ne modifiez jamais directement). Un ensemble **form + sécurité** déterministe + des statistiques sont exécutés dans `npm test` (sans backend) ; `npm run scorecard` exécute la vérification de la dérive statistique en direct — le taux de réussite par tonalité est limité par un intervalle de Wilson avec un verdict à trois valeurs : PASS / FAIL / INCONCLUSIVE et un arrêt précoce SPRT. Il mesure la conformité structurelle + la sécurité, **pas** l’humour (le score d’humour automatisé est peu fiable — la meilleure corrélation LLM par rapport à l’humain ≈ 0,2).
- Filtre de comparaison/similitude : regex de post-validation + nouvelle tentative, puis une alternative de sécurité vocalisée par la tonalité si une fuite persiste.
- Filtre de conformité linguistique : la comédie est en anglais, donc une barrière non latine (une séquence continue de mots étrangers **ou** un ratio élevé de lettres non latines, calculé uniquement sur les lettres) signale une sortie à code basculé — par exemple, `qwen2.5:7b` qui glisse dans le chinois au milieu d’une phrase. Post-validation + une nouvelle tentative en anglais uniquement, puis une alternative en anglais sans entrée avec `degraded_reason: language` (une dégradation de la *conformité*, distincte de `safety-filter`, elle ne compte donc pas dans le compteur de déclenchement du filtre de sécurité). Détection uniquement — les mots d’emprunt latins accentués (`café`, `résumé`), la ponctuation, les chiffres et les emojis ne la déclenchent jamais.
- Filtre de langage violent : une regex déterministe de liste de termes s’exécute comme une *barrière terminale* sur **tous** les outils de comédie (y compris les expressions), est vérifiée à nouveau après chaque nouvelle tentative et est appliquée avant l’interpolation de toute alternative. Le chemin de détection dés-obfusque d’abord — NFKC + suppression des caractères de largeur zéro/bidirectionnels + pliage des homoglyphes + pliage du langage geek + suppression des séparateurs intra-mots + suppression des marques de combinaison — de sorte que les échappatoires courants (insertion de largeur zéro, ressemblances cyrilliques/grecques, caractères de largeur complète, `r3tard`, `re-tard`, `retárd`) ne puissent pas faire passer un terme péjoratif au-delà de la limite du mot. Il s’agit d’un **seuil** déterministe, et non d’une garde-fou — voir Sécurité et confiance pour le seuil réel.
- Déterministe : application du schéma JSON, nouvelle tentative en cas de sortie incorrecte, application de l’héritage de la tonalité sur tous les outils.
- Voix : Piper offre une séparation prosodique (longueur/bruit/volume par tonalité) ; Kokoro n’offre qu’une alternative de vitesse.
- Uniquement un outil d’aide au développement. L’humour est subjectif ; désactivez toute tonalité via l’environnement ou ajustez les invites si nécessaire.

## Sécurité et confiance

- **Par défaut, fonctionnement local** : communique avec Ollama sur `127.0.0.1` via HTTP. L’activation de `SENSOR_HUMOR_PROVIDER=neon` permet la connexion via `https://` à l’API Interactions de Google (`store: false` par défaut) ; l’activation de `SENSOR_HUMOR_PROVIDER=colab` exécute le code dans votre environnement Google Colab authentifié via `google-colab-cli` ; en pointant `OLLAMA_HOST` vers un serveur distant avec `OLLAMA_API_KEY`, **on impose `https://`** et on bloque les connexions non chiffrées et non locales (`http://`), sauf si `SENSOR_HUMOR_ALLOW_INSECURE_HTTP=true` est explicitement défini pour un tunnel privé de confiance.
- **Système de fichiers** : aucun par défaut. Avec `SENSOR_HUMOR_PERSIST=true`, il lit/écrit un seul fichier dont l’accès est limité à l’utilisateur, `~/.sensor-humor/session.json` (répertoire `0700` / fichier `0600` sur POSIX, 1 capacité de pré-analyse MiB, remplacement du répertoire avec `SENSOR_HUMOR_SESSION_DIR`), qui ne contient que l’état de la session (les données humoristiques) – aucun identifiant. Expiration automatique après 24 heures.
- **Secrets** : aucun par défaut. `OLLAMA_API_KEY`, `GEMINI_API_KEY` et `GOOGLE_API_KEY` sont lus uniquement à partir de variables d’environnement, transmis uniquement via des en-têtes authentifiés, et ne sont jamais enregistrés, conservés ou affichés (`debug_status` signale uniquement la présence booléenne) ; les JWT `colab-runtime-proxy-token` sont supprimés avant les diagnostics sur stderr.
- **Limite indirecte contre l’injection d’instructions** : les résultats de l’outil MCP sont intégrés dans la fenêtre de contexte du LLM hôte. Ne redirigez **pas** de texte non fiable provenant de tiers (chat public, pages web récupérées, commentaires de problèmes non fiables) via `sensor-humor` vers un agent hôte privilégié sans modération sémantique en aval.
- **Aucune télémétrie** : aucune donnée n’est collectée ni envoyée.
- **L’état de la session est stocké en mémoire par défaut** : il est supprimé lorsque le processus du serveur s’arrête ; l’activation de la persistance sur disque se fait avec `SENSOR_HUMOR_PERSIST`.
- **Nettoyage des entrées** : tout le texte fourni par l’utilisateur est normalisé et nettoyé avant l’injection d’instructions : normalisation Unicode NFKC, suppression des caractères de largeur nulle/bidirectionnels/de format, regroupement des homoglyphes courants en ASCII, suppression des sauts de ligne, suppression des caractères de contrôle, limitation de la longueur.
- **Filtrage des sorties (seuil déterministe + limite supérieure honnête)** : une expression régulière base64-stored basée sur une liste de termes est exécutée comme une barrière de sécurité terminale pour chaque outil humoristique (vérifiée à nouveau après chaque nouvelle tentative, appliquée avant toute solution de repli), et une solution de repli basée sur l’entrée de l’appel se réduit à une ligne statique, sans entrée, plutôt que d’afficher un terme interdit. Le chemin de détection dés-obfusque d’abord, de sorte que les techniques d’évasion courantes sont neutralisées : insertion de caractères de largeur nulle/bidirectionnels, homoglyphes (cyrillique/grec/largeur complète), leet speak (`r3tard`), séparateurs intra-mots (`re-tard`, `r.e.t.a.r.d`) et diacritiques combinés (`retárd`). Les entrées incorrectes sont également supprimées d’une session persistante altérée ou obsolète lors du chargement. **Ce que cela ne fait PAS** : il s’agit d’un filtre déterministe basé sur une liste de termes, et non d’un classificateur entraîné. Il ne se protège pas contre les variantes d’insultes nouvelles ou non répertoriées, l’espacement d’une seule lettre (`r e t a r d`), l’art ASCII/l’obfuscation spatiale, la couverture Unicode complète ou les attaques sémantiques/de contournement. Considérez-le comme un seuil minimal pour un outil d’humour local, et non comme une garantie de modération pour les entrées publiques non fiables.
- **Format des erreurs d’outil** : les erreurs d’exécution/d’outil renvoient le format d’erreur structuré du studio (`{code, message, hint, retryable}`) ; notez que les erreurs de validation du *schéma d’entrée* (par exemple, un `mood` non valide) sont détectées par le SDK MCP avant l’exécution du gestionnaire et apparaissent sous la forme de l’erreur standard `InvalidParams` du SDK, et non sous ce format.

## Architecture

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

## Développement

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

## Licence

MIT

---

Créé par <a href="https://mcp-tool-shop.github.io/">MCP Tool Shop</a>
