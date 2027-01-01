import * as Crypto from 'expo-crypto';
import { loadTokens } from '@/src/lib/auth/tokens';
import { invoke, invokeConfirmed } from './call';
import { ArboraError } from './client';

/**
 * Typed wrappers for the served operations Understory uses, with defensive
 * extraction: agents.run/tasks return AgentResult {value: <object>} shapes
 * that the engine fills per catalog, so parsing stays tolerant and the raw
 * value is always available to the screens.
 */

export interface ElevationScope {
  graph: string;
  action: 'read' | 'write';
}

export interface ElevationView {
  elevation_id: string;
  grantee: string;
  status: string;
  scopes: ElevationScope[];
  span_ms: number;
  justification: string;
  request_digest: string;
  requested_at_ms: number;
  revision: number;
  approved_at_ms?: number | null;
  hard_expires_at_ms?: number | null;
  ended_at_ms?: number | null;
  remaining_ms?: number;
  own?: boolean;
}

export interface ElevationReceipt {
  audit_ref: string;
  request_digest: string;
}

export interface TaskLike {
  id: string;
  status: string;
  raw: Record<string, unknown>;
}

// ---------------------------------------------------------------- elevations

export async function listElevations(): Promise<ElevationView[]> {
  const page = await invoke<unknown>('access.elevation.list', {});
  if (Array.isArray(page)) return page as ElevationView[];
  if (page && typeof page === 'object' && Array.isArray((page as { elevations?: unknown }).elevations)) {
    return (page as { elevations: ElevationView[] }).elevations;
  }
  return [];
}

export async function requestElevation(input: {
  scopes: ElevationScope[];
  spanMs: number;
  justification: string;
}): Promise<Record<string, unknown>> {
  const answer = await invokeConfirmed(
    'access.elevation.request',
    {
      scopes: input.scopes,
      span_ms: input.spanMs,
      justification: input.justification,
    },
    Crypto.randomUUID(),
  );
  return (answer ?? {}) as Record<string, unknown>;
}

export async function approveElevation(
  elevationId: string,
  requestDigest: string,
): Promise<unknown> {
  return invokeConfirmed(
    'access.elevation.approve',
    { elevation_id: elevationId, request_digest: requestDigest },
    Crypto.randomUUID(),
  );
}

export async function revokeElevation(elevationId: string): Promise<unknown> {
  return invokeConfirmed(
    'access.elevation.revoke',
    { elevation_id: elevationId },
    Crypto.randomUUID(),
  );
}

// ---------------------------------------------------------------- approvals

export interface PaymentValue {
  argument: string;
  value: unknown;
}

/** What a request names as a payment (ARBORA-OPS-R918.12.4). */
export interface Payment {
  amount: PaymentValue[];
  currency: PaymentValue[];
  recipient: PaymentValue[];
  paid_from: PaymentValue[];
  no_number: string[];
  not_read: string[];
  not_assigned: string[];
}

/** Exactly what runs after the approval, with secret values masked. */
export interface ApprovalCall {
  kind: string;
  target: string;
  name: string;
  arguments?: Record<string, unknown>;
  always_open?: string[];
  payment?: Payment | null;
  note?: string | null;
}

export interface ApprovalItem {
  approval_id: string;
  state: string;
  op: string;
  plan_digest: string;
  proposer: string;
  call?: ApprovalCall | null;
  asked_by: { id: string; kind: string; over: string; agent?: string | null };
  why_asked: string;
  gate_class: string;
  approver_roles: string[];
  expires_at_ms: number | null;
  /**
   * The served gap of a request nobody can approve (ARBORA-OPS-R945.7):
   * the sentence `notice` is shown as served and never read as markup.
   */
  approver_gap?: ApproverGap | null;
}

export interface ApproverGap {
  needed: number;
  possible: number;
  groups: string[];
  notice: string;
}

export interface ApprovalPage {
  items: ApprovalItem[];
  next_cursor: string | null;
}

