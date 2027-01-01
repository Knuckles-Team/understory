// spec: UNDERSTORY-SURFACES-R021
//
// The stand-in helper (UNDERSTORY-SURFACES-R021). Every stand-in for an
// answer of arbora in a test is checked against the answer schema arbora
// publishes, or against a recorded real answer with the version it came
// from; a changed shape turns a test red. The schemas are pinned under
// tests/schemas/ with their provenance in each file. This module is the
// one helper: fixtures call standIn() and the bound test
// tests/answer-stand-ins.test.ts reads the registry below.
//
// A stand-in without a schema and without a recorded version fails: the
// registry entry must name a schema that the loader knows.
//
// Scope: a stand-in whose value the code under test reads is checked
// against its schema. Stubs whose value is never read (a mock resolved
// with {} that only proves the call was keyed) and deliberate tolerance
// probes for shapes arbora does not publish stay out of the schemas, and
// say so at the call site.

import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

/** A stand-in that does not fit its pinned schema. */
export class AnswerMismatch extends Error {
  constructor(
    readonly schema: string,
    readonly path: string,
    message: string,
  ) {
    super(`${schema}${path ? ` at ${path}` : ''}: ${message}`);
    this.name = 'AnswerMismatch';
  }
}

type Schema = Record<string, unknown>;

const SCHEMA_DIR = join(__dirname, '..', 'schemas');

function loadSchemas(): Map<string, Schema> {
  const schemas = new Map<string, Schema>();
  for (const file of readdirSync(SCHEMA_DIR).sort()) {
    if (!file.endsWith('.json')) continue;
    const doc = JSON.parse(readFileSync(join(SCHEMA_DIR, file), 'utf8')) as {
      schemas?: Record<string, Schema>;
    };
    for (const [name, schema] of Object.entries(doc.schemas ?? {})) {
      if (schemas.has(name)) throw new Error(`duplicate schema name: ${name}`);
      schemas.set(name, schema);
    }
  }
  return schemas;
}

const SCHEMAS = loadSchemas();

