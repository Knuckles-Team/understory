import { invoke } from '@/src/lib/arbora/client';
import {
  agentMessage,
  approveElevation,
  cancelTask,
  extractOutput,
  extractTaskId,
  listElevations,
  listTasks,
  revokeElevation,
} from '@/src/lib/arbora/ops';
import { elevationView, standIn } from './helpers/stand-ins';

jest.mock('@/src/lib/arbora/client', () => ({ invoke: jest.fn() }));

const invokeMock = invoke as jest.MockedFunction<typeof invoke>;

beforeEach(() => {
  invokeMock.mockReset();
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

describe('result reading', () => {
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