/** One page of the approval inbox, paged with `limit` 50 (UNDERSTORY-SURFACES-R011). */
export async function listApprovals(cursor?: string): Promise<ApprovalPage> {
  // A caller that holds identity:read also sees the requests of the tenant
  // that nobody can approve (ARBORA-OPS-R945.7); that view gives no params
  // and no right to approve. The granted scope string is the only scope
  // evidence the client holds, so the ask follows it.
  const tokens = await loadTokens();
  const holdsIdentityRead = (tokens?.scope ?? '').split(/\s+/).includes('identity:read');
  const page = await invoke<unknown>('approvals.list', {
    limit: 50,
    ...(cursor ? { cursor } : {}),
    ...(holdsIdentityRead ? { without_approver: true } : {}),
  });
  if (page && typeof page === 'object' && !Array.isArray(page)) {
    const record = page as { items?: unknown; next_cursor?: unknown };
    if (Array.isArray(record.items)) {
      return {
        items: record.items as ApprovalItem[],
        next_cursor: typeof record.next_cursor === 'string' ? record.next_cursor : null,
      };
    }
  }
  return { items: [], next_cursor: null };
}

/**
 * Decide one pending approval with the plan digest the person reviewed.
 * The reason is the person's own, 1 to 500 characters; without one the call
 * is refused before it reaches the door. Every decide carries an idempotency
 * key, so a retry replays the recorded outcome instead of deciding twice.
 */
export async function decideApproval(input: {
  approvalId: string;
  decision: 'approved' | 'denied';
  planDigest: string;
  reason: string;
}): Promise<unknown> {
  const reason = input.reason.trim();
  if (reason.length < 1 || reason.length > 500) {
    throw new ArboraError(
      'REASON_MISSING',
      0,
      false,
      {},
      'A decision needs the person\'s reason, 1 to 500 characters.',
    );
  }
  return invokeConfirmed(
    'approvals.decide',
    {
      approval_id: input.approvalId,
      decision: input.decision,
      plan_digest: input.planDigest,
      reason,
    },
    Crypto.randomUUID(),
  );
}

// ------------------------------------------------------- sign-in notices

/**
 * The open recovery notice of the session (ARBORA-IDENTITY-R036): the
 * session read may carry the additive field `security_notice` (a waiting
 * wire of arbora, not pinned to one operation yet). Understory reads the
 * caller's own sessions — the only self session read the door serves —
 * and shows the first served sentence it finds, from the answer or from a
 * session row. The notice is about the person's approver group and names
 * no session, so the first sentence is the person's.
 */
export async function readSecurityNotice(): Promise<string | null> {
  const answer = await invoke<unknown>('identity.self.sessions.list');
  if (!answer || typeof answer !== 'object' || Array.isArray(answer)) return null;
  // The served answer wraps its result model in {value: <object>}; unwrap
  // when present so a served notice is never read past (ARBORA-IDENTITY-R036).
  const wrapped = (answer as { value?: unknown }).value;
  const source =
    wrapped && typeof wrapped === 'object' && !Array.isArray(wrapped)
      ? (wrapped as Record<string, unknown>)
      : (answer as Record<string, unknown>);
  const record = source as { security_notice?: unknown; sessions?: unknown };
  if (typeof record.security_notice === 'string' && record.security_notice.length > 0) {
    return record.security_notice;
  }
  if (Array.isArray(record.sessions)) {
    for (const row of record.sessions) {
      if (!row || typeof row !== 'object' || Array.isArray(row)) continue;
      const notice = (row as { security_notice?: unknown }).security_notice;
      if (typeof notice === 'string' && notice.length > 0) return notice;
    }
  }
  return null;
}

// ------------------------------------------------------- running agents

export interface ModelWait {
  endpoint: string;
  position: number;
  waiting_ms: number;
}

export interface RunningAgent {
  agent_id: string | null;
  run_id: string;
  work_item_id: string;
  stage: string;
  state: string;
  controls: string[];
  parent_run_id: string | null;
  paused_by: string[];
  waits_for_model: ModelWait | null;
}