/** Every schema name the loader knows, in file order. */
export function schemaNames(): string[] {
  return [...SCHEMAS.keys()];
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function typeOf(value: unknown): string {
  if (value === null) return 'null';
  if (Array.isArray(value)) return 'array';
  const t = typeof value;
  if (t === 'number') return Number.isInteger(value) ? 'integer' : 'number';
  return t;
}

function matchesType(value: unknown, declared: unknown): boolean {
  const names = Array.isArray(declared) ? (declared as string[]) : [declared as string];
  const actual = typeOf(value);
  return names.some((name) => {
    if (name === actual) return true;
    // A JSON "number" accepts an integer; an integer never accepts a float.
    return name === 'number' && actual === 'integer';
  });
}

function walk(schema: Schema, value: unknown, path: string, at: string): void {
  if (schema.$ref !== undefined) {
    const name = String(schema.$ref);
    const target = SCHEMAS.get(name);
    if (!target) throw new AnswerMismatch(name, path, `unknown schema reference ${name}`);
    walk(target, value, path, name);
    return;
  }
  if (Array.isArray(schema.allOf)) {
    for (const member of schema.allOf as Schema[]) walk(member, value, path, at);
    // Fall through: the member keywords below still apply to this schema.
  }
  if (schema.type !== undefined && !matchesType(value, schema.type)) {
    throw new AnswerMismatch(
      at,
      path,
      `expected ${JSON.stringify(schema.type)} but found ${typeOf(value)}`,
    );
  }
  if (schema.enum !== undefined && !((schema.enum as unknown[]).some((v) => Object.is(v, value)))) {
    throw new AnswerMismatch(at, path, `${JSON.stringify(value)} is outside the served values`);
  }
  if (isPlainObject(value)) {
    for (const key of (schema.required as string[] | undefined) ?? []) {
      if (!(key in value)) {
        throw new AnswerMismatch(at, path, `the served answer misses ${key}`);
      }
    }
    const properties = (schema.properties ?? {}) as Record<string, Schema>;
    for (const [key, sub] of Object.entries(properties)) {
      if (key in value) walk(sub, value[key], path ? `${path}.${key}` : key, at);
    }
  }
  if (Array.isArray(value)) {
    if (schema.items !== undefined) {
      value.forEach((item, index) => walk(schema.items as Schema, item, `${path}[${index}]`, at));
    }
    if (typeof schema.minItems === 'number' && value.length < schema.minItems) {
      throw new AnswerMismatch(at, path, `fewer than ${schema.minItems} items`);
    }
    if (typeof schema.maxItems === 'number' && value.length > schema.maxItems) {
      throw new AnswerMismatch(at, path, `more than ${schema.maxItems} items`);
    }
  }
  if (typeof value === 'string') {
    if (typeof schema.minLength === 'number' && value.length < schema.minLength) {
      throw new AnswerMismatch(at, path, `shorter than ${schema.minLength} characters`);
    }
    if (typeof schema.maxLength === 'number' && value.length > schema.maxLength) {
      throw new AnswerMismatch(at, path, `longer than ${schema.maxLength} characters`);
    }
    if (typeof schema.pattern === 'string' && !new RegExp(schema.pattern).test(value)) {
      throw new AnswerMismatch(at, path, `${value} does not match ${schema.pattern}`);
    }
  }
  if (typeof value === 'number') {
    if (typeof schema.minimum === 'number' && value < schema.minimum) {
      throw new AnswerMismatch(at, path, `${value} is below ${schema.minimum}`);
    }
    if (typeof schema.maximum === 'number' && value > schema.maximum) {
      throw new AnswerMismatch(at, path, `${value} is above ${schema.maximum}`);
    }
  }
}

/** Check one stand-in against a pinned schema; throws AnswerMismatch. */
export function checkAnswer(schemaName: string, value: unknown): void {
  const schema = SCHEMAS.get(schemaName);
  if (!schema) throw new Error(`no pinned schema named ${schemaName}`);
  walk(schema, value, '', schemaName);
}

/** A stand-in for an answer of arbora: checked against its schema, then returned. */
export function standIn<T>(schemaName: string, value: T): T {
  checkAnswer(schemaName, value);
  return value;
}

/** The first required (or first declared) key of a schema, for planting. */
function plantableKey(schema: Schema): string | null {
  const required = (schema.required as string[] | undefined) ?? [];
  if (required.length > 0) return required[0] as string;
  const properties = schema.properties as Record<string, Schema> | undefined;
  if (properties) {
    const first = Object.keys(properties)[0];
    if (first) return first;
  }
  if (Array.isArray(schema.allOf)) {
    for (const member of schema.allOf as Schema[]) {
      const key = plantableKey(member);
      if (key) return key;
    }
  }
  return null;
}

function wrongTypeFor(value: unknown): unknown {
  switch (typeOf(value)) {
    case 'string':
      return 42;
    case 'integer':
    case 'number':
      return 'not-a-number';
    case 'boolean':
      return 'not-a-boolean';
    case 'array':
      return { not: 'an-array' };
    case 'object':
      return 'not-an-object';
    default:
      return { planted: true };
  }
}

/**
 * Plant a wrong field into a copy of a stand-in: the validation of the
 * planted copy must fail. The bound test uses this to prove the helper
 * turns a wrong field red.
 */
export function plantWrongField(schemaName: string, value: unknown): unknown {
  const schema = SCHEMAS.get(schemaName);
  if (!schema) throw new Error(`no pinned schema named ${schemaName}`);
  const clone = structuredClone(value);
  let target: Schema = schema;
  let container: Record<string, unknown> = clone as Record<string, unknown>;
  let key = plantableKey(target);
  // Walk into the first nested object/array that carries a required key.
  while (key === null && container) {
    const properties = (target.properties ?? {}) as Record<string, Schema>;
    let descended = false;
    for (const [name, sub] of Object.entries(properties)) {
      if (isPlainObject(container) && isPlainObject(container[name])) {
        target = sub;
        container = container[name] as Record<string, unknown>;
        key = plantableKey(sub);
        if (key !== null) {
          descended = true;
          break;
        }
      }
      if (Array.isArray(sub.items) === false && sub.type === 'array' && Array.isArray(container[name])) {
        target = sub.items as Schema;
        container = (container[name] as unknown[])[0] as Record<string, unknown>;
        key = plantableKey(target);
        if (key !== null) {
          descended = true;
          break;
        }
      }
    }
    if (!descended) break;
  }
  if (key === null || !isPlainObject(container) || !(key in container)) {
    throw new Error(`cannot plant a wrong field in the stand-in of ${schemaName}`);
  }
  container[key] = wrongTypeFor(container[key]);
  return clone;
}

// ---------------------------------------------------------------------------
// The canonical stand-ins, one per pinned schema. Screen tests build their
// fixtures from these factories; the bound test reads the registry.
// ---------------------------------------------------------------------------

const ASKED_BY = { id: 'person-1', kind: 'person', over: 'console' };

export function approvalItem(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    approval_id: 'action_approval:a1b2c3d4',
    state: 'pending',
    op: 'orders.write',
    action_class: 'write',
    plan_digest: '3f5a9c7e2b8d1406a7c4e9f0b2d8135c6a4e7f90b2c5d8e1f3a6b9c2d5e8f1a4',
    proposer: 'agent-b',
    asked_over: 'console',
    gate_class: 'high',
    gate_source: 'builtin',
    money: false,
    approver_roles: ['approver'],
    expires_at_ms: 0,
    asked_by: ASKED_BY,
    asked_at_ms: 0,
    why_asked: 'the rule covers the called tool',
    approvers_needed: 1,
    above_every_bypass: false,
    ...overrides,
  };
}

