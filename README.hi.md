<p align="center">
  <a href="README.ja.md">日本語</a> | <a href="README.zh.md">中文</a> | <a href="README.es.md">Español</a> | <a href="README.fr.md">Français</a> | <a href="README.md">English</a> | <a href="README.it.md">Italiano</a> | <a href="README.pt-BR.md">Português (BR)</a>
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

[![M8ven स्कोर](https://m8ven.ai/badge/mcp/mcp-tool-shop-org/sensor-humor)](https://m8ven.ai/mcp/mcp-tool-shop-org/sensor-humor?s=readme)

एमसीपी टूल जो आपके एलएलएम को एक स्थायी हास्यपूर्ण साथी प्रदान करता है: मूड-आधारित व्यक्तित्व, सत्र-जागरूक कॉलबैक, लगातार चलने वाले चुटकुले, व्यंग्य, ताने और आकर्षक वाक्यांश - ये सभी पाइपर्स टीटीएस (लय-नियंत्रित) के माध्यम से आवाज एकीकरण के साथ।

डेवलपर्स के लिए बनाया गया: कोड की कमियों पर हल्की टिप्पणी, सरल और स्पष्ट त्रुटि संदेश, निर्माण विफल होने पर अराजक वृद्धि। यह कभी भी होस्ट एलएलएम की टोन को अधिलेखित नहीं करता है - एक विशिष्ट आवाज जो अनुरोध किए जाने पर प्रतिक्रिया देती है।

## विशेषताएं

- **6 सक्रिय पात्र (केवल चुटकुले देने वाले टेम्पलेट नहीं):** प्रत्येक मूड को 5-स्तरीय कैरेक्टर वॉयस प्रोफाइल (`Psyche`, `Theme`, `Rhetoric`, `Delivery`, `Stance`, `the_tell`) से जोड़ा गया है, जो कोडिंग सत्र में लगातार अलंकारिक उपकरणों को घुमाता है और दीर्घकालिक संबंध बनाता है।
- **स्केल-जागरूक स्वायत्तता और शो रनर निर्देशन:** `SENSOR_HUMOR_AUTONOMY` (`auto` डिफ़ॉल्ट) स्थानीय 7बी मॉडल को संरचनात्मक रूप से निर्देशित रखता है, जबकि **जेमिनी 4 नियोन** और **14बी+ कोलाब जीपीयू** पर पूर्ण चरित्र स्वायत्तता को अनलॉक करता है - साथ ही `mood_set` और `sidekick_react` पर लाइव `direction`।
- **3 प्लग करने योग्य अनुमान बैकएंड (कोई अतिरिक्त एनपीएम निर्भरता नहीं):**
- **स्थानीय ओलामा (`ollama`, डिफ़ॉल्ट):** `http://127.0.0.1:11434` पर लूपबैक (`qwen2.5:7b`)
- **गूगल जेमिनी 4 नियोन (`neon`):** `gemini-4-neon` को गूगल के इंटरैक्शन एपीआई (`store: false` स्टेटलेस गोपनीयता, `thinking_level: "low"` तेज हास्य समय) के माध्यम से चलाने के लिए `GEMINI_API_KEY` (या `GOOGLE_API_KEY`) में डालें।
- **गूगल कोलाब कंप्यूट यूनिट (`colab`):** `google-colab-cli` के माध्यम से एक गर्म जीपीयू वीएम (`L4` डिफ़ॉल्ट, `T4`, `A100`, `G4`) पर बंडल किए गए गूगल एआई / कोलाब प्रो सीयू का उपयोग करें, जिसमें सीयू बैलेंस/रेट गार्ड और बाहर निकलने पर स्वचालित अनाथ-वीएम विघटन शामिल है।
- **वाक्य-अनुकूली आवाज और लय (`voice`):** प्रत्येक हास्य आउटपुट पाइपर्स ओएनएक्स वीआईटीएस लय (`length_scale`, `noise_scale`, `noise_w_scale`, `volume`), एक `acting_cue`, पूर्व-टर्न विराम-आकार का `spoken_text`, और वैकल्पिक `voice_overrides` (`energy`, `sarcasm`, `chaos`) लौटाता है।
- **4-संकेत एमसीपी `ToolAnnotations` के साथ 12 उपकरण:** `mood_set`/`mood_get`, `sidekick_react`, `comic_timing`, `roast`, `heckle`, `catchphrase_generate`/`catchphrase_callback`, `running_gag`, `debug_status`, `debug_chain`, `session_reset`
- **निर्धारित सुरक्षा और विश्वसनीयता स्तर:** जेएसओएन स्कीमा प्रवर्तन, 6-चरण होमो-ग्राफ/लीट्सपीक कठोर फ़िल्टर, उपमा और भाषा-अनुपालन गेट, सर्किट ब्रेकर और एक बंद `degraded_reason` संघ।

## मूड

प्रत्येक मूड एक रिक्त स्थान भरने वाले कंकाल प्रॉम्प्ट का उपयोग करता है जो मॉडल को एक अनुमानित, उच्च-गुणवत्ता वाले रूप में मजबूर करता है।

- **सूखा** - सपाट, न्यूनतम, दर्दनाक रूप से स्पष्ट (डिफ़ॉल्ट)
- **व्यंग्य** - स्नेही, तीक्ष्ण टिप्पणी, निर्णय/निदान लेबल
- **निराशावादी** - निराश, शांत रूप से क्रूर यथार्थवाद ("निश्चित रूप से:", "अनुमानित रूप से:")
- **शरारती** - चंचल, मजाकिया शरारत ("ओह हनी", "साहसी कदम")
- **अराजक** - जमीनी वाक्य, फिर अचानक बेतुका मोड़ ("रिपोर्ट के अनुसार...")
- **ज़ूमर** - टर्मिनल रूप से ऑनलाइन, क्रूर जेन-जेड व्यंग्य (प्रतिक्रिया, चुटकुला, कैप्स लॉक, टैग)

सभी मूड एमसीपी-वॉइस-साउंडबोर्ड (पाइपर की सिफारिश की जाती है) के माध्यम से आवाज + लय को प्राप्त करते हैं।

## आवश्यकताएं

- नोड.जेएस 22+
- **एक अनुमान बैकएंड:**
- **स्थानीय ओलामा (डिफ़ॉल्ट):** स्थानीय रूप से `qwen2.5:7b` के साथ चल रहा ओलामा (`ollama pull qwen2.5:7b`), **या**
- **गूगल जेमिनी एपीआई (`neon`):** `gemini-4-neon` के लिए `GEMINI_API_KEY` (या `GOOGLE_API_KEY`), **या**
- **गूगल कोलाब कंप्यूट यूनिट (`colab`):** `google-colab-cli` (लिनक्स पर `uv tool install google-colab-cli`, macOS, या विंडोज डब्ल्यूएसएल) उपलब्ध कंप्यूट यूनिट के साथ प्रमाणित।
- एमसीपी-वॉइस-साउंडबोर्ड स्थापित और चल रहा है (पाइपर बैकएंड की सिफारिश की जाती है, वैकल्पिक)।
- @modelcontextprotocol/sdk

## स्थापना

```bash
npm install @mcptoolshop/sensor-humor
# or install a local dev checkout
npm install /path/to/sensor-humor
```

### डॉकर

प्रत्येक रिलीज़ पर एक कंटेनर छवि जीएचसीआर पर प्रकाशित की जाती है। सेंसर-ह्यूमर एसटीडीआईओ पर एमसीपी बोलता है, इसलिए इसे इंटरैक्टिव रूप से चलाएं और इसे एक सुलभ ओलामा पर इंगित करें:

```bash
docker run -i --rm -e OLLAMA_HOST=http://host.docker.internal:11434 \
  ghcr.io/mcp-tool-shop-org/sensor-humor:latest
```

### अपने एमसीपी क्लाइंट को कॉन्फ़िगर करें

अपने क्लाइंट के एमसीपी कॉन्फ़िगरेशन (`claude_desktop_config.json`, कर्सर, वीएस कोड, या OpenCode) में सेंसर-ह्यूमर को एसटीडीआईओ सर्वर के रूप में पंजीकृत करें:

#### विकल्प ए: स्थानीय ओलामा (डिफ़ॉल्ट, शून्य क्लाउड आउटपुट)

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

#### विकल्प बी: जेमिनी 4 नियोन साइडकिक (गूगल एपीआई)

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

#### विकल्प सी: गूगल कोलाब कंप्यूट यूनिट (`google-colab-cli`)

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

सर्वर इस `env` ब्लॉक (या उस शेल से) से अपना कॉन्फ़िगरेशन पढ़ता है जो इसे लॉन्च करता है - यह स्वचालित रूप से `.env` फ़ाइल लोड नहीं करता है। समर्थित प्रत्येक चर के लिए [`.env.example`](.env.example) देखें। यदि आपने पैकेज को वैश्विक रूप से स्थापित किया है, तो `"command": "sensor-humor"` का उपयोग करें, जिसमें कोई `args` नहीं है।

## त्वरित शुरुआत

1. ओलामा शुरू करें:

```bash
ollama pull qwen2.5:7b
```

2. सेंसर-ह्यूमर एमसीपी सर्वर शुरू करें (एसटीडीआईओ परिवहन):

```bash
cd sensor-humor
SENSOR_HUMOR_DEBUG=true npm start
```

3. वॉइस-साउंडबोर्ड शुरू करें (पाइपर मोड):

```bash
cd ../mcp-voice-soundboard
VOICE_SOUNDBOARD_ENGINE=piper VOICE_SOUNDBOARD_PIPER_MODEL_DIR=/path/to/piper/models npm start
```

4. अपने एमसीपी क्लाइंट (क्लाउड कोड, कर्सर, आदि) में:
- दोनों सर्वर जोड़ें
- परीक्षण श्रृंखला:

```
mood_set(style: "roast")
roast(target: "800-line god function")
```

पाठ व्यंग्य लौटाया गया। यदि [एमसीपी-वॉइस-साउंडबोर्ड](https://github.com/mcp-tool-shop-org/mcp-voice-soundboard) भी कॉन्फ़िगर किया गया है, तो `voice_speak(mood: "roast")` मूड-उपयुक्त पाइपर्स लय के साथ इसे बोलता है।

## उपकरण

सभी उपकरण वर्तमान मूड को सत्र से प्राप्त करते हैं।

| उपकरण | हस्ताक्षर | विवरण |
|------|-----------|-------------|
| `mood_set` | `(style, direction?, autonomy?, voice_overrides?)` | सक्रिय चरित्र मूड (`dry`, `roast`, `chaotic`, `cheeky`, `cynic`, `zoomer`), वैकल्पिक शो रनर स्टेज निर्देशन, स्वायत्तता स्तर और आवाज स्लाइडर सेट करें। |
| `mood_get` | `()` | वर्तमान मूड, सक्रिय निर्देशन/स्वायत्तता, संबंध स्तर, चुटकुला गिनती, `allowed_techniques` और आधारभूत `voice`। |
| `sidekick_react` | `(moment, direction?, voice_overrides?)` | लाइव सत्र क्षण पर स्वायत्त चरित्र प्रतिक्रिया - बोले गए `line`, गुप्त `subtext`, चुने गए `device_used`, `delivery_beat` और वाक्य-अनुकूली `voice` लौटाता है। |
| `comic_timing` | `(text, technique?, voice_overrides?)` | हास्यपूर्ण वितरण के साथ फिर से लिखें (तीन का नियम, गलत दिशा, वृद्धि, कॉलबैक, कम करके आंकना, ऑटो) + `voice` लय। |
| `roast` | `(target, context?, technique?, voice_overrides?)` | वर्तमान मूड की आवाज में स्नेही व्यंग्य, 1-5 की गंभीरता + `voice` लय लौटाता है। वैकल्पिक तकनीक ओवरले वर्तमान मूड के लिए मान्य होना चाहिए। |
| `heckle` | `(target, technique?, voice_overrides?)` | संक्षिप्त, तीक्ष्ण चुटकुला + `voice` लय। वैकल्पिक तकनीक ओवरले, समान मूड×तकनीक मैट्रिक्स के रूप में व्यंग्य। |
| `catchphrase_generate` | `(context?)` | पुन: प्रयोज्य बिट बनाएं (सत्र में संग्रहीत) + `voice` लय। |
| `catchphrase_callback` | `()` | सबसे अधिक उपयोग किए जाने वाले वाक्यांश (या शून्य) का पुन: उपयोग करें + `voice` लय। |
| `running_gag` | `(setup, tag)` | एक आवर्ती बिट लगाएं जिसे साइडकिक बाद में वापस बुला सकता है (सुरक्षा-गेटेड)। `SENSOR_HUMOR_GAG_MIN_DISTANCE` मोड़ के बाद यह एक कॉलबैक उम्मीदवार बन जाता है; `SENSOR_HUMOR_GAG_MAX_FIRES` के बाद सेवानिवृत्त हो जाता है। |
| `debug_status` | `()` | लाइव बैकएंड स्वास्थ्य (ओलामा, जेमिनी नियोन, या कोलाब सीयू), चरित्र प्रोफ़ाइल/स्वायत्तता/संबंध स्थिति, फ़ॉलबैक/दर गणना और सत्र स्थिति। |
| `debug_chain` | `(limit?)` | अंतिम N प्रति-कॉल ट्रेस (उपकरण, मनोदशा, इनपुट, प्रॉम्प्ट फ़िंगरप्रिंट, पुन: प्रयास, सक्रिय किए गए सत्यापनकर्ता, विलंबता) — एक कॉल पीढ़ी पाइपलाइन का पुनर्निर्माण करती है। |
| `session_reset` | `()` | सभी सत्र स्थिति रीसेट करें (मनोदशा, दिशा, संबंध विषय, चुटकुले, अंश, वाक्यांश, ट्रेस, टर्न काउंटर)। |

**निम्न गुणवत्ता वाला आउटपुट (टाइप किया गया, मशीन-आधारित):** जब कोई उपकरण एक वास्तविक मॉडल पीढ़ी नहीं दे सकता है, तो वह एक पूर्वनिर्धारित पंक्ति और `degraded: true` के साथ-साथ एक **बंद सेट** से `degraded_reason` लौटाता है, जिस पर एक उपभोग करने वाला एजेंट पूरी तरह से प्रतिक्रिया कर सकता है: `safety-filter` (एक अपमानजनक/उपमा/मेटा-लीक को प्रतिस्थापित किया गया) · `language` (मॉडल लैटिन लिपि से हट गया और एक अंग्रेजी पंक्ति को प्रतिस्थापित किया गया — यह एक अनुरूपता में गिरावट है, सुरक्षा में नहीं) · `connection` · `timeout` · `model-not-found` · `auth` · `rate-limit` · `server` · `http` · `json-parse` · `validation` · `exhausted` · `unknown`। एक वास्तविक पीढ़ी में **कोई** `degraded` ध्वज नहीं होता है — इसकी अनुपस्थिति सकारात्मक संकेत है। **सभी** हास्य उपकरण इसमें शामिल हैं, जिसमें `catchphrase_callback` (एक सुरक्षा-आधारित प्रतिस्थापन स्मरण को चिह्नित किया गया है, इसे कभी भी वास्तविक के रूप में नहीं प्रस्तुत किया जाता है)। `roast`/`heckle` सक्रिय `mood` को भी प्रतिध्वनित करते हैं; `catchphrase_generate` `is_fresh` लौटाता है (`true` = नया, `false` = एक मौजूदा सत्र वाक्यांश का पुन: उपयोग)।

एक-कॉल स्वास्थ्य उत्तर के लिए `debug_status` को कॉल करें: लाइव पहुंच (साथ ही `unreachable_reason` जब डाउन हो — `connection` बनाम `auth` बनाम `timeout`), हल किया गया मॉडल/होस्ट/टाइमआउट, पीढ़ी के आंकड़े जिसमें `fallback_calls` (बैकएंड) **और** `safety_filter_fires` (कितनी बार सुरक्षा स्तर ने एक पंक्ति को प्रतिस्थापित किया) दोनों शामिल हैं, और एक `prompt_fingerprint` + `active_prompt_key` जो *सक्रिय* प्रॉम्प्ट टेक्स्ट + मॉडल को बांधते हैं ताकि आउटपुट में बदलाव को प्रॉम्प्ट-बनाम-मॉडल परिवर्तन के लिए जिम्मेदार ठहराया जा सके — और एक मौन प्रॉम्प्ट-संस्करण में गिरावट (एक अनुरोधित v2 जो v1 पर वापस चला गया) दिखाई दे।

## मनोदशा लय (पाइपर वॉइस)

प्रत्येक मनोदशा एक विशिष्ट पाइपर वॉइस + लय कॉन्फ़िगरेशन से मेल खाती है:

| मनोदशा | आवाज | लंबाई_स्केल | शोर_स्केल | शोर_डब्ल्यू_स्केल | वॉल्यूम | चरित्र |
|------|-------|-------------|-------------|---------------|--------|-----------|
| सूखा | en_GB-alan-medium | 1.15 | 0.3 | 0.3 | 0.9 | सपाट, थका हुआ, लयबद्ध |
| रोस्ट | en_US-ryan-high | 0.95 | 0.667 | 0.8 | 1.0 | आत्मविश्वासी व्यंग्य |
| अराजक | en_US-lessac-high | 0.88 | 0.8 | 0.9 | 1.1 | समाचार एंकर निरर्थक बातें कह रहा है |
| शरारती | en_GB-cori-high | 1.05 | 0.5 | 0.6 | 0.95 | गर्म, छेड़खानी, चंचल इशारा |
| निराशावादी | en_GB-alan-medium | 1.25 | 0.2 | 0.2 | 0.8 | ठंडा, सपाट, शून्य आश्चर्य |
| ज़ूमर | en_US-lessac-high | 0.90 | 0.85 | 0.9 | 1.15 | तेज़, ज़ोरदार, स्ट्रीमर ऊर्जा |

## पर्यावरण चर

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

## अवलोकनीयता और डिबगिंग

- प्रत्येक उपकरण कॉल लॉग करता है: भेजा गया प्रॉम्प्ट, कच्चा ओलामा प्रतिक्रिया, पार्स किया गया आउटपुट, सत्र अपडेट
- आवाज: डिबग लॉग मनोदशा के अनुसार लागू पाइपर पैरामीटर दिखाते हैं
- सब कुछ देखने के लिए `SENSOR_HUMOR_DEBUG=true` सेट करें

## गुणवत्ता नोट्स

- हास्य गुणवत्ता कंकाल-आधारित प्रॉम्प्ट इंजीनियरिंग से आती है, न कि किसी एक मॉडल नॉब से — प्रत्येक मनोदशा एक अनुमानित आकार को मजबूर करती है। अपने स्वयं के मॉडल/हार्डवेयर पर `scripts/ab-scorecard.ts` (SCORECARD.md में टेम्पलेट) के साथ हिट दर को मापें
- प्रॉम्प्ट-स्थिरता प्रतिगमन गेट (v1.2): v1 मनोदशा प्रॉम्प्ट **स्थिर** हैं (`tests/scorecard-frozen-prompts.test.ts` द्वारा पिन किया गया — किसी एक को बदलने के लिए, इसे `v2` पर बढ़ाएं, कभी भी सीधे संपादित न करें)। एक नियतात्मक **रूप + सुरक्षा** सुनहरा सेट + आंकड़े `npm test` में चलते हैं (कोई बैकएंड नहीं); `npm run scorecard` लाइव सांख्यिकीय विचलन जांच चलाता है — प्रति-मनोदशा हिट-दर विल्सन अंतराल पर एक तीन-मूल्य वाले PASS / FAIL / INCONCLUSIVE निर्णय और SPRT प्रारंभिक-रोक के साथ गेटेड है। यह संरचनात्मक अनुरूपता + सुरक्षा को मापता है, **न कि** हास्य (स्वचालित हास्य स्कोरिंग अविश्वसनीय है — सर्वश्रेष्ठ LLM-बनाम-मानव सहसंबंध ≈0.2)।
- उपमा/तुलना फ़िल्टर: पोस्ट-सत्यापन रेगुलर एक्सप्रेशन + पुन: प्रयास, फिर यदि कोई रिसाव बना रहता है तो मनोदशा-आधारित सुरक्षित फ़ॉलबैक।
- भाषा-अनुरूपता फ़िल्टर: हास्य अंग्रेजी में है, इसलिए एक गैर-लैटिन-स्क्रिप्ट गेट (एक सन्निहित विदेशी-शब्द रन **या** एक उच्च गैर-लैटिन अक्षर अनुपात, केवल अक्षरों पर गणना की जाती है) कोड-स्विच किए गए आउटपुट को चिह्नित करता है — उदाहरण के लिए, `qwen2.5:7b` मध्य-पंक्ति में चीनी में फिसल रहा है। पोस्ट-सत्यापन + एक अंग्रेजी-केवल पुन: प्रयास, फिर `degraded_reason: language` के साथ एक इनपुट-मुक्त अंग्रेजी फ़ॉलबैक (एक *अनुरूपता* में गिरावट, `safety-filter` से अलग, इसलिए यह सुरक्षा-फ़िल्टर फायर काउंटर के खिलाफ नहीं गिना जाता है)। केवल-पता लगाने वाला — उच्चारणित लैटिन उधार शब्द (`café`, `résumé`), विराम चिह्न, अंक और इमोजी कभी भी इसे ट्रिगर नहीं करते हैं।
- कठोर-भाषा फ़िल्टर: एक नियतात्मक शब्द-सूची रेगुलर एक्सप्रेशन **प्रत्येक** हास्य उपकरण (वाक्यांशों सहित) पर एक *अंतिम गेट* के रूप में चलता है, प्रत्येक पुन: प्रयास के बाद पुन: जांच की जाती है और किसी भी फ़ॉलबैक को लागू करने से पहले लागू किया जाता है। पहचान पथ पहले डी-ऑब्फस्केट करता है — NFKC + शून्य-चौड़ाई/बिडी स्ट्रिप + होमोलीफ़ फ़ोल्ड + लीट्सपीक फ़ोल्ड + इंट्रा-वर्ड-सेपरेटर स्ट्रिप + कॉम्बाइनिंग-मार्क स्ट्रिप — ताकि सामान्य बचाव (शून्य-चौड़ाई सम्मिलन, सिरिलिक/ग्रीक समान दिखने वाले, पूर्ण चौड़ाई, `r3tard`, `re-tard`, `retárd`) शब्द सीमा से आगे अपमानजनक शब्द को न आने दें। यह एक नियतात्मक **न्यूनतम स्तर** है, सुरक्षा जाल नहीं — ईमानदार अधिकतम सीमा के लिए सुरक्षा और विश्वास देखें।
- नियतात्मक: JSON स्कीमा प्रवर्तन, खराब आउटपुट पर पुन: प्रयास, सभी उपकरणों में मनोदशा विरासत लागू की जाती है
- आवाज: पाइपर मनोदशा के अनुसार लय पृथक्करण देता है (लंबाई/शोर/वॉल्यूम); कोकोरो फ़ॉलबैक केवल गति है
- केवल डेवलपर-उपकरण साइडकिक। हास्य व्यक्तिपरक है; यदि आवश्यक हो तो किसी भी मनोदशा को पर्यावरण के माध्यम से अक्षम करें या प्रॉम्प्ट को ट्यून करें।

## सुरक्षा और विश्वास

- **डिफ़ॉल्ट रूप से स्थानीय** — `127.0.0.1` के माध्यम से HTTP के ज़रिए ओलामा से संवाद करता है। `SENSOR_HUMOR_PROVIDER=neon` का उपयोग करने पर `https://` के माध्यम से Google के इंटरैक्शन API (डिफ़ॉल्ट रूप से `store: false`) से कनेक्ट होता है; `SENSOR_HUMOR_PROVIDER=colab` का उपयोग करने पर यह `google-colab-cli` के माध्यम से आपके प्रमाणित Google कोलाब रनटाइम के अंदर चलता है; `OLLAMA_HOST` को `OLLAMA_API_KEY` के साथ एक रिमोट सर्वर पर इंगित करने से **`https://` लागू होता है** और गैर-एन्क्रिप्टेड, गैर-लूपबैक `http://` पर कनेक्शन विफल हो जाता है (जब तक कि `SENSOR_HUMOR_ALLOW_INSECURE_HTTP=true` को स्पष्ट रूप से एक विश्वसनीय निजी टनल के लिए सेट नहीं किया जाता है)।
- **फ़ाइल सिस्टम** — डिफ़ॉल्ट रूप से कोई नहीं। `SENSOR_HUMOR_PERSIST=true` के साथ, यह एक मालिक-प्रतिबंधित फ़ाइल, `~/.sensor-humor/session.json` (POSIX पर `0700` निर्देशिका / `0600` फ़ाइल, 1 MiB प्री-पार्स कैप, `SENSOR_HUMOR_SESSION_DIR` के साथ निर्देशिका को ओवरराइड करें) पढ़ता/लिखता है, जिसमें केवल आपके सत्र की कॉमेडी स्थिति होती है — कोई क्रेडेंशियल नहीं। 24 घंटे के बाद स्वचालित रूप से समाप्त हो जाता है।
- **गुप्त जानकारी** — डिफ़ॉल्ट रूप से कोई नहीं। `OLLAMA_API_KEY`, `GEMINI_API_KEY` और `GOOGLE_API_KEY` को सख्ती से पर्यावरण चर से पढ़ा जाता है, केवल प्रमाणित हेडर के माध्यम से भेजा जाता है, और कभी भी लॉग, संग्रहीत या प्रतिध्वनित नहीं किया जाता है (`debug_status` केवल बूलियन उपस्थिति की रिपोर्ट करता है); `colab-runtime-proxy-token` JWT को stderr निदान से पहले साफ़ किया जाता है।
- **अप्रत्यक्ष प्रॉम्प्ट-इंजेक्शन सीमा** — MCP टूल आउटपुट आपके होस्ट LLM के संदर्भ विंडो में प्रवाहित होते हैं। अविश्वसनीय तृतीय-पक्ष टेक्स्ट (सार्वजनिक चैट, स्क्रैप की गई वेब पेज, अविश्वसनीय मुद्दे टिप्पणियाँ) को `sensor-humor` के माध्यम से डाउनस्ट्रीम सिमेंटिक मॉडरेशन के बिना एक विशेषाधिकार प्राप्त होस्ट एजेंट में रूट न करें।
- **कोई टेलीमेट्री नहीं** — कुछ भी एकत्र या भेजा नहीं जाता है।
- **डिफ़ॉल्ट रूप से सत्र स्थिति मेमोरी में होती है** — जब सर्वर प्रक्रिया बंद हो जाती है तो यह समाप्त हो जाती है; `SENSOR_HUMOR_PERSIST` के साथ डिस्क पर बने रहने का विकल्प चुनें।
- **इनपुट सैनिटाइजेशन** — प्रॉम्प्ट इंजेक्शन से पहले सभी उपयोगकर्ता-प्रदान किए गए टेक्स्ट को सामान्य और सैनिटाइज किया जाता है: यूनिकोड NFKC फ़ोल्ड, शून्य-चौड़ाई/बिडी/फ़ॉर्मेट वर्ण हटाए गए, सामान्य होमोोग्राफ़ को ASCII में परिवर्तित किया गया, नई लाइनें हटाई गईं, नियंत्रण वर्ण हटाए गए, लंबाई सीमित।
- **आउटपुट फ़िल्टरिंग (निर्धारित न्यूनतम + ईमानदार अधिकतम)** — एक base64-stored टर्म-लिस्ट रेगुलर एक्सप्रेशन प्रत्येक कॉमेडी टूल पर एक टर्मिनल सुरक्षा गेट के रूप में चलता है (प्रत्येक पुन: प्रयास के बाद फिर से जांच की जाती है, किसी भी फ़ॉलबैक से पहले लागू किया जाता है), और एक कॉलर-इनपुट फ़ॉलबैक एक स्थिर, इनपुट-मुक्त पंक्ति में बदल जाता है, बजाय एक प्रतिबंधित टोकन को प्रतिध्वनित करने के। पहचान पथ पहले डी-ऑब्फस्केट करता है, इसलिए सामान्य बचाव विफल हो जाते हैं: शून्य-चौड़ाई/बिडी सम्मिलन, होमोोग्राफ़ (सिरिलिक/ग्रीक/पूर्ण-चौड़ाई), लीट्सपीक (`r3tard`), इंट्रा-वर्ड विभाजक (`re-tard`, `r.e.t.a.r.d`), और संयोजन डायक्रिटिक्स (`retárd`)। दूषित प्रविष्टियों को लोड होने पर एक छेड़छाड़/विरासत में मिली सत्र से भी हटा दिया जाता है। **यह क्या नहीं करता है:** यह एक निर्धारित टर्म-लिस्ट फ़िल्टर है, न कि एक सीखा हुआ क्लासिफायर — यह सूची से बाहर/नवीन अपमानजनक विविधताओं, एकल-अक्षर रिक्ति (`r e t a r d`), ASCII-कला / स्थानिक अस्पष्टता, पूर्ण यूनिकोड-भ्रमित कवरेज, या सिमेंटिक/जेलब्रेक-क्लास हमलों से बचाव नहीं करता है। इसे एक स्थानीय देव-हास्य टूल के लिए सर्वोत्तम-प्रयास न्यूनतम के रूप में मानें, न कि अविश्वसनीय सार्वजनिक इनपुट के लिए मॉडरेशन गारंटी के रूप में।
- **टूल त्रुटि आकार** — रनटाइम/टूल त्रुटियां स्टूडियो स्ट्रक्चर्ड त्रुटि आकार (`{code, message, hint, retryable}`) लौटाती हैं; ध्यान दें कि *इनपुट-स्कीमा* सत्यापन त्रुटियां (जैसे, एक अमान्य `mood`) हैंडलर के चलने से पहले MCP SDK द्वारा पकड़ी जाती हैं और SDK की मानक `InvalidParams` त्रुटि के रूप में सामने आती हैं, न कि इस आकार के रूप में।

## आर्किटेक्चर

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

## विकास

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

## लाइसेंस

MIT

---

MCP टूल शॉप द्वारा निर्मित <a href="https://mcp-tool-shop.github.io/">MCP टूल शॉप</a
