import * as Crypto from 'expo-crypto';
import { loadTokens } from '@/src/lib/auth/tokens';
import { logCall } from '@/src/lib/log';
import { ArboraError, invoke as callServedOp, type InvokeOptions } from './client';

/**
 * One served call through the door: the app log keeps its operation, its
 * code and its duration (UNDERSTORY-SURFACES-R030.7), and nothing else —
 * never a world, a place or an edit. The served call keeps the arity the
 * wrapper received; the log is the only thing the call gains.
 */
async function invoke<T = unknown>(
  op: string,
  params?: Record<string, unknown>,
  options?: InvokeOptions,
): Promise<T> {
  const started = Date.now();
  try {
    const answer =
      params === undefined
        ? await callServedOp<T>(op)
        : options === undefined
          ? await callServedOp<T>(op, params)
          : await callServedOp<T>(op, params, options);
    logCall(op, 'OK', Date.now() - started);
    return answer;
  } catch (error) {
    logCall(op, error instanceof ArboraError ? error.code : 'ERROR', Date.now() - started);
    throw error;
  }
}

/**
 * One gated write through the door's autonomy gate (UNDERSTORY-DOOR-R003):
 * a first submit answers 428 CONFIRMATION_REQUIRED with a plan_ref
 * (resubmit_with_plan_ref). The person's act is the confirmation, so the
 * same request goes again under the same idempotency key with the
 * Arbora-Plan-Ref header. An uncalibrated instance confirms every gated
 * write; a calibrated one never reaches the second submit.
 */
async function invokeConfirmed(
  op: string,
  params: Record<string, unknown>,
  idempotencyKey: string,
): Promise<unknown> {
  try {
    return await invoke(op, params, { idempotencyKey });
  } catch (error) {
    if (error instanceof ArboraError && error.code === 'CONFIRMATION_REQUIRED') {
      const planRef = error.details['plan_ref'];
      if (typeof planRef === 'string' && planRef.length > 0) {
        return await invoke(op, params, { idempotencyKey, planRef });
      }
    }
    throw error;
  }
}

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