export function elevationView(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    elevation_id: 'e-1',
    grantee: 'agent-a',
    status: 'pending',
    scopes: [{ graph: 'finance', action: 'read' }],
    span_ms: 3_600_000,
    justification: 'quarter close',
    request_digest: 'abcdef0123456789ffff',
    requested_at_ms: 0,
    revision: 1,
    remaining_ms: 0,
    own: false,
    ...overrides,
  };
}

export function elevationWrite(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    ...elevationView(),
    receipt: { audit_ref: 'audit-1', request_digest: 'abcdef0123456789ffff' },
    ...overrides,
  };
}

export function runningAgent(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    agent_id: 'agent-a',
    run_id: 'run-1',
    work_item_id: 'wi-1',
    stage: 'running',
    state: 'running',
    controls: ['pause', 'stop'],
    parent_run_id: null,
    paused_by: [],
    waits_for_model: null,
    ...overrides,
  };
}

export function runningAgents(agents: Record<string, unknown>[]): Record<string, unknown> {
  return {
    schema_version: '1',
    count: agents.length,
    agents,
    model_limits: [],
  };
}

export function model(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    id: 'gpt-test',
    display_name: 'GPT test',
    provider: 'test',
    default: false,
    price: null,
    ...overrides,
  };
}

export function modelsList(models: Record<string, unknown>[]): Record<string, unknown> {
  return { value: { models, next_cursor: null } };
}

export function ownerApproverGroup(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    group_id: 'release-approvers',
    scopes: ['orders:approve'],
    approves: 'Members approve release orders.',
    ...overrides,
  };
}

export function ownerApproversGet(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    state: 'unasked',
    question: 'You are the only person here. Do you want to approve these kinds of action yourself?',
    list_digest: 'd4e5f6a7b8c9d0e1f2a3b4c5d6e7f8a9b0c1d2e3f4a5b6c7d8e9f0a1b2c3d4e5',
    groups: [ownerApproverGroup()],
    ...overrides,
  };
}

export function ownerApproversChoose(): Record<string, unknown> {
  return { state: 'answered', groups: [ownerApproverGroup()] };
}

export function governedKindsPending(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    action_id: 'action_kind:9f8e7d6c',
    notice: 'This version brings 2 new kinds of action. They refuse until an administrator approves them.',
    kinds: [
      {
        kind: 'playbook.heal',
        title: 'Heal a playbook step',
        allows: 'Runs one approved heal step of a playbook.',
        approver_group: 'governance-admin',
        bound_digest: 'a1b2c3d4e5f6a7b8c9d0e1f2a3b4c5d6e7f8a9b0c1d2e3f4a5b6c7d8e9f0a1b2',
      },
    ],
    ...overrides,
  };
}

