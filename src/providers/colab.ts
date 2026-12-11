/**
 * Google Colab Compute Units provider (`google-colab-cli`).
 *
 * Lets operators spend bundled Google AI / Colab Pro Compute Units on a warm GPU VM (`T4` default,
 * or `auto` / comma-separated fallback chain like `L4,T4`, plus `A100`, `G4`, `CPU`) without
 * exposing any external proxy/tunnel (100% compliant with Colab managed-runtime ToS):
 *   1. Attaches to an active Colab session (`SENSOR_HUMOR_COLAB_SESSION`, default `sensor-humor`)
 *      or auto-provisions one (`colab new -s <name> --gpu <gpu>`) after checking `colab usage`
 *      against `SENSOR_HUMOR_COLAB_MIN_BALANCE` and `SENSOR_HUMOR_COLAB_MAX_RATE`.
 *   2. Bootstraps a persistent background `ollama serve` daemon inside the Colab VM (`127.0.0.1:11434`,
 *      including the `zstd` dependency check Colab images require) and pulls `SENSOR_HUMOR_MODEL`
 *      (default `qwen2.5:14b` — double the capacity of local 7B, comfortable on L4/T4).
 *   3. Executes each comedy generation via `colab exec -s <name>` over stdin using a base64-encoded
 *      JSON payload and sentinel markers (zero shell/IPython interpolation of user text, immune to
 *      CLI update banners).
 *   4. Compensator: if this server process provisioned the Colab VM (`_ownedSession`), graceful
 *      shutdown runs `colab stop -s <name>` by default (`SENSOR_HUMOR_COLAB_STOP_ON_EXIT`) so closing
 *      an MCP host never leaves an orphan GPU VM burning Compute Units.
 */

import { spawn } from 'node:child_process';
import type { DegradedReason } from '../types.js';

export const DEFAULT_COLAB_MODEL = 'qwen2.5:14b';
export const DEFAULT_COLAB_SESSION = 'sensor-humor';
export const DEFAULT_COLAB_GPU: ColabGpu = 'T4';
export const AUTO_COLAB_GPU_CHAIN: readonly ColabGpu[] = ['T4', 'L4'];
export const COLAB_GPUS = ['T4', 'L4', 'A100', 'G4', 'H100', 'CPU'] as const;
export type ColabGpu = (typeof COLAB_GPUS)[number];

/** Cards whose `google-colab-cli` shape matrix supports `--high-mem` (`L4`/`G4` are Standard-only). */
const HIGH_MEM_CAPABLE_GPUS: ReadonlySet<ColabGpu> = new Set(['T4', 'A100', 'CPU']);

const DEFAULT_MIN_BALANCE_CU = 1.0;
const SENTINEL_START = '__SENSOR_HUMOR_JSON_START__';
const SENTINEL_END = '__SENSOR_HUMOR_JSON_END__';

export class ColabBackendError extends Error {
  readonly reason: DegradedReason;

  constructor(message: string, reason: DegradedReason) {
    super(scrubColabSecrets(message));
    this.name = 'ColabBackendError';
    this.reason = reason;
  }
}

/**
 * Scrub Colab runtime proxy JWTs or OAuth tokens from CLI stderr/stdout before logging or
 * surfacing in diagnostics (`colab` CLI can print `colab-runtime-proxy-token=<jwt>` on error).
 */
