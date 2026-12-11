/**
 * Google Colab Compute Units provider (`@mcptoolshop/colab-compute`).
 *
 * Thin adapter over `@mcptoolshop/colab-compute` (`ColabSessionManager` + `ColabOllamaClient`)
 * so `sensor-humor` shares the studio-wide T4-first fallback chain, Standard-only `--high-mem`
 * guard, 64-bit nonce sentinel framing, 3-stop-reason Cap/Wall guards, secret scrubbing, and
 * orphan-VM teardown compensator without duplicating CLI plumbing.
 */

import {
  AUTO_GPU_CHAIN,
  COLAB_CARDS_LIST,
  ColabComputeError,
  ColabOllamaClient,
  ColabSessionManager,
  DEFAULT_CARD,
  parseCardChain,
  parseColabUsage as parseSharedColabUsage,
  scrubColabSecrets as scrubSharedColabSecrets,
  sessionExistsInOutput,
  type CardShape,
  type ColabCard,
  type ColabExecResult,
  type ColabExecutor as SharedColabExecutor,
} from '@mcptoolshop/colab-compute';
import type { DegradedReason } from '../types.js';

export const DEFAULT_COLAB_MODEL = 'qwen2.5:14b';
export const DEFAULT_COLAB_SESSION = 'sensor-humor';
export const DEFAULT_COLAB_GPU: ColabGpu = DEFAULT_CARD;
export const AUTO_COLAB_GPU_CHAIN: readonly ColabGpu[] = AUTO_GPU_CHAIN;
export const COLAB_GPUS = COLAB_CARDS_LIST;
export type ColabGpu = ColabCard;

const DEFAULT_MIN_BALANCE_CU = 1.0;

export class ColabBackendError extends Error {
  readonly reason: DegradedReason;

  constructor(message: string, reason: DegradedReason) {
    super(scrubColabSecrets(message));
    this.name = 'ColabBackendError';
    this.reason = reason;
  }
}

export function scrubColabSecrets(text: string): string {
  return scrubSharedColabSecrets(text);
}

export interface ColabUsageInfo {
  balance_cu: number | null;
  rate_cu_per_hr: number | null;
  active_assignments: number | null;
}

export function parseColabUsage(output: string): ColabUsageInfo {
  const parsed = parseSharedColabUsage(output);
  return {
    balance_cu: parsed.balanceCu,
    rate_cu_per_hr: parsed.rateCuPerHr,
    active_assignments: parsed.activeAssignments,
  };
}

export function sessionExistsInList(output: string, sessionName: string): boolean {
  return sessionExistsInOutput(output, sessionName);
}

export function getColabSessionName(): string {
  const raw = process.env.SENSOR_HUMOR_COLAB_SESSION?.trim();
  if (!raw || !/^[A-Za-z0-9][A-Za-z0-9._-]{0,47}$/.test(raw)) return DEFAULT_COLAB_SESSION;
  return raw;
}