export interface ModelLimit {
  endpoint: string;
  limit: number | null;
  source: string;
  reason?: string | null;
  in_use?: number | null;
  waiting?: number | null;
}

export interface RunningAgents {
  schema_version: string;
  count: number;
  agents: RunningAgent[];
  model_limits: ModelLimit[];
}

/**
 * The one served read of the running agents (ARBORA-CAPACITY-R755): every
 * agent that runs or waits for the caller, once, with its run, state, stage
 * and the controls that apply to it now (ARBORA-CAPACITY-R756). An empty
 * fleet answers the empty set. The answer models of arbora own the types;
 * the client holds no copy and decides nothing.
 */
export async function readRunningAgents(): Promise<RunningAgents> {
  const answer = await invoke<unknown>('capacity.agents.running');
  if (!answer || typeof answer !== 'object' || Array.isArray(answer)) {
    throw new ArboraError('BAD_ANSWER', 0, true, {}, 'The running-agents read returned no answer.');
  }
  // The served answer wraps its result model in {value: <object>} (the
  // answer models own the types, UNDERSTORY-SURFACES-R022); an answer that
  // already states the model directly is accepted as-is.
  const wrapped = (answer as { value?: unknown }).value;
  const source =
    wrapped && typeof wrapped === 'object' && !Array.isArray(wrapped)
      ? (wrapped as Record<string, unknown>)
      : (answer as Record<string, unknown>);
  const record = source as { schema_version?: unknown; agents?: unknown; model_limits?: unknown };
  if (!Array.isArray(record.agents)) {
    throw new ArboraError('BAD_ANSWER', 0, true, {}, 'The running-agents answer carries no agents list.');
  }
  const agents = record.agents as RunningAgent[];
  return {
    schema_version: typeof record.schema_version === 'string' ? record.schema_version : '',
    count: agents.length,
    agents,
    model_limits: Array.isArray(record.model_limits) ? (record.model_limits as ModelLimit[]) : [],
  };
}

/**
 * The controls of one running agent (ARBORA-CAPACITY-R756): pause and
 * resume name the run by the id the read lists. Stop is agents.tasks.cancel
 * (ARBORA-OPS-R989.2), which takes the run id under `task_id`. Every
 * control carries an idempotency key, so a retry replays the recorded
 * outcome instead of acting twice. The view holds no state of its own: the
 * next read shows the result.
 */
export async function pauseAgent(runId: string): Promise<unknown> {
  return invoke('agents.tasks.pause', { run_id: runId }, { idempotencyKey: Crypto.randomUUID() });
}

export async function resumeAgent(runId: string): Promise<unknown> {
  return invoke('agents.tasks.resume', { run_id: runId }, { idempotencyKey: Crypto.randomUUID() });
}

// ------------------------------------------------------------------- tasks

function pickString(source: Record<string, unknown>, keys: string[]): string {
  for (const key of keys) {
    const value = source[key];
    if (typeof value === 'string' && value.length > 0) return value;
  }
  return '';
}

function normalizeTask(value: unknown): TaskLike | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  const raw = value as Record<string, unknown>;
  const id = pickString(raw, ['task_id', 'taskId', 'id', 'run_id', 'uid']);
  if (!id) return null;
  const status = pickString(raw, ['status', 'state', 'task_status', 'phase']) || 'unknown';
  return { id, status, raw };
}

function candidateArrays(value: unknown, depth = 0): unknown[] {
  if (depth > 3 || value == null) return [];
  if (Array.isArray(value)) return value;
  if (typeof value !== 'object') return [];
  const record = value as Record<string, unknown>;
  for (const key of ['tasks', 'items', 'rows', 'results', 'records', 'snapshots']) {
    if (Array.isArray(record[key])) return record[key] as unknown[];
  }
  for (const key of ['value', 'data', 'result', 'payload']) {
    const inner = candidateArrays(record[key], depth + 1);
    if (inner.length > 0) return inner;
  }
  return [];
}

