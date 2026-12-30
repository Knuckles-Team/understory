import { ArboraError, invoke } from '@/src/lib/arbora/client';
import { loadTokens } from '@/src/lib/auth/tokens';
import {
  agentMessage,
  approveElevation,
  cancelTask,
  decideApproval,
  extractOutput,
  extractTaskId,
  listApprovals,
  listElevations,
  listTasks,
  requestElevation,
  revokeElevation,
  runAgent,
} from '@/src/lib/arbora/ops';
import { elevationView, standIn } from './helpers/stand-ins';

jest.mock('@/src/lib/arbora/client', () => ({
  invoke: jest.fn(),
  ArboraError: class ArboraError extends Error {
    readonly code: string;
    readonly httpStatus: number;
    readonly retryable: boolean;
    readonly details: Record<string, unknown>;
    constructor(
      code: string,
      httpStatus: number,
      retryable: boolean,
      details: Record<string, unknown>,
      message?: string,
    ) {
      super(message ?? code);
      this.name = 'ArboraError';
      this.code = code;
      this.httpStatus = httpStatus;
      this.retryable = retryable;
      this.details = details;
    }
  },
}));
jest.mock('@/src/lib/auth/tokens', () => ({ loadTokens: jest.fn() }));

const invokeMock = invoke as jest.MockedFunction<typeof invoke>;
const loadTokensMock = loadTokens as jest.MockedFunction<typeof loadTokens>;

beforeEach(() => {
  invokeMock.mockReset();
  loadTokensMock.mockReset();
});

describe('effects carry an idempotency key', () => {
  // spec: UNDERSTORY-DOOR-R003
  test('approve sends the digest the approver saw with a fresh key', async () => {
    invokeMock.mockResolvedValue({});
    await approveElevation('e-1', 'digest-1');
    await approveElevation('e-1', 'digest-1');
    const [first, second] = invokeMock.mock.calls;
    expect(first?.[0]).toBe('access.elevation.approve');
    expect(first?.[1]).toEqual({ elevation_id: 'e-1', request_digest: 'digest-1' });
    expect(first?.[2]?.idempotencyKey).toMatch(/^[0-9a-f-]{36}$/);
    expect(first?.[2]?.idempotencyKey).not.toBe(second?.[2]?.idempotencyKey);
  });

  // spec: UNDERSTORY-DOOR-R003
  test('revoke and cancel are keyed effects', async () => {
    invokeMock.mockResolvedValue({});
    await revokeElevation('e-1');
    await cancelTask('t-1');
    expect(invokeMock.mock.calls.map((c) => [c[0], c[1], typeof c[2]?.idempotencyKey])).toEqual([
      ['access.elevation.revoke', { elevation_id: 'e-1' }, 'string'],
      ['agents.tasks.cancel', { task_id: 't-1' }, 'string'],
    ]);
  });
});

describe('gated writes confirm the autonomy plan', () => {
  const confirm = (planRef: string | null) =>
    new ArboraError(
      'CONFIRMATION_REQUIRED',
      428,
      false,
      planRef === null ? {} : { plan_ref: planRef },
    );

  // spec: UNDERSTORY-SURFACES-R011
  test('decide resubmits under the same key with the served plan ref', async () => {
    invokeMock
      .mockRejectedValueOnce(confirm('arbora_plan:plan-1'))
      .mockResolvedValueOnce({ item: { state: 'approved' } });
    await decideApproval({
      approvalId: 'a-1',
      decision: 'approved',
      planDigest: 'd-1',
      reason: 'the person decided',
    });
    expect(invokeMock).toHaveBeenCalledTimes(2);
    const [first, second] = invokeMock.mock.calls;
    expect(first?.[0]).toBe('approvals.decide');
    expect(second?.[0]).toBe('approvals.decide');
    expect(second?.[1]).toEqual(first?.[1]);
    expect(first?.[2]?.idempotencyKey).toMatch(/^[0-9a-f-]{36}$/);
    expect(second?.[2]?.idempotencyKey).toBe(first?.[2]?.idempotencyKey);
    expect(second?.[2]?.planRef).toBe('arbora_plan:plan-1');
  });

  // spec: UNDERSTORY-SURFACES-R011
  test('decide throws when the confirmation carries no plan ref', async () => {
    invokeMock.mockRejectedValueOnce(confirm(null));
    await expect(
      decideApproval({
        approvalId: 'a-1',
        decision: 'denied',
        planDigest: 'd-1',
        reason: 'the person decided',
      }),
    ).rejects.toThrow('CONFIRMATION_REQUIRED');
    expect(invokeMock).toHaveBeenCalledTimes(1);
  });

  // spec: UNDERSTORY-SURFACES-R011
  test('decide throws any other refusal unchanged', async () => {
    invokeMock.mockRejectedValueOnce(
      new ArboraError('APPROVAL_REQUIRED', 403, false, { reason: 'approval_pending' }),
    );
    await expect(
      decideApproval({
        approvalId: 'a-1',
        decision: 'approved',
        planDigest: 'd-1',
        reason: 'the person decided',
      }),
    ).rejects.toThrow('APPROVAL_REQUIRED');
    expect(invokeMock).toHaveBeenCalledTimes(1);
  });

  // spec: UNDERSTORY-SURFACES-R004
  test('the elevation request carries a key and confirms', async () => {
    invokeMock
      .mockRejectedValueOnce(confirm('arbora_plan:plan-2'))
      .mockResolvedValueOnce({ elevation_id: 'e-9' });
    const answer = await requestElevation({
      scopes: [{ graph: 'understory', action: 'read' }],
      spanMs: 600000,
      justification: 'test',
    });
    expect(answer).toEqual({ elevation_id: 'e-9' });
    expect(invokeMock).toHaveBeenCalledTimes(2);
    const [first, second] = invokeMock.mock.calls;
    expect(first?.[0]).toBe('access.elevation.request');
    expect(first?.[2]?.idempotencyKey).toMatch(/^[0-9a-f-]{36}$/);
    expect(second?.[2]?.idempotencyKey).toBe(first?.[2]?.idempotencyKey);
    expect(second?.[2]?.planRef).toBe('arbora_plan:plan-2');
  });

  // spec: UNDERSTORY-SURFACES-R004
  test('approve confirms under the same key', async () => {
    invokeMock
      .mockRejectedValueOnce(confirm('arbora_plan:plan-3'))
      .mockResolvedValueOnce({ status: 'approved' });
    await approveElevation('e-1', 'digest-1');
    expect(invokeMock).toHaveBeenCalledTimes(2);
    const [first, second] = invokeMock.mock.calls;
    expect(second?.[2]?.idempotencyKey).toBe(first?.[2]?.idempotencyKey);
    expect(second?.[2]?.planRef).toBe('arbora_plan:plan-3');
  });

  // spec: UNDERSTORY-SURFACES-R003
  test('cancel confirms under the same key', async () => {
    invokeMock
      .mockRejectedValueOnce(confirm('arbora_plan:plan-4'))
      .mockResolvedValueOnce({ state: 'cancelled' });
    await cancelTask('t-1');
    expect(invokeMock).toHaveBeenCalledTimes(2);
    const [first, second] = invokeMock.mock.calls;
    expect(second?.[2]?.idempotencyKey).toBe(first?.[2]?.idempotencyKey);
    expect(second?.[2]?.planRef).toBe('arbora_plan:plan-4');
  });

  // spec: UNDERSTORY-SURFACES-R002
  test('run confirms under the same key', async () => {
    invokeMock
      .mockRejectedValueOnce(confirm('arbora_plan:plan-5'))
      .mockResolvedValueOnce({ task_id: 't-1' });
    await runAgent(agentMessage('hello'));
    expect(invokeMock).toHaveBeenCalledTimes(2);
    const [first, second] = invokeMock.mock.calls;
    expect(first?.[0]).toBe('agents.run');
    expect(second?.[1]).toEqual(first?.[1]);
    expect(second?.[2]?.idempotencyKey).toBe(first?.[2]?.idempotencyKey);
    expect(second?.[2]?.planRef).toBe('arbora_plan:plan-5');
  });
});