export function screenSession(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    session_id: 'cu-session-1',
    host_record_id: 'host-1',
    requester: 'agent-a',
    purpose: 'fill in the timesheet',
    scope: 'tenant',
    class: 'assistant',
    state: 'open',
    start_ms: 0,
    end_ms: null,
    steps: ['opened the timesheet', 'typed the week'],
    ...overrides,
  };
}

export function planetEntry(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    seq: 1,
    client_id: 'client-1',
    kind: 'edit',
    op: 'dig',
    params: { shape: 'sphere' },
    bounds: ['00000000000000000000000000000000', '00000000000000000000000000000001'],
    edit_level: 0,
    actor: 'person-1',
    tick: 0,
    grant_id: null,
    approval_id: null,
    ...overrides,
  };
}

export function chatRow(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    id: 'a2a-context-1',
    title: 'Late orders',
    updated_at: '2026-12-30T10:00:00Z',
    turns: 1,
    open: false,
    doors: ['arbora-terminal'],
    ...overrides,
  };
}

export function chatTurn(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    task_id: 'work-item:1',
    asked: 'Which orders are late?',
    asked_at: '2026-12-30T10:00:00Z',
    agent: null,
    state: 'done',
    answer: 'Two orders are late.',
    message: null,
    ...overrides,
  };
}

export function chatHistory(messages: Record<string, unknown>[], overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return { value: { chat: { ...chatRow({ turns: messages.length }), messages, left_out: 0, ...overrides } } };
}

/** One registry entry: the canonical stand-in of one pinned schema. */
export interface RegistryEntry {
  schema: string;
  value: unknown;
}

export const ANSWER_STAND_INS: RegistryEntry[] = [
  {
    schema: 'door-envelope',
    value: { ok: true, result: { n: 1 }, meta: { registry_digest: 'd-1', api_version: 'v1' } },
  },
  { schema: 'agent-result', value: { value: { tasks: [{ task_id: 't-1', status: 'running' }] } } },
  { schema: 'chat-row', value: chatRow() },
  { schema: 'chat-turn', value: chatTurn() },
  { schema: 'chat', value: (chatHistory([chatTurn()]).value as { chat: unknown }).chat },
  { schema: 'chats-list', value: { value: { chats: [chatRow()], next_cursor: null } } },
  { schema: 'chats-get', value: chatHistory([chatTurn()]) },
  { schema: 'elevation-view', value: elevationView() },
  { schema: 'elevation-page', value: { elevations: [elevationView()] } },
  { schema: 'elevation-write', value: elevationWrite() },
  { schema: 'approvals-item', value: approvalItem() },
  {
    schema: 'approvals-list',
    value: { items: [approvalItem()], next_cursor: null, not_readable: 0 },
  },
  { schema: 'approvals-decide', value: { item: approvalItem({ state: 'approved' }), changed: true } },
  { schema: 'capacity-agents-running', value: runningAgents([runningAgent()]) },
  { schema: 'models-list', value: modelsList([model()]) },
  { schema: 'owner-approvers-get', value: ownerApproversGet() },
  { schema: 'owner-approvers-choose', value: ownerApproversChoose() },
  { schema: 'governed-kinds-pending', value: governedKindsPending() },
  {
    schema: 'computer-use-sessions',
    value: { sessions: [screenSession()], next_cursor: null },
  },
  { schema: 'computer-use-stop', value: { stopped: ['cu-session-1'], not_confirmed: [] } },
  {
    schema: 'planet-policy',
    value: {
      world_id: 'world-1',
      world_revision: 3,
      policy: 'claims',
      free_build: false,
      player_fire: false,
      bodies: [],
      recipe_version: '1',
      rights: { build: true, terraform: false },
      grant: null,
    },
  },
  { schema: 'planet-entry', value: planetEntry() },
  {
    schema: 'planet-edits',
    value: {
      entries: [planetEntry()],
      next_after_seq: 1,
      end_seq: 1,
      world_revision: 3,
    },
  },
  {
    schema: 'planet-snapshots',
    value: {
      records: [
        {
          brick_key: '0123456789abcdef0123456789abcdef',
          last_seq: 1,
          digest: 'ae4b3280e56e2faf83f414a6e3dabe9d5fbe18976544c05fed121accb85b53fc',
          bytes_b64: 'AAEC',
        },
      ],
      next_cursor: null,
      world_revision: 3,
    },
  },
];
