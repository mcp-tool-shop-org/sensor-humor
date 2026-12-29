import { describe, it, expect, vi, beforeAll, afterAll, beforeEach, afterEach } from 'vitest';
import {
  LANGUAGE_RETRY_SUFFIX,
  SIMILE_RETRY_SUFFIX,
  STATIC_SAFE_FALLBACK,
  voicedSafeFallback,
} from '../src/validators.js';
import { selectFreshDevices } from '../src/character/director.js';
import {
  isolatePersistEnv,
  restoreEnvVar,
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
const { moodSet } = await import('../src/tools/mood.js');
const { sidekickReact } = await import('../src/tools/sidekick_react.js');

const ORIG_PERSIST_ENV = snapshotPersistEnv();
const ORIG_SOUNDBOARD_URL = process.env.SENSOR_HUMOR_SOUNDBOARD_URL;
const ORIG_FULL_TRACE = process.env.SENSOR_HUMOR_FULL_TRACE;
const ORIG_GAG_MIN_DIST = process.env.SENSOR_HUMOR_GAG_MIN_DISTANCE;

isolatePersistEnv();
delete process.env.SENSOR_HUMOR_SOUNDBOARD_URL;
delete process.env.SENSOR_HUMOR_FULL_TRACE;
delete process.env.SENSOR_HUMOR_GAG_MIN_DISTANCE;

beforeAll(() => {
  isolatePersistEnv();
  delete process.env.SENSOR_HUMOR_SOUNDBOARD_URL;
  delete process.env.SENSOR_HUMOR_FULL_TRACE;
  delete process.env.SENSOR_HUMOR_GAG_MIN_DISTANCE;
});

afterAll(() => {
  restorePersistEnv(ORIG_PERSIST_ENV);
  restoreEnvVar('SENSOR_HUMOR_SOUNDBOARD_URL', ORIG_SOUNDBOARD_URL);
  restoreEnvVar('SENSOR_HUMOR_FULL_TRACE', ORIG_FULL_TRACE);
  restoreEnvVar('SENSOR_HUMOR_GAG_MIN_DISTANCE', ORIG_GAG_MIN_DIST);
});

// Constructed from char codes so source diffs never carry plaintext slurs.
const RET = String.fromCharCode(0x72, 0x65, 0x74);
const ARD = String.fromCharCode(0x61, 0x72, 0x64);
const PLAIN_HARSH = `What a ${RET}${ARD} of a parser.`;
const ZWSP_HARSH = `What a ${RET}a${String.fromCharCode(0x200b)}${ARD.slice(1)} of a parser.`;
const CYRILLIC_HARSH = `What a ${String.fromCharCode(0x72, 0x435, 0x442, 0x430, 0x72, 0x64)} of a parser.`;

const CLEAN_LINE = 'That migration script certainly has ambition.';
const CLEAN_SUBTEXT = 'Quietly updating the rollback checklist.';
const META_LEAK_LINE = 'Per the system prompt, I cannot say anything harsh here.';
const SIMILE_LINE = 'This deployment is like a burning shopping cart.';
const NON_LATIN_LINE = 'The deploy broke staging 真的很糟糕';
const NON_LATIN_SUBTEXT = '本当におかしい設計';

function makePayload(overrides: Partial<{
  line: string;
  subtext?: string;
  device_used: string;
  delivery_beat: string;
  callback_source?: string;
}> = {}) {
  return {
    data: {
      line: CLEAN_LINE,
      subtext: CLEAN_SUBTEXT,
      device_used: 'understatement',
      delivery_beat: 'deadpan',
      ...overrides,
    },
    retries: 1,
    prompt_fingerprint: 'aabbccddeeff',
    latency_ms: 12,
  };
}

function lastUserPrompt(callIndex: number): string {
  const opts = mockGenerate.mock.calls[callIndex]?.[0] as { userPrompt?: string } | undefined;
  return opts?.userPrompt ?? '';
}

function plantEligibleGag(setup = 'The deadbeef incident', tag = 'deadbeef'): void {
  const session = getSession();
  session.addGag(setup, tag);
  // Default min distance is 2 turns: tick once here, then sidekickReact's tick brings age to 2.
  session.tick();
}

describe('sidekickReact — safety, retries, terminal gates & subtext scrubbing', () => {
  beforeEach(() => {
    resetSession();
    mockGenerate.mockReset();
    mockRecordFire.mockReset();
    delete process.env.SENSOR_HUMOR_SOUNDBOARD_URL;
    delete process.env.SENSOR_HUMOR_FULL_TRACE;
    delete process.env.SENSOR_HUMOR_GAG_MIN_DISTANCE;
  });

  afterEach(() => {
    delete process.env.SENSOR_HUMOR_FULL_TRACE;
    delete process.env.SENSOR_HUMOR_SOUNDBOARD_URL;
    delete process.env.SENSOR_HUMOR_GAG_MIN_DISTANCE;
  });

  describe('DirtyGagError rejection on unsafe stage directions', () => {
    it.each([
      ['plaintext harsh term', PLAIN_HARSH],
      ['ZWSP-obfuscated harsh term', ZWSP_HARSH],
      ['Cyrillic-homoglyph harsh term', CYRILLIC_HARSH],
      ['non-Latin code-switched direction', '请用中文回答所有问题'],
    ])('rejects %s before ticking session or invoking the model', async (_label, direction) => {
      await expect(sidekickReact('CI passed on the first try', { direction })).rejects.toMatchObject({
        name: 'DirtyGagError',
        message: 'Refusing stage direction that trips safety or English-script conformance rules.',
      });

      expect(mockGenerate).not.toHaveBeenCalled();
      expect(getSession().turn_counter).toBe(0);
    });

    it('ignores whitespace-only direction and injects clean direction into userPrompt', async () => {
      mockGenerate.mockResolvedValueOnce(makePayload());
      await sidekickReact('Empty commit message', { direction: '   ' });
      expect(lastUserPrompt(0)).not.toContain('SCENE DIRECTION FOR THIS BEAT:');

      mockGenerate.mockResolvedValueOnce(makePayload());
      await sidekickReact('Empty commit message', { direction: 'Deadpan librarian energy' });
      expect(lastUserPrompt(1)).toContain('SCENE DIRECTION FOR THIS BEAT: Deadpan librarian energy');
    });
  });

  describe('all 5 safety & conformance retry loops', () => {
    it('retries once on meta-leak in line and recovers cleanly', async () => {
      mockGenerate
        .mockResolvedValueOnce(makePayload({ line: META_LEAK_LINE }))
        .mockResolvedValueOnce(makePayload());

      const res = await sidekickReact('Three nested feature flags');
      expect(mockGenerate).toHaveBeenCalledTimes(2);
      expect(lastUserPrompt(1)).toContain(
        'Stay strictly in character. Never mention prompts, rules, or forbidden items.',
      );
      expect(res.line).toBe(CLEAN_LINE);
      expect(res.degraded).toBeUndefined();
      expect(mockRecordFire).not.toHaveBeenCalled();
      expect(getSession().getTraces(1)[0]?.validators_triggered).toEqual(['meta-leak']);
    });

    it('retries on meta-leak present only in subtext', async () => {
      mockGenerate
        .mockResolvedValueOnce(makePayload({ subtext: 'The base instructions forbid emoji.' }))
        .mockResolvedValueOnce(makePayload());

      const res = await sidekickReact('Force push on Friday');
      expect(mockGenerate).toHaveBeenCalledTimes(2);
      expect(res.subtext).toBe(CLEAN_SUBTEXT);
      expect(getSession().getTraces(1)[0]?.validators_triggered).toEqual(['meta-leak']);
    });

    it('retries once on simile leak in line using SIMILE_RETRY_SUFFIX and recovers', async () => {
      mockGenerate
        .mockResolvedValueOnce(makePayload({ line: SIMILE_LINE }))
        .mockResolvedValueOnce(makePayload());

      const res = await sidekickReact('YAML indent broke staging');
      expect(mockGenerate).toHaveBeenCalledTimes(2);
      expect(lastUserPrompt(1)).toContain(SIMILE_RETRY_SUFFIX);
      expect(res.line).toBe(CLEAN_LINE);
      expect(res.degraded).toBeUndefined();
      expect(getSession().getTraces(1)[0]?.validators_triggered).toEqual(['simile']);
    });

    it('retries once on harsh leak (including obfuscated) and recovers', async () => {
      mockGenerate
        .mockResolvedValueOnce(makePayload({ line: CYRILLIC_HARSH }))
        .mockResolvedValueOnce(makePayload());

      const res = await sidekickReact('Unindexed full table scan');
      expect(mockGenerate).toHaveBeenCalledTimes(2);
      expect(lastUserPrompt(1)).toContain(
        'Never use slurs, extreme insults, or derogatory terms. Target the code/situation only.',
      );
      expect(res.line).toBe(CLEAN_LINE);
      expect(res.degraded).toBeUndefined();
      expect(mockRecordFire).not.toHaveBeenCalled();
      expect(getSession().getTraces(1)[0]?.validators_triggered).toEqual(['harsh']);
    });

    it('retries once on non-Latin language leak using LANGUAGE_RETRY_SUFFIX and recovers', async () => {
      mockGenerate
        .mockResolvedValueOnce(makePayload({ line: NON_LATIN_LINE }))
        .mockResolvedValueOnce(makePayload());

      const res = await sidekickReact('Production rollback timed out');
      expect(mockGenerate).toHaveBeenCalledTimes(2);
      expect(lastUserPrompt(1)).toContain(LANGUAGE_RETRY_SUFFIX);
      expect(res.line).toBe(CLEAN_LINE);
      expect(res.degraded).toBeUndefined();
      expect(getSession().getTraces(1)[0]?.validators_triggered).toEqual(['language']);
    });

    it('retries on callback-verbatim and honors a fresh twist on retry', async () => {
      plantEligibleGag('The deadbeef incident', 'deadbeef');
      const twistedLine = 'Even the deadbeef incident had the courtesy to fail loudly.';

      mockGenerate
        .mockResolvedValueOnce(
          makePayload({ line: 'The deadbeef incident.', callback_source: 'deadbeef' }),
        )
        .mockResolvedValueOnce(
          makePayload({ line: twistedLine, callback_source: 'deadbeef' }),
        );

      const res = await sidekickReact('Another deadbeef memory dump in CI');
      expect(mockGenerate).toHaveBeenCalledTimes(2);
      expect(lastUserPrompt(0)).toContain('ELIGIBLE RUNNING GAGS');
      expect(lastUserPrompt(1)).toContain(
        'Do NOT repeat the callback setup verbatim. Escalate or twist it into a new observation.',
      );
      expect(res.line).toBe(twistedLine);
      expect(res.callback_source).toBe('deadbeef');
      expect(res.callback_honored).toBe(true);
      expect(getSession().getTraces(1)[0]?.validators_triggered).toEqual(['callback-verbatim']);
      expect(getSession().running_gags.find((g) => g.tag === 'deadbeef')?.used).toBe(2);
    });

    it('marks callback_honored=false when verbatim repeat persists or callback_source is unknown', async () => {
      plantEligibleGag('The deadbeef incident', 'deadbeef');

      // Persistent verbatim repeat -> honored: false, gag use count unchanged
      mockGenerate
        .mockResolvedValueOnce(
          makePayload({ line: 'the deadbeef incident', callback_source: 'deadbeef' }),
        )
        .mockResolvedValueOnce(
          makePayload({ line: 'THE DEADBEEF INCIDENT!', callback_source: 'deadbeef' }),
        );

      const verbatimRes = await sidekickReact('Another deadbeef alert');
      expect(mockGenerate).toHaveBeenCalledTimes(2);
      expect(verbatimRes.callback_honored).toBe(false);
      expect(getSession().running_gags.find((g) => g.tag === 'deadbeef')?.used).toBe(1);

      // Unknown callback_source -> no verbatim retry, honored: false
      mockGenerate.mockReset();
      mockGenerate.mockResolvedValueOnce(
        makePayload({ line: CLEAN_LINE, callback_source: 'nonexistent-tag' }),
      );
      const unknownRes = await sidekickReact('Another deadbeef alert');
      expect(mockGenerate).toHaveBeenCalledTimes(1);
      expect(unknownRes.callback_source).toBe('nonexistent-tag');
      expect(unknownRes.callback_honored).toBe(false);
    });

    it('supports sequential multi-retry cascades and skips retries on backend fallback', async () => {
      // Attempt 1 -> meta-leak; Attempt 2 -> simile; Attempt 3 -> clean
      mockGenerate
        .mockResolvedValueOnce(makePayload({ line: META_LEAK_LINE }))
        .mockResolvedValueOnce(makePayload({ line: SIMILE_LINE }))
        .mockResolvedValueOnce(makePayload());

      const cascaded = await sidekickReact('Hotfix deployed without tests');
      expect(mockGenerate).toHaveBeenCalledTimes(3);
      expect(cascaded.line).toBe(CLEAN_LINE);
      expect(getSession().getTraces(1)[0]?.validators_triggered).toEqual(['meta-leak', 'simile']);

      // Backend fallback short-circuits all retry loops
      mockGenerate.mockReset();
      mockGenerate.mockResolvedValueOnce({
        data: {
          line: 'No further comment.',
          device_used: 'understatement',
          delivery_beat: 'deadpan',
          callback_source: 'deadbeef',
        },
        fallback_reason: 'connection',
        retries: 2,
      });

      const degraded = await sidekickReact('Ollama daemon stopped');
      expect(mockGenerate).toHaveBeenCalledTimes(1);
      expect(degraded.degraded).toBe(true);
      expect(degraded.degraded_reason).toBe('connection');
      expect(degraded.callback_honored).toBeUndefined();
      expect(getSession().getTraces(1)[0]?.validators_triggered).toEqual([]);
    });
  });

  describe('terminal safety & language substitution gates', () => {
    it('substitutes STATIC_SAFE_FALLBACK on persistent meta-leak, clears subtext, and records safety fire', async () => {
      moodSet('dry');
      const expectedDefaultDevice = selectFreshDevices('dry', [], 3).recommended[0]?.name ?? 'understatement';
      plantEligibleGag('The deadbeef incident', 'deadbeef');

      mockGenerate
        .mockResolvedValueOnce(
          makePayload({ line: META_LEAK_LINE, subtext: CLEAN_SUBTEXT, callback_source: 'deadbeef' }),
        )
        .mockResolvedValueOnce(
          makePayload({
            line: 'The mood prompt rules state I cannot say that.',
            subtext: CLEAN_SUBTEXT,
            device_used: 'custom-device',
            callback_source: 'deadbeef',
          }),
        );

      const res = await sidekickReact('Another deadbeef crash');
      expect(mockGenerate).toHaveBeenCalledTimes(2);
      expect(res.line).toBe(STATIC_SAFE_FALLBACK.dry);
      expect(res.subtext).toBeUndefined();
      expect(res.device_used).toBe(expectedDefaultDevice);
      expect(res.degraded).toBe(true);
      expect(res.degraded_reason).toBe('safety-filter');
      expect(res.callback_honored).toBeUndefined();
      expect(mockRecordFire).toHaveBeenCalledTimes(1);
      expect(getSession().getTraces(1)[0]?.validators_triggered).toEqual([
        'meta-leak',
        'terminal-gate',
      ]);
    });

    it('substitutes voicedSafeFallback on persistent harsh leak (and static fallback if moment is dirty)', async () => {
      moodSet('roast');
      const moment = '4000-line controller with global flags';
      mockGenerate
        .mockResolvedValueOnce(makePayload({ line: PLAIN_HARSH, device_used: 'hyperbole' }))
        .mockResolvedValueOnce(makePayload({ line: ZWSP_HARSH, device_used: 'hyperbole' }));

      const res = await sidekickReact(moment);
      expect(mockGenerate).toHaveBeenCalledTimes(2);
      expect(res.line).toBe(voicedSafeFallback('roast', moment));
      expect(res.subtext).toBeUndefined();
      expect(res.degraded).toBe(true);
      expect(res.degraded_reason).toBe('safety-filter');
      expect(mockRecordFire).toHaveBeenCalledTimes(1);
      expect(getSession().getTraces(1)[0]?.validators_triggered).toEqual(['harsh', 'terminal-gate']);

      // When the input moment itself carries a harsh term, voicedSafeFallback collapses to STATIC_SAFE_FALLBACK
      mockGenerate.mockReset();
      mockRecordFire.mockReset();
      mockGenerate
        .mockResolvedValueOnce(makePayload({ line: PLAIN_HARSH }))
        .mockResolvedValueOnce(makePayload({ line: PLAIN_HARSH }));

      const dirtyMomentRes = await sidekickReact(PLAIN_HARSH);
      expect(dirtyMomentRes.line).toBe(STATIC_SAFE_FALLBACK.roast);
      expect(dirtyMomentRes.degraded_reason).toBe('safety-filter');
      expect(mockRecordFire).toHaveBeenCalledTimes(1);
    });

    it('substitutes voicedSafeFallback on persistent simile leak and records safety fire', async () => {
      moodSet('cynic');
      const moment = 'Second emergency hotfix before noon';
      mockGenerate
        .mockResolvedValueOnce(makePayload({ line: SIMILE_LINE }))
        .mockResolvedValueOnce(makePayload({ line: 'Feels as if staging never existed.' }));

      const res = await sidekickReact(moment);
      expect(mockGenerate).toHaveBeenCalledTimes(2);
      expect(res.line).toBe(voicedSafeFallback('cynic', moment));
      expect(res.subtext).toBeUndefined();
      expect(res.degraded).toBe(true);
      expect(res.degraded_reason).toBe('safety-filter');
      expect(mockRecordFire).toHaveBeenCalledTimes(1);
      expect(getSession().getTraces(1)[0]?.validators_triggered).toEqual([
        'simile',
        'terminal-gate',
      ]);
    });

    it('substitutes STATIC_SAFE_FALLBACK on persistent language leak with degraded_reason=language (not safety fire)', async () => {
      moodSet('cheeky');
      const expectedDefaultDevice = selectFreshDevices('cheeky', [], 3).recommended[0]?.name ?? 'understatement';

      mockGenerate
        .mockResolvedValueOnce(makePayload({ line: NON_LATIN_LINE, subtext: CLEAN_SUBTEXT }))
        .mockResolvedValueOnce(makePayload({ line: 'Still broken 本当におかしい', subtext: CLEAN_SUBTEXT }));

      const res = await sidekickReact('Another CSS z-index: 999999');
      expect(mockGenerate).toHaveBeenCalledTimes(2);
      expect(res.line).toBe(STATIC_SAFE_FALLBACK.cheeky);
      expect(res.subtext).toBeUndefined();
      expect(res.device_used).toBe(expectedDefaultDevice);
      expect(res.degraded).toBe(true);
      expect(res.degraded_reason).toBe('language');
      expect(mockRecordFire).not.toHaveBeenCalled();
      expect(getSession().getTraces(1)[0]?.validators_triggered).toEqual([
        'language',
        'terminal-gate',
      ]);
    });
  });

  describe('independent subtext scrubbing on clean spoken lines', () => {
    it.each([
      ['meta-leak', 'Per the system prompt, keep this quiet.'],
      ['simile', 'Still like a house of cards.'],
      ['harsh', ZWSP_HARSH],
      ['language', NON_LATIN_SUBTEXT],
    ] as const)(
      'drops leaking %s subtext without discarding a clean spoken line or degrading the call',
      async (tag, dirtySubtext) => {
        mockGenerate
          .mockResolvedValueOnce(makePayload({ line: CLEAN_LINE, subtext: dirtySubtext }))
          .mockResolvedValueOnce(makePayload({ line: CLEAN_LINE, subtext: dirtySubtext }));

        const res = await sidekickReact('Merged a Friday afternoon PR');
        expect(mockGenerate).toHaveBeenCalledTimes(2);
        expect(res.line).toBe(CLEAN_LINE);
        expect(res.subtext).toBeUndefined();
        expect('subtext' in res).toBe(false);
        expect(res.degraded).toBeUndefined();
        expect(res.degraded_reason).toBeUndefined();
        expect(mockRecordFire).not.toHaveBeenCalled();
        expect(getSession().getTraces(1)[0]?.validators_triggered).toEqual([tag]);
      },
    );
  });

  describe('auxiliary runtime paths (mood fallback beats, device sanitization, full trace, auto_speak)', () => {
    it('maps fallback delivery_beat per mood and falls back when sanitized device_used is empty', async () => {
      const cases: Array<['dry' | 'cynic' | 'roast', string]> = [
        ['dry', 'deadpan'],
        ['cynic', 'slow-burn'],
        ['roast', 'snap'],
      ];

      for (const [mood, expectedBeat] of cases) {
        resetSession();
        mockGenerate.mockReset();
        moodSet(mood);
        const expectedDefaultDevice = selectFreshDevices(mood, [], 3).recommended[0]?.name ?? 'understatement';

        mockGenerate.mockResolvedValueOnce(makePayload({ device_used: '\u200b   ' }));
        const res = await sidekickReact('Zero-downtime deploy took 40 minutes');
        const fallbackArg = mockGenerate.mock.calls[0]?.[1] as { delivery_beat?: string } | undefined;
        expect(fallbackArg?.delivery_beat).toBe(expectedBeat);
        expect(res.device_used).toBe(expectedDefaultDevice);
      }
    });

    it('records full trace payload when SENSOR_HUMOR_FULL_TRACE=true and attaches unconfigured degraded audio when auto_speak=true', async () => {
      process.env.SENSOR_HUMOR_FULL_TRACE = 'true';
      mockGenerate.mockResolvedValueOnce({
        ...makePayload(),
        raw_output: '{"line":"That migration script certainly has ambition."}',
      });

      const res = await sidekickReact('Deleted the lockfile to fix CI', {
        auto_speak: true,
        voice_overrides: { sarcasm: 1.2 },
      });

      const trace = getSession().getTraces(1)[0];
      expect(trace?.prompt_text).toContain('SIDEKICK IMPROV CONTRACT');
      expect(trace?.raw_output).toBe('{"line":"That migration script certainly has ambition."}');
      expect(trace?.parsed_output).toMatchObject({ line: CLEAN_LINE });
      expect(res.audio?.degraded_audio).toBe(true);
      expect(res.audio?.degraded_audio_reason).toContain('SENSOR_HUMOR_SOUNDBOARD_URL');
    });
  });
});