export async function listTasks(limit = 30): Promise<TaskLike[]> {
  const value = await invoke<unknown>('agents.tasks.list', { limit });
  return candidateArrays(value)
    .map(normalizeTask)
    .filter((task): task is TaskLike => task !== null);
}

export async function getTask(taskId: string): Promise<unknown> {
  return invoke('agents.tasks.get', { task_id: taskId });
}

export async function cancelTask(taskId: string): Promise<unknown> {
  return invokeConfirmed('agents.tasks.cancel', { task_id: taskId }, Crypto.randomUUID());
}

/** The message that agents.run expects; a context goes on with that conversation. */
export function agentMessage(
  text: string,
  contextId: string | null = null,
  attached: Record<string, unknown>[] = [],
): Record<string, unknown> {
  return {
    ...(contextId ? { contextId } : {}),
    kind: 'message',
    role: 'user',
    messageId: `msg-${Crypto.randomUUID()}`,
    parts: [{ kind: 'text', text }, ...attached],
  };
}

export async function runAgent(
  message: Record<string, unknown>,
  contextBudgetTokens?: number,
): Promise<unknown> {
  const params = contextBudgetTokens
    ? { message, context_budget_tokens: contextBudgetTokens }
    : { message };
  // Every run carries an idempotency key, so a retry replays the recorded
  // outcome instead of starting a second run; the autonomy gate's 428 is
  // confirmed by the person's Send (invokeConfirmed).
  return invokeConfirmed('agents.run', params, Crypto.randomUUID());
}

/** Cheap connectivity probe used by Settings. */
export async function pingArbora(): Promise<unknown> {
  return invoke('agents.tasks.list', { limit: 1 });
}

// ------------------------------------------------------- output extraction

/** The words of an agent's answer; empty when it has none. */
export function extractOutput(value: unknown): string {
  const seen = new Set<unknown>();
  const walk = (v: unknown, depth: number): string | null => {
    if (depth > 6 || v == null || seen.has(v)) return null;
    if (typeof v === 'string') return v.trim().length > 0 ? v : null;
    if (typeof v !== 'object') return null;
    seen.add(v);
    const record = v as Record<string, unknown>;
    for (const key of ['output', 'result', 'text', 'answer', 'response', 'content']) {
      const found = walk(record[key], depth + 1);
      if (found) return found;
    }
    const parts = record['parts'];
    if (Array.isArray(parts)) {
      const texts = parts
        .map((part) => {
          if (part && typeof part === 'object') {
            const p = part as Record<string, unknown>;
            if (typeof p['text'] === 'string') return p['text'] as string;
            const content = p['content'];
            if (content && typeof content === 'object' && typeof (content as Record<string, unknown>)['text'] === 'string') {
              return (content as Record<string, unknown>)['text'] as string;
            }
          }
          return null;
        })
        .filter((text): text is string => text !== null);
      if (texts.length > 0) return texts.join('\n');
    }
    return walk(record['value'], depth + 1);
  };
  return walk(value, 0) ?? '';
}

/** Best-effort task id out of an agents.run response. */
export function extractTaskId(value: unknown): string {
  if (!value || typeof value !== 'object') return '';
  const record = value as Record<string, unknown>;
  return pickString(record, ['task_id', 'taskId', 'id', 'run_id']);
}

/**
 * Say something in a conversation, or begin a new one with null. Arbora
 * answers at once with the run and names the conversation that it stands in.
 */
export async function say(
  text: string,
  chatId: string | null,
  attached: Record<string, unknown>[] = [],
): Promise<{ chatId: string; taskId: string }> {
  const params = { message: agentMessage(text, chatId, attached), blocking: false };
  const answer = (await invokeConfirmed('agents.run', params, Crypto.randomUUID())) as {
    value?: { id?: unknown; contextId?: unknown };
  } | null;
  const { id, contextId } = answer?.value ?? {};
  if (typeof id !== 'string' || typeof contextId !== 'string') {
    throw new ArboraError('ANSWER_UNREADABLE', 0, true, {}, 'The answer of Arbora could not be read.');
  }
  return { chatId: contextId, taskId: id };
}
