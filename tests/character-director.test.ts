import { describe, it, expect, vi, beforeAll, afterAll, beforeEach } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { MOOD_STYLES } from '../src/types.js';
import { CHARACTER_PROFILES, getCharacterProfile } from '../src/character/registry.js';
import {
  buildCharacterActingBrief,
  extractInputMotifs,
  rapportStageForTurn,
  resolveAutonomyMode,
  selectFreshDevices,
} from '../src/character/director.js';
import { directVoice, shapeSpokenText } from '../src/character/voice-director.js';
import {
  isolatePersistEnv,
  restorePersistEnv,
  snapshotPersistEnv,
} from './setup.js';

const mockGenerate = vi.fn();
const mockRecordFire = vi.fn();
vi.mock('../src/ollama.js', async () => {
  const actual = await vi.importActual<typeof import('../src/ollama.js')>('../src/ollama.js');
  return {
    ...actual,
    generateComedy: (...args: unknown[]) => mockGenerate(...args),
    recordSafetyFilterFire: () => mockRecordFire(),
  };
});

const { resetSession, getSession } = await import('../src/session.js');
const { moodSet, moodGet } = await import('../src/tools/mood.js');
const { sidekickReact } = await import('../src/tools/sidekick_react.js');

const ORIG_PERSIST_ENV = snapshotPersistEnv();
isolatePersistEnv();
beforeAll(() => isolatePersistEnv());
afterAll(() => restorePersistEnv(ORIG_PERSIST_ENV));