export function getColabGpuChain(): ColabGpu[] {
  return parseCardChain(process.env.SENSOR_HUMOR_COLAB_GPU);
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

export function getColabCapCu(): number | null {
  const raw = process.env.SENSOR_HUMOR_COLAB_CAP_CU;
  if (raw === undefined || raw.trim() === '') return null;
  const n = Number.parseFloat(raw);
  return Number.isFinite(n) && n > 0 ? n : null;
}

export function getColabWallMs(): number | null {
  const raw = process.env.SENSOR_HUMOR_COLAB_WALL_MS;
  if (raw === undefined || raw.trim() === '') return null;
  const n = Number.parseInt(raw, 10);
  return Number.isInteger(n) && n >= 1_000 ? n : null;
}

export type { ColabExecResult };
export type ColabExecutor = (
  args: string[],
  opts?: { stdin?: string; timeoutMs?: number },
) => Promise<ColabExecResult>;

let _testExecutor: ColabExecutor | null = null;
let _manager: ColabSessionManager | null = null;
let _client: ColabOllamaClient | null = null;
let _configSignature: string | null = null;

function mapErrorReason(err: ColabComputeError): DegradedReason {
  switch (err.code) {
    case 'AUTH_FAILED':
      return 'auth';
    case 'INSUFFICIENT_BALANCE':
    case 'RATE_LIMIT_EXCEEDED':
    case 'CAP_EXCEEDED':
    case 'WALL_EXCEEDED':
      return 'rate-limit';
    case 'MODEL_NOT_FOUND':
      return 'model-not-found';
    case 'TIMEOUT':
    case 'ABORTED':
      return 'timeout';
    case 'CAPACITY_UNAVAILABLE':
    case 'POOL_CEILING_REACHED':
    case 'BOOTSTRAP_FAILED':
    case 'EXEC_FAILED':
    case 'SESSION_PROVISION_FAILED':
      return 'server';
    default:
      return 'connection';
  }
}

function toBackendError(err: unknown): ColabBackendError {
  if (err instanceof ColabBackendError) return err;
  if (err instanceof ColabComputeError) {
    return new ColabBackendError(err.message, mapErrorReason(err));
  }
  return new ColabBackendError(
    err instanceof Error ? err.message : String(err),
    'connection',
  );
}

function getRuntime(): { manager: ColabSessionManager; client: ColabOllamaClient } {
  const session = getColabSessionName();
  const cardChain = getColabGpuChain();
  const shape: CardShape = getColabHighMem() ? 'high-mem' : 'standard';
  const minBalanceCu = getColabMinBalance();
  const maxRateCuPerHr = getColabMaxRate();
  const capCu = getColabCapCu();
  const wallMs = getColabWallMs();
  const autoStart = getColabAutoStart();
  const stopOnExit = getColabStopOnExit();
  const colabBin = process.env.SENSOR_HUMOR_COLAB_BIN?.trim() || undefined;

  const sig = JSON.stringify({
    session,
    cardChain,
    shape,
    minBalanceCu,
    maxRateCuPerHr,
    capCu,
    wallMs,
    autoStart,
    stopOnExit,
    colabBin: colabBin ?? '',
    hasTestExec: _testExecutor !== null,
  });

  if (!_manager || !_client || _configSignature !== sig) {
    const sharedExec: SharedColabExecutor | undefined = _testExecutor
      ? (args, opts) => _testExecutor!([...args], { stdin: opts?.stdin, timeoutMs: opts?.timeoutMs })
      : undefined;
    _manager = new ColabSessionManager({
      executor: sharedExec,
      colabBin,
      minBalanceCu,
      maxRateCuPerHr,
      capCu,
      wallMs,
      autoStart,
      stopOnExit,
    });
    _client = new ColabOllamaClient(_manager, {
      session,
      cardChain,
      shape,
      defaultModel: DEFAULT_COLAB_MODEL,
      keepAlive: '30m',
    });
    _configSignature = sig;
  }

  return { manager: _manager, client: _client };
}

/** Test seam to mock CLI execution without touching live OAuth or billing Colab Compute Units. */
export function setColabExecutorForTest(fn: ColabExecutor | null): void {
  _testExecutor = fn;
  _manager = null;
  _client = null;
  _configSignature = null;
}

export function resetColabStateForTest(): void {
  _manager = null;
  _client = null;
  _configSignature = null;
}

export async function readColabUsage(timeoutMs = 10_000): Promise<ColabUsageInfo> {
  try {
    const { manager } = getRuntime();
    const u = await manager.readUsage(timeoutMs);
    return {
      balance_cu: u.balanceCu,
      rate_cu_per_hr: u.rateCuPerHr,
      active_assignments: u.activeAssignments,
    };
  } catch (err) {
    throw toBackendError(err);
  }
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
  const { client } = getRuntime();
  try {
    const res = await client.chat({
      model: req.model,
      messages: [
        { role: 'system', content: req.systemPrompt },
        { role: 'user', content: req.userPrompt },
      ],
      format: req.jsonSchema,
      keep_alive: '30m',
      options: {
        temperature: req.temperature,
        top_p: req.topP,
        top_k: req.topK,
        mirostat: req.mirostat,
        mirostat_tau: req.mirostatTau,
        num_predict: req.numPredict,
      },
      timeoutMs: req.timeoutMs,
    });
    return {
      content: res.content,
      tokensIn: res.promptEvalCount,
      tokensOut: res.evalCount,
    };
  } catch (err) {
    throw toBackendError(err);
  }
}

export async function probeColab(
  model: string,
  timeoutMs = 15_000,
): Promise<{
  reachable: boolean;
  model_available: boolean;
  model: string;
  reason?: DegradedReason;
  usage?: ColabUsageInfo;
  session_active?: boolean;
}> {
  const { client } = getRuntime();
  const p = await client.probe(model, timeoutMs);
  if (!p.reachable) {
    const reason: DegradedReason = p.errorCode
      ? mapErrorReason(new ColabComputeError(p.errorCode, p.errorMessage ?? p.errorCode, ''))
      : 'connection';
    return { reachable: false, model_available: false, model, reason };
  }
  const usage: ColabUsageInfo | undefined = p.usage
    ? {
        balance_cu: p.usage.balanceCu,
        rate_cu_per_hr: p.usage.rateCuPerHr,
        active_assignments: p.usage.activeAssignments,
      }
    : undefined;
  const minBal = getColabMinBalance();
  const canProvision =
    getColabAutoStart() && (usage?.balance_cu === null || usage?.balance_cu === undefined || usage.balance_cu >= minBal);
  return {
    reachable: true,
    model_available: p.modelWarm || p.sessionActive || canProvision,
    model,
    usage,
    session_active: p.sessionActive,
  };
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
  cap_cu: number | null;
  estimated_cu_spent: number;
  last_usage: ColabUsageInfo;
}

export function getColabStatusSnapshot(): ColabStatusSnapshot {
  const owned = _manager ? _manager.getOwnedSessions().length > 0 : false;
  const usage = _manager
    ? _manager.getLastUsage()
    : { balanceCu: null, rateCuPerHr: null, activeAssignments: null };
  return {
    session: getColabSessionName(),
    gpu: getColabGpu(),
    gpu_chain: getColabGpuChain(),
    active_gpu: _client?.getActiveCard() ?? null,
    high_mem: getColabHighMem(),
    auto_start: getColabAutoStart(),
    stop_on_exit: getColabStopOnExit(),
    owned_by_process: owned,
    warm_models: _client ? _client.getWarmModels() : [],
    min_balance_cu: getColabMinBalance(),
    max_rate_cu_per_hr: getColabMaxRate(),
    cap_cu: getColabCapCu(),
    estimated_cu_spent: _manager ? _manager.getEstimatedCuSpent() : 0,
    last_usage: {
      balance_cu: usage.balanceCu,
      rate_cu_per_hr: usage.rateCuPerHr,
      active_assignments: usage.activeAssignments,
    },
  };
}

/**
 * Orphan-VM compensator: stop the Colab runtime on server exit if THIS process allocated it
 * and SENSOR_HUMOR_COLAB_STOP_ON_EXIT is enabled (default true). Never stops a user's pre-existing
 * session that we merely attached to.
 */
export async function shutdownColabIfOwned(timeoutMs = 10_000): Promise<boolean> {
  if (!_manager || !getColabStopOnExit()) return false;
  const owned = _manager.getOwnedSessions();
  if (owned.length === 0) return false;
  const manager = _manager;
  _manager = null;
  _client = null;
  _configSignature = null;
  try {
    const res = await manager.stopAllOwned(timeoutMs);
    return res.allStopped && res.stopped > 0;
  } catch {
    return false;
  }
}
