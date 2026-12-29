import { act, fireEvent, render, screen } from '@testing-library/react-native';
import RunsScreen from '@/src/app/(tabs)/runs';
import { ArboraError, invoke } from '@/src/lib/arbora/client';
import type { RunningAgents } from '@/src/lib/arbora/ops';
import { captureAlerts } from './helpers/alert';
import { runningAgent, runningAgents, standIn } from './helpers/stand-ins';

jest.mock('expo-router', () => ({ router: { push: jest.fn(), back: jest.fn() } }));
// The calls are observed at the transport: the real ops wrappers carry the
// served fleet and the controls to the screen (UNDERSTORY-SURFACES-R022).
jest.mock('@/src/lib/arbora/client', () => ({
  ...jest.requireActual('@/src/lib/arbora/client'),
  invoke: jest.fn(),
}));

const invokeMock = invoke as jest.MockedFunction<typeof invoke>;

/** The served answers of the one read, in the order the screen reads them. */
let fleets: (RunningAgents | ArboraError)[] = [];
let fleetCall = 0;

function installServe(): void {
  fleets = [];
  fleetCall = 0;
  invokeMock.mockImplementation(async (op: string) => {
    if (op === 'agents.tasks.list') return { tasks: [] };
    if (op === 'capacity.agents.running') {
      const next = fleets[fleetCall] ?? fleets[fleets.length - 1];
      fleetCall += 1;
      if (!next) throw new ArboraError('BAD_RESPONSE', 0, true, {}, 'No served answer was staged.');
      if (next instanceof ArboraError) throw next;
      return next;
    }
    if (op === 'agents.tasks.pause' || op === 'agents.tasks.resume' || op === 'agents.tasks.cancel') {
      // The control answers are never read: the view shows the next read
      // (the row holds no state of its own). A stub whose value is never
      // read stays out of the pinned schemas (the scope rule of the
      // stand-in helper).
      return {};
    }
    throw new ArboraError('OP_NOT_SERVED', 404, false, {}, 'The operation is not served.');
  });
}

function countCalls(op: string): number {
  return invokeMock.mock.calls.filter(([called]) => called === op).length;
}

beforeEach(() => {
  jest.useFakeTimers();
  invokeMock.mockReset();
});

afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

describe('running agents', () => {
  // spec: UNDERSTORY-SURFACES-R022
  test('shows every agent once and controls it by one call', async () => {
    installServe();
    fleets = [
      standIn('capacity-agents-running', runningAgents([
        runningAgent({
          run_id: 'run-1',
          agent_id: 'agent-a',
          stage: 'running',
          state: 'running',
          controls: ['pause', 'stop'],
        }),
        runningAgent({
          run_id: 'run-2',
          agent_id: 'agent-b',
          stage: 'leased',
          state: 'paused',
          controls: ['resume', 'stop'],
        }),
        runningAgent({
          run_id: 'run-3',
          agent_id: 'agent-c',
          stage: 'leased',
          state: 'running',
          controls: ['stop'],
          waits_for_model: { endpoint: 'gpt-test', position: 2, waiting_ms: 1500 },
        }),
      ])) as unknown as RunningAgents,
    ];
    const alerts = captureAlerts();
    await render(<RunsScreen />);
    // Every running and waiting agent exactly once.
    for (const runId of ['run-1', 'run-2', 'run-3']) {
      expect(screen.getAllByText(runId)).toHaveLength(1);
    }
    // The waiting agent shows what it waits for, as served.
    expect(screen.getByText(/Waits for gpt-test at position 2/)).toBeOnTheScreen();
    // Pause: one served call for one run.
    await fireEvent.press(screen.getByText('Pause'));
    await act(async () => {
      await jest.advanceTimersByTimeAsync(0);
    });
    expect(invokeMock).toHaveBeenCalledWith(
      'agents.tasks.pause',
      { run_id: 'run-1' },
      { idempotencyKey: expect.any(String) },
    );
    // Resume: one served call for the paused run.
    await fireEvent.press(screen.getByText('Resume'));
    await act(async () => {
      await jest.advanceTimersByTimeAsync(0);
    });
    expect(invokeMock).toHaveBeenCalledWith(
      'agents.tasks.resume',
      { run_id: 'run-2' },
      { idempotencyKey: expect.any(String) },
    );
    // Stop asks first and names the agent; the third Stop button is the
    // third card, in the served order.
    await fireEvent.press(screen.getAllByText('Stop')[2]);
    await act(async () => {
      await jest.advanceTimersByTimeAsync(0);
    });
    expect(alerts.lastMessage()).toContain('agent-c');
    expect(alerts.lastMessage()).toContain('run-3');
    expect(countCalls('agents.tasks.cancel')).toBe(0);
    alerts.press('Stop');
    await act(async () => {
      await jest.advanceTimersByTimeAsync(0);
    });
    expect(invokeMock).toHaveBeenCalledWith(
      'agents.tasks.cancel',
      { task_id: 'run-3' },
      { idempotencyKey: expect.any(String) },
    );
    // Each control was one served call, and the next read shows the result
    // after every one of them.
    expect(countCalls('agents.tasks.pause')).toBe(1);
    expect(countCalls('agents.tasks.resume')).toBe(1);
    expect(countCalls('agents.tasks.cancel')).toBe(1);
    expect(countCalls('capacity.agents.running')).toBe(4);
  });

  // spec: UNDERSTORY-SURFACES-R022
  test('shows an empty fleet as the empty fleet', async () => {
    installServe();
    fleets = [standIn('capacity-agents-running', runningAgents([])) as unknown as RunningAgents];
    await render(<RunsScreen />);
    expect(await screen.findByText('No agents running.')).toBeOnTheScreen();
  });

  // spec: UNDERSTORY-SURFACES-R022
  test('shows a refused read with its code', async () => {
    installServe();
    fleets = [new ArboraError('INTERNAL', 500, true, {}, 'Request refused', 'r-22')];
    await render(<RunsScreen />);
    expect(await screen.findByText('INTERNAL')).toBeOnTheScreen();
    expect(screen.getByText(/request_id: r-22/)).toBeOnTheScreen();
    expect(screen.queryByText('No agents running.')).toBeNull();
  });

  // spec: UNDERSTORY-SURFACES-R022
  test('a gateway that does not answer shows that it is away', async () => {
    installServe();
    fleets = [
      new ArboraError('NETWORK_ERROR', 0, true, {}, 'Could not reach Arbora. The operation timed out.'),
    ];
    await render(<RunsScreen />);
    expect(await screen.findByText('NETWORK_ERROR')).toBeOnTheScreen();
    expect(screen.getByText(/Could not reach Arbora/)).toBeOnTheScreen();
    expect(screen.queryByText('No agents running.')).toBeNull();
  });
});