export interface ApprovalItem {
  approval_id: string;
  state: string;
  op: string;
  plan_digest: string;
  proposer: string;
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

export interface PendingKind {
  kind: string;
  title: string;
  allows: string;
  approver_group: string;
  bound_digest: string;
}

export interface PendingKinds {
  action_id: string;
  kinds: PendingKind[];
  notice: string;
}

/**
 * The one open request that lists every new kind of action a release
 * brings (ARBORA-OPS-R945.10). The operation is a waiting row of arbora;
 * while the door does not serve it the read refuses and the sign-in
 * surface shows no notice — a refusal of a new kind then names this
 * request, so nothing waits unseen.
 */
export async function readPendingKinds(): Promise<PendingKinds | null> {
  const answer = await invoke<unknown>('governed.kinds.pending');
  if (!answer || typeof answer !== 'object' || Array.isArray(answer)) return null;
  const record = answer as { notice?: unknown; action_id?: unknown; kinds?: unknown };
  const notice = typeof record.notice === 'string' ? record.notice : '';
  if (!notice) return null;
  return {
    action_id: typeof record.action_id === 'string' ? record.action_id : '',
    kinds: Array.isArray(record.kinds) ? (record.kinds as PendingKind[]) : [],
    notice,
  };
}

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

// ------------------------------------------------------- owner approvers

export interface OwnerApproverGroup {
  group_id: string;
  scopes: string[];
  approves: string;
}

export interface OwnerApprovers {
  state: string;
  question: string;
  groups: OwnerApproverGroup[];
  list_digest: string;
}

/**
 * The first owner's one question (ARBORA-IDENTITY-R034): while the
 * producer answers `unasked`, every client shows the served question and
 * every group with its served sentence. The state is the producer's; the
 * client holds only whether the question is open.
 */
export async function readOwnerApprovers(): Promise<OwnerApprovers | null> {
  const answer = await invoke<unknown>('identity.owner_approvers.get');
  if (!answer || typeof answer !== 'object' || Array.isArray(answer)) return null;
  const record = answer as {
    state?: unknown;
    question?: unknown;
    groups?: unknown;
    list_digest?: unknown;
  };
  const state = typeof record.state === 'string' ? record.state : '';
  if (!state) return null;
  return {
    state,
    question: typeof record.question === 'string' ? record.question : '',
    groups: Array.isArray(record.groups) ? (record.groups as OwnerApproverGroup[]) : [],
    list_digest: typeof record.list_digest === 'string' ? record.list_digest : '',
  };
}

/**
 * The one answer of the owner (ARBORA-IDENTITY-R034). Accept asks for the
 * second factor through approvals.reauth first (ARBORA-OPS-R918.12); the
 * producer checks the second factor and builds the evidence for the same
 * session — the client never claims it and sends only the choice and the
 * digest of the list on the screen. Decline sends the answer at once.
 */
export async function chooseOwnerApprovers(input: {
  choice: 'accept' | 'decline';
  listDigest: string;
}): Promise<unknown> {
  if (input.choice === 'accept') {
    await invoke('approvals.reauth', { list_digest: input.listDigest });
  }
  return invoke('identity.owner_approvers.choose', {
    choice: input.choice,
    list_digest: input.listDigest,
  });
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

// ------------------------------------------------------- screen sessions

export interface ScreenSession {
  session_id: string;
  host_record_id: string | null;
  requester: string | null;
  purpose: string | null;
  scope: string | null;
  class: string | null;
  state: string;
  start_ms: number | null;
  end_ms: number | null;
  steps: string[];
}

export interface ScreenSessions {
  sessions: ScreenSession[];
  next_cursor: string | null;
}

export interface StopSessionsAnswer {
  stopped: string[];
  not_confirmed: string[];
}

function parseStopAnswer(answer: unknown): StopSessionsAnswer {
  if (!answer || typeof answer !== 'object' || Array.isArray(answer)) {
    return { stopped: [], not_confirmed: [] };
  }
  const record = answer as { stopped?: unknown; not_confirmed?: unknown };
  return {
    stopped: Array.isArray(record.stopped) ? (record.stopped as string[]) : [],
    not_confirmed: Array.isArray(record.not_confirmed) ? (record.not_confirmed as string[]) : [],
  };
}

function normalizeSession(value: unknown): ScreenSession | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  const record = value as Record<string, unknown>;
  const sessionId = typeof record.session_id === 'string' ? record.session_id : '';
  if (!sessionId) return null;
  const text = (key: string): string | null => (typeof record[key] === 'string' ? (record[key] as string) : null);
  const num = (key: string): number | null => (typeof record[key] === 'number' ? (record[key] as number) : null);
  return {
    session_id: sessionId,
    host_record_id: text('host_record_id'),
    requester: text('requester'),
    purpose: text('purpose'),
    scope: text('scope'),
    class: text('class'),
    state: typeof record.state === 'string' ? record.state : 'unknown',
    start_ms: num('start_ms'),
    end_ms: num('end_ms'),
    steps: Array.isArray(record.steps) ? (record.steps as string[]) : [],
  };
}

/**
 * The live screen sessions of the caller's tenant (ARBORA-FLEET-R140.9):
 * session id, host record id, requester, purpose, scope, class, state,
 * start and end time, in pages. The operations are waiting rows of arbora
 * and not served code yet; the wire names are the client's reading of the
 * row's sentence and turn red when arbora pins its own (the pinned
 * schemas carry the same note).
 */
export async function listScreenSessions(cursor?: string): Promise<ScreenSessions> {
  const answer = await invoke<unknown>('computer_use.sessions', cursor ? { cursor } : {});
  if (!answer || typeof answer !== 'object' || Array.isArray(answer)) {
    throw new ArboraError('BAD_ANSWER', 0, true, {}, 'The sessions read returned no answer.');
  }
  const record = answer as { sessions?: unknown; next_cursor?: unknown };
  if (!Array.isArray(record.sessions)) {
    throw new ArboraError('BAD_ANSWER', 0, true, {}, 'The sessions answer carries no sessions list.');
  }
  return {
    sessions: record.sessions.map(normalizeSession).filter((session): session is ScreenSession => session !== null),
    next_cursor: typeof record.next_cursor === 'string' ? record.next_cursor : null,
  };
}

/**
 * End one session or every session of the tenant (ARBORA-FLEET-R140.9).
 * A stop needs no approval because it only gives control back. A provider
 * that does not answer is reported as `stop_not_confirmed`; the view shows
 * the served code unchanged and the next read shows the result. The client
 * sends an idempotency key with every stop (the seam's wire shape), so a
 * retry replays the recorded outcome instead of ending twice.
 */
export async function stopSession(sessionId: string): Promise<StopSessionsAnswer> {
  const answer = await invoke(
    'computer_use.stop',
    { session_id: sessionId },
    { idempotencyKey: Crypto.randomUUID() },
  );
  return parseStopAnswer(answer);
}

export async function stopAllSessions(): Promise<StopSessionsAnswer> {
  const answer = await invoke('computer_use.stop', { all: true }, { idempotencyKey: Crypto.randomUUID() });
  return parseStopAnswer(answer);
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

/** Build the A2A-style message object agents.run expects. */
export function agentMessage(text: string): Record<string, unknown> {
  return {
    kind: 'message',
    role: 'user',
    messageId: `msg-${Crypto.randomUUID()}`,
    parts: [{ kind: 'text', text }],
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

/** Best-effort human text out of an opaque agent result. */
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
  return walk(value, 0) ?? JSON.stringify(value, null, 2);
}

/** Best-effort task id out of an agents.run response. */
export function extractTaskId(value: unknown): string {
  if (!value || typeof value !== 'object') return '';
  const record = value as Record<string, unknown>;
  return pickString(record, ['task_id', 'taskId', 'id', 'run_id']);
}

// ---------------------------------------------------------------------------
// The planet (UNDERSTORY-SURFACES-R030.4): the three served reads of the
// shared planet. The app calls no planet write. The shapes are pinned in
// specs/app-surface/contracts/city-planet.md and tests/schemas/planet.json;
// the city engine owns the entry names, types and limits (arbora-city
// CITY-PLANET-R019.5). The reader of src/lib/planet/reader.ts is the only
// consumer; nothing of a planet is written to the device storage.
// ---------------------------------------------------------------------------

/** The reference of a planet: the world, its body and the recipe of the ground. */
export interface PlanetRef {
  world_id: string;
  body_id: string;
  recipe_version: string;
}

export interface PlanetRights {
  build: boolean;
  terraform: boolean;
}

/** The policy answer of `fleet.city.planet.policy` (ARBORA-FLEET-R160.1). */
export interface PlanetPolicy {
  world_id: string;
  world_revision: number;
  policy: string;
  free_build: boolean;
  player_fire: boolean;
  bodies: unknown[];
  recipe_version: string;
  rights: PlanetRights;
  grant: Record<string, unknown> | null;
}

/** One entry of the edit log (CITY-PLANET-R019.5). The app keeps no actor and no grant. */
export interface PlanetEntry {
  seq: number;
  client_id: string;
  kind: string;
  op: string;
  params: Record<string, unknown>;
  bounds: string[];
  edit_level: number;
  actor: string;
  tick: number;
  grant_id?: string | null;
  approval_id?: string | null;
}

/** The edits answer of `fleet.city.planet.edits` (ARBORA-FLEET-R160.2). */
export interface PlanetEditsPage {
  entries: PlanetEntry[];
  next_after_seq: number;
  end_seq: number;
  world_revision: number;
}

export interface PlanetSnapshotRecord {
  brick_key: string;
  last_seq: number;
  digest: string;
  bytes_b64: string;
}

/** The snapshots answer of `fleet.city.planet.snapshots` (ARBORA-FLEET-R160.3). */
export interface PlanetSnapshotsPage {
  records: PlanetSnapshotRecord[];
  next_cursor?: string | null;
  world_revision: number;
}

function planetRecord(answer: unknown, op: string): Record<string, unknown> {
  if (!answer || typeof answer !== 'object' || Array.isArray(answer)) {
    throw new ArboraError('BAD_ANSWER', 0, true, {}, `The ${op} answer carries no object.`);
  }
  return answer as Record<string, unknown>;
}

function planetText(record: Record<string, unknown>, key: string, op: string): string {
  const value = record[key];
  if (typeof value !== 'string') {
    throw new ArboraError('BAD_ANSWER', 0, true, {}, `The ${op} answer misses ${key}.`);
  }
  return value;
}

function planetCount(record: Record<string, unknown>, key: string, op: string): number {
  const value = record[key];
  if (typeof value !== 'number' || !Number.isInteger(value)) {
    throw new ArboraError('BAD_ANSWER', 0, true, {}, `The ${op} answer misses ${key}.`);
  }
  return value;
}

function planetList(record: Record<string, unknown>, key: string, op: string): unknown[] {
  const value = record[key];
  if (!Array.isArray(value)) {
    throw new ArboraError('BAD_ANSWER', 0, true, {}, `The ${op} answer misses ${key}.`);
  }
  return value;
}

/** The policy of one world: its revision, its rules and the rights of the caller. */
export async function readPlanetPolicy(worldId: string): Promise<PlanetPolicy> {
  const op = 'fleet.city.planet.policy';
  const answer = planetRecord(await invoke<unknown>(op, { world_id: worldId }), op);
  const rights = planetRecord(answer['rights'], op);
  const grant = answer['grant'];
  return {
    world_id: planetText(answer, 'world_id', op),
    world_revision: planetCount(answer, 'world_revision', op),
    policy: planetText(answer, 'policy', op),
    free_build: answer['free_build'] === true,
    player_fire: answer['player_fire'] === true,
    bodies: answer['bodies'] === undefined ? [] : planetList(answer, 'bodies', op),
    recipe_version: planetText(answer, 'recipe_version', op),
    rights: { build: rights['build'] === true, terraform: rights['terraform'] === true },
    grant: grant === null || grant === undefined ? null : planetRecord(grant, op),
  };
}

/** One page of the edit log: at most 1000 entries from a sequence. */
export async function readPlanetEdits(
  ref: PlanetRef,
  afterSeq: number,
  limit = 1000,
): Promise<PlanetEditsPage> {
  const op = 'fleet.city.planet.edits';
  const answer = planetRecord(
    await invoke<unknown>(op, {
      ref: { world_id: ref.world_id, body_id: ref.body_id, recipe_version: ref.recipe_version },
      after_seq: afterSeq,
      limit,
    }),
    op,
  );
  return {
    entries: planetList(answer, 'entries', op) as PlanetEntry[],
    next_after_seq: planetCount(answer, 'next_after_seq', op),
    end_seq: planetCount(answer, 'end_seq', op),
    world_revision: planetCount(answer, 'world_revision', op),
  };
}

/** The newest snapshots of at most 64 bricks, with a cursor for the rest. */
export async function readPlanetSnapshots(
  ref: PlanetRef,
  brickKeys: string[],
  cursor?: string,
): Promise<PlanetSnapshotsPage> {
  const op = 'fleet.city.planet.snapshots';
  const params: Record<string, unknown> = {
    ref: { world_id: ref.world_id, body_id: ref.body_id, recipe_version: ref.recipe_version },
    brick_keys: brickKeys,
  };
  if (cursor !== undefined) params.cursor = cursor;
  const answer = planetRecord(await invoke<unknown>(op, params), op);
  const nextCursor = answer['next_cursor'];
  return {
    records: planetList(answer, 'records', op) as PlanetSnapshotRecord[],
    next_cursor: typeof nextCursor === 'string' ? nextCursor : null,
    world_revision: planetCount(answer, 'world_revision', op),
  };
}