describe('result reading', () => {
  // spec: UNDERSTORY-SURFACES-R040
  test('asks with without_approver only when the caller holds identity:read', async () => {
    invokeMock.mockResolvedValue({ items: [], next_cursor: null });
    loadTokensMock.mockResolvedValue(null);
    await listApprovals();
    expect(invokeMock).toHaveBeenCalledTimes(1);
    expect(invokeMock).toHaveBeenCalledWith('approvals.list', { limit: 50 });
    loadTokensMock.mockResolvedValue({
      accessToken: 'access-1',
      refreshToken: null,
      expiresAt: 0,
      scope: 'openid identity:read',
      claims: {},
    });
    await listApprovals();
    expect(invokeMock).toHaveBeenCalledTimes(2);
    expect(invokeMock).toHaveBeenLastCalledWith('approvals.list', {
      limit: 50,
      without_approver: true,
    });
  });

  // spec: UNDERSTORY-SURFACES-R002
  test('reads tasks from the list result and drops rows without an id', async () => {
    // The engine fills the value per catalog, so the rows inside are loose
    // on purpose; the envelope is the served AgentResult (R021 stand-in).
    invokeMock.mockResolvedValue(
      standIn('agent-result', {
        value: { tasks: [{ task_id: 't-1', status: 'running' }, { status: 'x' }, { id: 't-2' }] },
      }),
    );
    const tasks = await listTasks(30);
    expect(invokeMock).toHaveBeenCalledWith('agents.tasks.list', { limit: 30 });
    expect(tasks.map((t) => [t.id, t.status])).toEqual([
      ['t-1', 'running'],
      ['t-2', 'unknown'],
    ]);
  });

  // spec: UNDERSTORY-SURFACES-R004
  test('reads elevations from a list or a page', async () => {
    // The page branch is the served ElevationPage; the bare-array branch is
    // a tolerance probe for a shape arbora does not publish, so it stays out
    // of the schema (UNDERSTORY-SURFACES-R021).
    invokeMock
      .mockResolvedValueOnce([{ elevation_id: 'e-1' }])
      .mockResolvedValueOnce(
        standIn('elevation-page', { elevations: [elevationView({ elevation_id: 'e-2' })] }),
      );
    expect((await listElevations()).map((e) => e.elevation_id)).toEqual(['e-1']);
    expect((await listElevations()).map((e) => e.elevation_id)).toEqual(['e-2']);
  });

  // spec: UNDERSTORY-SURFACES-R006
  test('builds the agent message and reads the reply text and task id', () => {
    const message = agentMessage('hello');
    expect(message).toMatchObject({ kind: 'message', role: 'user', parts: [{ kind: 'text', text: 'hello' }] });
    expect(extractOutput({ value: { output: 'done' } })).toBe('done');
    expect(extractOutput({ parts: [{ text: 'a' }, { content: { text: 'b' } }] })).toBe('a\nb');
    expect(extractTaskId({ task_id: 't-9' })).toBe('t-9');
  });
});