export function scrubColabSecrets(text: string): string {
  return text
    .replace(/colab-runtime-proxy-token=[^\s&"'\]]+/gi, 'colab-runtime-proxy-token=[REDACTED]')
    .replace(/access_token=[^\s&"'\]]+/gi, 'access_token=[REDACTED]')
    .replace(/Bearer\s+[A-Za-z0-9._~+/-]+=*/gi, 'Bearer [REDACTED]');
}

export interface ColabUsageInfo {
  balance_cu: number | null;
  rate_cu_per_hr: number | null;
  active_assignments: number | null;
}

export function parseColabUsage(output: string): ColabUsageInfo {
  const balMatch = output.match(/balance:\s*([\d.]+)/i);
  const rateMatch = output.match(/rate:\s*([\d.]+)\s*\/\s*h/i);
  const assignMatch = output.match(/assignments:\s*(\d+)/i);
  const parseNum = (m: RegExpMatchArray | null): number | null => {
    if (!m) return null;
    const n = Number.parseFloat(m[1]);
    return Number.isFinite(n) ? n : null;
  };
  return {
    balance_cu: parseNum(balMatch),
    rate_cu_per_hr: parseNum(rateMatch),
    active_assignments: assignMatch ? Number.parseInt(assignMatch[1], 10) : null,
  };
}

export function sessionExistsInList(output: string, sessionName: string): boolean {
  const escaped = sessionName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`(?:^|\\s|\\|)${escaped}(?:\\s|\\||$)`, 'm').test(output);
}

export function getColabSessionName(): string {
  const raw = process.env.SENSOR_HUMOR_COLAB_SESSION?.trim();
  if (!raw || !/^[A-Za-z0-9._-]{1,48}$/.test(raw)) return DEFAULT_COLAB_SESSION;
  return raw;
}

export function getColabGpuChain(): ColabGpu[] {
  const raw = process.env.SENSOR_HUMOR_COLAB_GPU?.trim().toUpperCase();
  if (!raw) return [DEFAULT_COLAB_GPU];
  if (raw === 'AUTO') return [...AUTO_COLAB_GPU_CHAIN];

  const parsed: ColabGpu[] = [];
  for (const part of raw.split(',')) {
    const token = part.trim();
    if (token && (COLAB_GPUS as readonly string[]).includes(token) && !parsed.includes(token as ColabGpu)) {
      parsed.push(token as ColabGpu);
    }
  }
  return parsed.length > 0 ? parsed : [DEFAULT_COLAB_GPU];
}

export function getColabGpu(): ColabGpu {
  return getColabGpuChain()[0];
}

export function getColabHighMem(): boolean {
  return process.env.SENSOR_HUMOR_COLAB_HIGH_MEM === 'true';
}

export function getColabAutoStart(): boolean {
  const raw = process.env.SENSOR_HUMOR_COLAB_AUTO_START?.trim().toLowerCase();
  if (raw === 'false' || raw === '0') return false;
  return true;
}

export function getColabStopOnExit(): boolean {
  const raw = process.env.SENSOR_HUMOR_COLAB_STOP_ON_EXIT?.trim().toLowerCase();
  if (raw === 'false' || raw === '0') return false;
  return true;
}

export function getColabMinBalance(): number {
  const raw = process.env.SENSOR_HUMOR_COLAB_MIN_BALANCE;
  if (raw === undefined) return DEFAULT_MIN_BALANCE_CU;
  const n = Number.parseFloat(raw);
  return Number.isFinite(n) && n >= 0 ? n : DEFAULT_MIN_BALANCE_CU;
}

export function getColabMaxRate(): number | null {
  const raw = process.env.SENSOR_HUMOR_COLAB_MAX_RATE;
  if (raw === undefined || raw.trim() === '') return null;
  const n = Number.parseFloat(raw);
  return Number.isFinite(n) && n > 0 ? n : null;
}

export interface ColabExecResult {
  code: number;
  stdout: string;
  stderr: string;
}

export type ColabExecutor = (
  args: string[],
  opts?: { stdin?: string; timeoutMs?: number },
) => Promise<ColabExecResult>;

function spawnCommand(
  cmd: string,
  args: string[],
  opts: { stdin?: string; timeoutMs?: number } = {},
): Promise<ColabExecResult & { enoent?: boolean }> {
  const timeoutMs = opts.timeoutMs ?? 30_000;
  return new Promise((resolve, reject) => {
    const child = spawn(cmd, args, { stdio: ['pipe', 'pipe', 'pipe'], windowsHide: true });
    let stdout = '';
    let stderr = '';
    let settled = false;

    const timer = setTimeout(() => {
      if (settled) return;
      settled = true;
      child.kill('SIGKILL');
      reject(new ColabBackendError(`Colab CLI timeout after ${timeoutMs}ms`, 'timeout'));
    }, timeoutMs);
    timer.unref?.();

    child.stdout.setEncoding('utf-8');
    child.stderr.setEncoding('utf-8');
    child.stdout.on('data', (chunk: string) => {
      stdout += chunk;
    });
    child.stderr.on('data', (chunk: string) => {
      stderr += chunk;
    });

    child.on('error', (err: NodeJS.ErrnoException) => {
      clearTimeout(timer);
      if (settled) return;
      settled = true;
      if (err.code === 'ENOENT') {
        resolve({ code: 127, stdout: '', stderr: err.message, enoent: true });
        return;
      }
      reject(new ColabBackendError(`Failed to run colab CLI: ${err.message}`, 'connection'));
    });

    child.on('close', (code) => {
      clearTimeout(timer);
      if (settled) return;
      settled = true;
      resolve({ code: code ?? 1, stdout, stderr: scrubColabSecrets(stderr) });
    });

    if (opts.stdin !== undefined) {
      child.stdin.write(opts.stdin, 'utf-8');
    }
    child.stdin.end();
  });
}

const defaultExecutor: ColabExecutor = async (args, opts = {}) => {
  const configuredBin = process.env.SENSOR_HUMOR_COLAB_BIN?.trim();
  if (configuredBin) {
    const res = await spawnCommand(configuredBin, args, opts);
    if (res.enoent) {
      throw new ColabBackendError(
        `Configured SENSOR_HUMOR_COLAB_BIN="${configuredBin}" was not found.`,
        'connection',
      );
    }
    return res;
  }

  // Try direct `colab` binary first (native Linux/macOS, or custom shim on PATH).
  const direct = await spawnCommand('colab', args, opts);
  if (!direct.enoent) return direct;

  // On Windows, `google-colab-cli` runs inside WSL (`uv tool install google-colab-cli`).
  // Pass arguments as positional `$@` to `exec colab "$@"` so no shell expansion occurs.
  if (process.platform === 'win32') {
    const wsl = await spawnCommand('wsl', ['-e', 'bash', '-lc', 'exec colab "$@"', '--', ...args], opts);
    if (!wsl.enoent) return wsl;
  }

  throw new ColabBackendError(
    'google-colab-cli (`colab`) not found on PATH (or WSL). Install via: uv tool install google-colab-cli',
    'connection',
  );
};

let _executor: ColabExecutor = defaultExecutor;
let _ownedSession: string | null = null;
let _activeGpu: ColabGpu | null = null;
const _warmModels = new Set<string>();
let _lastUsage: ColabUsageInfo = { balance_cu: null, rate_cu_per_hr: null, active_assignments: null };

/** Test seam to mock CLI execution without touching live OAuth or billing Colab Compute Units. */
export function setColabExecutorForTest(fn: ColabExecutor | null): void {
  _executor = fn ?? defaultExecutor;
}

export function resetColabStateForTest(): void {
  _ownedSession = null;
  _activeGpu = null;
  _warmModels.clear();
  _lastUsage = { balance_cu: null, rate_cu_per_hr: null, active_assignments: null };
}

function isCapacityFailure(stderr: string, stdout: string): boolean {
  const combined = `${stderr}\n${stdout}`;
  return /503|412|capacity|unavailable|exhausted|precondition failed|cannot assign|no backend|too many sessions/i.test(
    combined,
  );
}

function classifyColabCliFailure(stderr: string, stdout: string): DegradedReason {
  const combined = `${stderr}\n${stdout}`;
  if (/401|403|unauthenticated|oauth|login|credentials|token/i.test(combined)) return 'auth';
  if (/insufficient|compute units|balance|quota|rate limit|429/i.test(combined)) return 'rate-limit';
  if (/service unavailable|503|502|500|precondition failed/i.test(combined)) return 'server';
  if (/timeout/i.test(combined)) return 'timeout';
  return 'connection';
}

export async function readColabUsage(timeoutMs = 10_000): Promise<ColabUsageInfo> {
  const res = await _executor(['usage'], { timeoutMs });
  if (res.code !== 0) {
    throw new ColabBackendError(
      `colab usage exited ${res.code}: ${res.stderr || res.stdout}`,
      classifyColabCliFailure(res.stderr, res.stdout),
    );
  }
  _lastUsage = parseColabUsage(res.stdout);
  return _lastUsage;
}

async function ensureColabSession(timeoutMs = 60_000): Promise<string> {
  const session = getColabSessionName();
  const listRes = await _executor(['sessions'], { timeoutMs: Math.min(timeoutMs, 15_000) });
  if (listRes.code !== 0) {
    throw new ColabBackendError(
      `colab sessions exited ${listRes.code}: ${listRes.stderr || listRes.stdout}`,
      classifyColabCliFailure(listRes.stderr, listRes.stdout),
    );
  }
  if (sessionExistsInList(listRes.stdout, session)) {
    return session;
  }

  if (!getColabAutoStart()) {
    throw new ColabBackendError(
      `Colab session "${session}" is not running and SENSOR_HUMOR_COLAB_AUTO_START=false. Start it with: colab new -s ${session} --gpu ${getColabGpu()}`,
      'connection',
    );
  }

  // Preflight Compute-Unit balance and rate caps before opening a billable GPU VM.
  const usage = await readColabUsage(Math.min(timeoutMs, 15_000));
  const minBalance = getColabMinBalance();
  if (usage.balance_cu !== null && usage.balance_cu < minBalance) {
    throw new ColabBackendError(
      `Colab Compute Unit balance (${usage.balance_cu} CU) is below SENSOR_HUMOR_COLAB_MIN_BALANCE (${minBalance} CU); refusing to allocate a VM.`,
      'rate-limit',
    );
  }
  const maxRate = getColabMaxRate();
  if (maxRate !== null && usage.rate_cu_per_hr !== null && usage.rate_cu_per_hr > maxRate) {
    throw new ColabBackendError(
      `Current Colab usage rate (${usage.rate_cu_per_hr} CU/hr) exceeds SENSOR_HUMOR_COLAB_MAX_RATE (${maxRate} CU/hr).`,
      'rate-limit',
    );
  }

  const gpuChain = getColabGpuChain();
  const wantHighMem = getColabHighMem();
  let lastFail: ColabExecResult | null = null;

  for (let i = 0; i < gpuChain.length; i++) {
    const gpu = gpuChain[i];
    const newArgs = ['new', '-s', session];
    if (gpu !== 'CPU') {
      newArgs.push('--gpu', gpu);
    }
    if (wantHighMem && HIGH_MEM_CAPABLE_GPUS.has(gpu)) {
      newArgs.push('--high-mem');
    }

    const createRes = await _executor(newArgs, { timeoutMs });
    if (createRes.code === 0) {
      _ownedSession = session;
      _activeGpu = gpu;
      return session;
    }

    lastFail = createRes;
    const canFallback = i < gpuChain.length - 1 && isCapacityFailure(createRes.stderr, createRes.stdout);
    if (!canFallback) {
      throw new ColabBackendError(
        `colab new (${gpu}) failed (${createRes.code}): ${createRes.stderr || createRes.stdout}`,
        classifyColabCliFailure(createRes.stderr, createRes.stdout),
      );
    }
  }

  throw new ColabBackendError(
    `colab new failed across [${gpuChain.join(', ')}] (${lastFail?.code ?? 1}): ${lastFail?.stderr || lastFail?.stdout || 'unavailable'}`,
    classifyColabCliFailure(lastFail?.stderr ?? '', lastFail?.stdout ?? ''),
  );
}

function buildBootstrapPython(model: string): string {
  const modelB64 = Buffer.from(model, 'utf-8').toString('base64');
  return [
    'import base64, json, shutil, subprocess, time, urllib.request',
    `MODEL = base64.b64decode("${modelB64}").decode("utf-8")`,
    'def tags():',
    '    with urllib.request.urlopen("http://127.0.0.1:11434/api/tags", timeout=2) as r:',
    '        return json.loads(r.read().decode("utf-8")).get("models", [])',
    'ready = False',
    'try:',
    '    models = tags()',
    '    ready = True',
    'except Exception:',
    '    models = []',
    'if not ready:',
    '    if shutil.which("zstd") is None and shutil.which("apt-get") is not None:',
    '        subprocess.run(["apt-get", "update", "-qq"], check=False)',
    '        subprocess.run(["apt-get", "install", "-y", "-qq", "zstd", "curl"], check=False)',
    '    if shutil.which("ollama") is None:',
    '        subprocess.check_call("curl -fsSL https://ollama.com/install.sh | sh", shell=True)',
    '    subprocess.Popen(["ollama", "serve"], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)',
    '    for _ in range(30):',
    '        try:',
    '            models = tags()',
    '            ready = True',
    '            break',
    '        except Exception:',
    '            time.sleep(1)',
    'if not ready:',
    '    raise RuntimeError("ollama daemon inside Colab VM did not become ready")',
    'names = [m.get("name", "") or m.get("model", "") for m in models]',
    'if not any(n == MODEL or n == f"{MODEL}:latest" or n.startswith(f"{MODEL}:") for n in names):',
    '    subprocess.check_call(["ollama", "pull", MODEL])',
    `print("${SENTINEL_START}" + json.dumps({"ok": True, "model": MODEL}) + "${SENTINEL_END}")`,
  ].join('\n');
}

function buildChatPython(payload: Record<string, unknown>): string {
  const payloadB64 = Buffer.from(JSON.stringify(payload), 'utf-8').toString('base64');
  return [
    'import base64, urllib.request',
    `BODY = base64.b64decode("${payloadB64}")`,
    'req = urllib.request.Request(',
    '    "http://127.0.0.1:11434/api/chat",',
    '    data=BODY,',
    '    headers={"Content-Type": "application/json"},',
    '    method="POST",',
    ')',
    'with urllib.request.urlopen(req, timeout=60) as resp:',
    '    raw = resp.read().decode("utf-8")',
    `print("${SENTINEL_START}" + raw + "${SENTINEL_END}")`,
  ].join('\n');
}

function extractSentinelJson(stdout: string): string {
  const startIdx = stdout.lastIndexOf(SENTINEL_START);
  if (startIdx === -1) {
    throw new SyntaxError('Missing Colab JSON start sentinel in kernel output');
  }
  const bodyStart = startIdx + SENTINEL_START.length;
  const endIdx = stdout.indexOf(SENTINEL_END, bodyStart);
  if (endIdx === -1) {
    throw new SyntaxError('Missing Colab JSON end sentinel in kernel output');
  }
  return stdout.slice(bodyStart, endIdx).trim();
}

async function ensureColabOllamaReady(session: string, model: string, timeoutMs: number): Promise<void> {
  const key = `${session}::${model}`;
  if (_warmModels.has(key)) return;

  const bootstrapTimeout = Math.max(timeoutMs, 120_000);
  const res = await _executor(['exec', '-s', session], {
    stdin: buildBootstrapPython(model),
    timeoutMs: bootstrapTimeout,
  });
  if (res.code !== 0) {
    throw new ColabBackendError(
      `Colab VM Ollama bootstrap failed (${res.code}): ${res.stderr || res.stdout}`,
      classifyColabCliFailure(res.stderr, res.stdout),
    );
  }
  extractSentinelJson(res.stdout);
  _warmModels.add(key);
}

export interface ColabChatRequest {
  model: string;
  systemPrompt: string;
  userPrompt: string;
  jsonSchema: Record<string, unknown>;
  temperature: number;
  topP: number;
  topK: number;
  mirostat: number;
  mirostatTau: number;
  numPredict: number;
  timeoutMs: number;
}

export interface ColabChatResponse {
  content: string;
  tokensIn: number;
  tokensOut: number;
}

export async function chatColab(req: ColabChatRequest): Promise<ColabChatResponse> {
  const session = await ensureColabSession(Math.max(req.timeoutMs, 60_000));
  await ensureColabOllamaReady(session, req.model, req.timeoutMs);

  const ollamaPayload = {
    model: req.model,
    stream: false,
    keep_alive: '30m',
    messages: [
      { role: 'system', content: req.systemPrompt },
      { role: 'user', content: req.userPrompt },
    ],
    format: req.jsonSchema,
    options: {
      temperature: req.temperature,
      top_p: req.topP,
      top_k: req.topK,
      mirostat: req.mirostat,
      mirostat_tau: req.mirostatTau,
      num_predict: req.numPredict,
    },
  };

  const execRes = await _executor(['exec', '-s', session], {
    stdin: buildChatPython(ollamaPayload),
    timeoutMs: req.timeoutMs,
  });
  if (execRes.code !== 0) {
    // Kernel may have restarted or VM preempted — force re-bootstrap next turn.
    _warmModels.delete(`${session}::${req.model}`);
    throw new ColabBackendError(
      `colab exec failed (${execRes.code}): ${execRes.stderr || execRes.stdout}`,
      classifyColabCliFailure(execRes.stderr, execRes.stdout),
    );
  }

  const envelopeRaw = extractSentinelJson(execRes.stdout);
  const envelope = JSON.parse(envelopeRaw) as {
    message?: { content?: string };
    prompt_eval_count?: number;
    eval_count?: number;
    error?: string;
  };
  if (envelope.error) {
    const reason: DegradedReason = /not found/i.test(envelope.error) ? 'model-not-found' : 'server';
    throw new ColabBackendError(`Colab VM Ollama error: ${envelope.error}`, reason);
  }

  return {
    content: envelope.message?.content ?? '',
    tokensIn: envelope.prompt_eval_count ?? 0,
    tokensOut: envelope.eval_count ?? 0,
  };
}

export async function probeColab(
  model: string,
  timeoutMs = 5000,
): Promise<{
  reachable: boolean;
  model_available: boolean;
  model: string;
  reason?: DegradedReason;
  usage?: ColabUsageInfo;
  session_active?: boolean;
}> {
  try {
    const session = getColabSessionName();
    const [usage, listRes] = await Promise.all([
      readColabUsage(timeoutMs),
      _executor(['sessions'], { timeoutMs }),
    ]);
    if (listRes.code !== 0) {
      return {
        reachable: false,
        model_available: false,
        model,
        reason: classifyColabCliFailure(listRes.stderr, listRes.stdout),
      };
    }
    const active = sessionExistsInList(listRes.stdout, session);
    const warm = _warmModels.has(`${session}::${model}`);
    const canProvision = getColabAutoStart() && (usage.balance_cu === null || usage.balance_cu >= getColabMinBalance());
    return {
      reachable: true,
      model_available: warm || active || canProvision,
      model,
      usage,
      session_active: active,
    };
  } catch (err) {
    const reason: DegradedReason = err instanceof ColabBackendError ? err.reason : 'connection';
    return { reachable: false, model_available: false, model, reason };
  }
}

export interface ColabStatusSnapshot {
  session: string;
  gpu: ColabGpu;
  gpu_chain: ColabGpu[];
  active_gpu: ColabGpu | null;
  high_mem: boolean;
  auto_start: boolean;
  stop_on_exit: boolean;
  owned_by_process: boolean;
  warm_models: string[];
  min_balance_cu: number;
  max_rate_cu_per_hr: number | null;
  last_usage: ColabUsageInfo;
}

export function getColabStatusSnapshot(): ColabStatusSnapshot {
  return {
    session: getColabSessionName(),
    gpu: getColabGpu(),
    gpu_chain: getColabGpuChain(),
    active_gpu: _activeGpu,
    high_mem: getColabHighMem(),
    auto_start: getColabAutoStart(),
    stop_on_exit: getColabStopOnExit(),
    owned_by_process: _ownedSession !== null,
    warm_models: [..._warmModels],
    min_balance_cu: getColabMinBalance(),
    max_rate_cu_per_hr: getColabMaxRate(),
    last_usage: { ..._lastUsage },
  };
}

/**
 * Orphan-VM compensator: stop the Colab runtime on server exit if THIS process allocated it
 * and SENSOR_HUMOR_COLAB_STOP_ON_EXIT is enabled (default true). Never stops a user's pre-existing
 * session that we merely attached to.
 */
export async function shutdownColabIfOwned(timeoutMs = 10_000): Promise<boolean> {
  const owned = _ownedSession;
  if (!owned || !getColabStopOnExit()) return false;
  _ownedSession = null;
  _activeGpu = null;
  _warmModels.clear();
  try {
    const res = await _executor(['stop', '-s', owned], { timeoutMs });
    return res.code === 0;
  } catch {
    return false;
  }
}
