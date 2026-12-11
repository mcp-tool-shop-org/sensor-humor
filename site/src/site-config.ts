import type { SiteConfig } from '@mcptoolshop/site-theme';

export const config: SiteConfig = {
  title: 'sensor-humor',
  description: 'MCP comedy sidekick — inhabited comedic characters powered by local Ollama, Gemini 4 Neon, or Google Colab Compute Units',
  logoBadge: 'SH',
  brandName: 'sensor-humor',
  repoUrl: 'https://github.com/mcp-tool-shop-org/sensor-humor',
  npmUrl: 'https://www.npmjs.com/package/@mcptoolshop/sensor-humor',
  footerText: 'MIT Licensed — built by <a href="https://mcp-tool-shop.github.io/" style="color:var(--color-muted);text-decoration:underline">MCP Tool Shop</a>',

  hero: {
    badge: 'MCP Tool',
    headline: 'sensor-humor',
    headlineAccent: 'comedy sidekick for LLMs.',
    description: 'Inhabited 5-layer comedic characters, scale-aware autonomy, session rapport, running gags, and utterance-adaptive Piper TTS voice direction — on local Ollama, Gemini 4 Neon, or Colab Compute Units.',
    primaryCta: { href: '#usage', label: 'Get started' },
    secondaryCta: { href: 'handbook/', label: 'Read the Handbook' },
    previews: [
      { label: 'Direct character', code: 'mood_set(style: "dry", direction: "suspicious of clean builds")' },
      { label: 'Improv reaction', code: 'sidekick_react(moment: "400-line refactor compiled first try")' },
      { label: 'Running gag', code: 'running_gag(setup: "the flaky test", tag: "flaky")' },
    ],
  },

  sections: [
    {
      kind: 'features',
      id: 'features',
      title: 'Features',
      subtitle: 'Character-driven comedy engineering, not joke vending.',
      features: [
        { title: '6 Inhabited Characters', desc: 'Dry, roast, chaotic, cheeky, cynic, zoomer — each backed by a 5-layer Character Voice Profile (Psyche, Theme, Rhetoric, Delivery, Stance) with rhetorical device rotation.' },
        { title: 'Local, Neon, or Colab CUs', desc: 'Run local Ollama (qwen2.5:7b) by default, drop in GEMINI_API_KEY for Gemini 4 Neon (gemini-4-neon, stateless store:false), or burn bundled Google Colab Compute Units on a T4/L4/A100 GPU with capacity fallback.' },
        { title: 'Scale-Aware Autonomy', desc: 'SENSOR_HUMOR_AUTONOMY keeps 7B models structurally guided while unlocking autonomous character improv and showrunner stage direction on Neon and 14B+ Colab GPUs.' },
        { title: 'Utterance-Adaptive Voice', desc: 'Every output returns dynamic Piper ONNX VITS prosody, acting cues, pre-turn comic pause scripts (spoken_text), and tunable energy/sarcasm/chaos sliders.' },
        { title: '12 Tools + 4-Hint Annotations', desc: 'mood_set/mood_get, sidekick_react, comic_timing, roast, heckle, catchphrase_generate/catchphrase_callback, running_gag, debug_status, debug_chain, session_reset.' },
        { title: 'Deterministic + Honest Safety', desc: 'JSON schema enforcement, 6-stage homoglyph/leetspeak safety floor, HTTPS remote-credential enforcement, and a typed degraded_reason signal.' },
      ],
    },
    {
      kind: 'code-cards',
      id: 'usage',
      title: 'Usage',
      cards: [
        {
          title: 'MCP Client Config (Local Ollama)',
          code: '{\n  "mcpServers": {\n    "sensor-humor": {\n      "command": "npx",\n      "args": ["-y", "@mcptoolshop/sensor-humor"],\n      "env": { "SENSOR_HUMOR_MODEL": "qwen2.5:7b" }\n    }\n  }\n}',
        },
        {
          title: 'Neon (Google API) or Colab CUs',
          code: '// Gemini 4 Neon sidekick:\n"env": { "SENSOR_HUMOR_PROVIDER": "neon", "GEMINI_API_KEY": "..." }\n\n// Or burn Google Colab Compute Units (T4 default, or L4,T4 fallback):\n"env": { "SENSOR_HUMOR_PROVIDER": "colab", "SENSOR_HUMOR_COLAB_GPU": "T4" }',
        },
        { title: 'Pull default local model', code: 'ollama pull qwen2.5:7b' },
        {
          title: 'Direct the character & react',
          code: 'mood_set(style: "dry", direction: "suspicious of clean builds")\nsidekick_react(moment: "400-line refactor compiled first try")\n// -> { line: "...", subtext: "...", delivery_beat: "the-tell", voice: { ... } }',
        },
        {
          title: 'Roast with technique & voice sliders',
          code: 'roast(target: "global mutable state", context: "code", technique: "misdirection", voice_overrides: { sarcasm: 1.4 })',
        },
        {
          title: 'Voice it (mcp-voice-soundboard)',
          code: '// Pass utterance-shaped spoken_text + dynamic Piper prosody\nvoice_speak({ text: result.voice.spoken_text, mood: "dry" })',
        },
      ],
    },
  ],
};