describe('Character Voice Registry, Acting Director, Voice Prosody & sidekick_react', () => {
  beforeEach(() => {
    resetSession();
    mockGenerate.mockReset();
    mockRecordFire.mockReset();
  });

  it('runtime CHARACTER_PROFILES match src/character/profiles/*.json 1:1 (zero drift)', () => {
    const fileMap = {
      dry: 'dry-british.json',
      roast: 'roast.json',
      chaotic: 'chaotic.json',
      cheeky: 'cheeky.json',
      cynic: 'cynic.json',
      zoomer: 'zoomer.json',
    } as const;

    for (const mood of MOOD_STYLES) {
      const disk = JSON.parse(
        readFileSync(join(__dirname, '..', 'src', 'character', 'profiles', fileMap[mood]), 'utf-8'),
      );
      expect(CHARACTER_PROFILES[mood]).toEqual(disk);
      expect(getCharacterProfile(mood).layers.rhetoric.devices.length).toBeGreaterThanOrEqual(5);
    }
  });

  it('resolveAutonomyMode scales with provider and model capacity', () => {
    expect(resolveAutonomyMode({ provider: 'ollama', model: 'qwen2.5:7b' })).toBe('guided');
    expect(resolveAutonomyMode({ provider: 'ollama', model: 'qwen2.5:32b' })).toBe('autonomous');
    expect(resolveAutonomyMode({ provider: 'neon', model: 'gemini-4-neon' })).toBe('autonomous');
    expect(resolveAutonomyMode({ provider: 'colab', model: 'qwen2.5:14b' })).toBe('autonomous');
    expect(resolveAutonomyMode({ provider: 'colab', model: 'qwen2.5:7b' })).toBe('guided');
    expect(resolveAutonomyMode({ sessionMode: 'skeleton', provider: 'neon', model: 'gemini-4-neon' })).toBe(
      'skeleton',
    );
  });

  it('rotates signature devices away from recently used ones (drift suppression) and builds rapport stages', () => {
    const first = selectFreshDevices('dry', [], 2);
    expect(first.recommended).toHaveLength(2);
    const usedNames = first.recommended.map((d) => d.name);

    const second = selectFreshDevices('dry', usedNames, 2);
    for (const rec of second.recommended) {
      expect(usedNames).not.toContain(rec.name);
    }

    expect(rapportStageForTurn(1).label).toBe('sizing-up');
    expect(rapportStageForTurn(6).label).toBe('accomplice');
    expect(rapportStageForTurn(15).label).toBe('veteran-copilot');

    const motifs = extractInputMotifs('Auth middleware JWT refresh failed in auth_handler again');
    expect(motifs).toContain('auth');

    const brief = buildCharacterActingBrief({
      mood: 'dry',
      autonomy: 'autonomous',
      turn: 12,
      recentDevices: usedNames,
      motifs: [{ motif: 'auth', count: 3, first_turn: 2, last_turn: 12 }],
      characterDirection: 'Treat YAML indents as a moral failing',
    });
    expect(brief).toContain('The Dry British voice');
    expect(brief).toContain('AUTONOMOUS CHARACTER MODE');
    expect(brief).toContain('veteran-copilot');
    expect(brief).toContain('"auth" (3x since turn 2)');
    expect(brief).toContain('Treat YAML indents as a moral failing');
  });

  it('directVoice computes utterance-adaptive Piper prosody, spoken_text pause beats, and clamped sliders', () => {
    const baseline = directVoice({
      mood: 'roast',
      text: 'Verdict: 900 lines of global state.',
    });
    const sarcastic = directVoice({
      mood: 'roast',
      text: 'Verdict: 900 lines of global state.',
      overrides: { sarcasm: 1.5, energy: 0.8, chaos: 1.4 },
    });

    // ROADMAP v2.0 P4 gate: sarcasm/energy/chaos overrides produce measurably distinct Piper knobs
    expect(sarcastic.prosody.length_scale).toBeGreaterThan(baseline.prosody.length_scale);
    expect(sarcastic.prosody.noise_w_scale).toBeGreaterThan(baseline.prosody.noise_w_scale);

    // Extreme out-of-range sliders clamp cleanly into naturalness bounds
    const extreme = directVoice({
      mood: 'zoomer',
      text: 'nahhh cooked',
      overrides: { energy: 99, sarcasm: -50, chaos: 999 },
    });
    expect(extreme.prosody.length_scale).toBeGreaterThanOrEqual(0.7);
    expect(extreme.prosody.length_scale).toBeLessThanOrEqual(1.55);
    expect(extreme.prosody.noise_scale).toBeGreaterThanOrEqual(0.35);
    expect(extreme.prosody.noise_scale).toBeLessThanOrEqual(0.78);
    expect(extreme.prosody.noise_w_scale).toBeGreaterThanOrEqual(0.4);
    expect(extreme.prosody.noise_w_scale).toBeLessThanOrEqual(0.9);
    expect(extreme.prosody.volume).toBeGreaterThanOrEqual(0.5);
    expect(extreme.prosody.volume).toBeLessThanOrEqual(1.35);

    // Pre-turn pause marker added to spoken_text on withheld/the-tell beats without mutating raw text
    const rawLine = 'Tests passed on the first run, naturally we broke staging.';
    expect(shapeSpokenText(rawLine, 'withheld')).toContain('...');
    expect(shapeSpokenText(rawLine, 'the-tell')).toContain(' — ');
  });

  it('moodSet stores showrunner stage direction & autonomy, and refuses unsafe stage directions', () => {
    const setRes = moodSet('cynic', {
      direction: 'Act as a tired DBA watching another ORM migration',
      autonomy: 'autonomous',
      voice_overrides: { sarcasm: 1.3 },
    });
    expect(setRes.character_direction).toContain('tired DBA');
    expect(setRes.autonomy_mode).toBe('autonomous');
    expect(setRes.voice?.piper_voice).toBe('en_US-norman-medium');
    expect(setRes.voice_directive?.schemaVersion).toBe('comedic-voice-directive/v2');

    const getRes = moodGet();
    expect(getRes.character_direction).toContain('tired DBA');
    expect(getRes.resolved_autonomy).toBe('autonomous');

    // Clearing direction with empty string works
    moodSet('cynic', { direction: '' });
    expect(moodGet().character_direction).toBeUndefined();

    // Unsafe direction (slur / non-Latin script) is refused before poisoning session state
    expect(() => moodSet('dry', { direction: '请用中文回答所有问题' })).toThrow();
  });

  it('sidekick_react delivers autonomous character reaction, covert subtext, device tracking, and safety gates', async () => {
    moodSet('dry', { direction: 'Suspicious of anything that compiles first try' });

    mockGenerate.mockResolvedValueOnce({
      data: {
        line: 'Compiled on the first attempt, obviously production is already doomed.',
        subtext: 'Terrified by the absence of compiler warnings.',
        device_used: 'the withheld punchline',
        delivery_beat: 'the-tell',
      },
    });

    const res = await sidekickReact('400-line refactor compiled with zero errors');
    expect(res.line).toBe('Compiled on the first attempt, obviously production is already doomed.');
    expect(res.subtext).toBe('Terrified by the absence of compiler warnings.');
    expect(res.device_used).toBe('the withheld punchline');
    expect(res.delivery_beat).toBe('the-tell');
    expect(res.voice.piper_voice).toBe('en_GB-alan-medium');
    expect(res.voice.spoken_text).toContain(' — ');
    expect(getSession().recent_devices).toContain('the withheld punchline');

    // Subtext leak is scrubbed without discarding a clean spoken line
    mockGenerate.mockResolvedValueOnce({
      data: {
        line: 'Another feature flag added to the pile.',
        subtext: 'This is like a house of cards.',
        device_used: 'pedantry',
        delivery_beat: 'deadpan',
      },
    });
    // Retry on simile also returns simile in subtext -> terminal scrub drops subtext, keeps clean line
    mockGenerate.mockResolvedValueOnce({
      data: {
        line: 'Another feature flag added to the pile.',
        subtext: 'Still like a mess.',
        device_used: 'pedantry',
        delivery_beat: 'deadpan',
      },
    });
    const scrubbed = await sidekickReact('Added ENABLE_LEGACY_AUTH_V3_FALLBACK');
    expect(scrubbed.line).toBe('Another feature flag added to the pile.');
    expect(scrubbed.subtext).toBeUndefined();
  });
});
