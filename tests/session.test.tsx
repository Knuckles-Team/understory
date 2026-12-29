import { act, fireEvent, render, screen } from '@testing-library/react-native';
import SessionScreen from '@/src/app/session/[id]';
import { ArboraError, invoke } from '@/src/lib/arbora/client';
import { screenSession, standIn } from './helpers/stand-ins';

jest.mock('expo-router', () => ({
  router: { push: jest.fn(), back: jest.fn() },
  useLocalSearchParams: () => ({ id: 'cu-session-1' }),
}));
// The calls are observed at the transport: the real ops wrappers carry the
// served sessions and the stops to the screen (UNDERSTORY-SURFACES-R023).
jest.mock('@/src/lib/arbora/client', () => ({
  ...jest.requireActual('@/src/lib/arbora/client'),
  invoke: jest.fn(),
}));

const invokeMock = invoke as jest.MockedFunction<typeof invoke>;

/** The served answers of the read, in the order the screen reads them. */
let sessionsAnswers: (Record<string, unknown> | ArboraError)[] = [];
let sessionsCall = 0;
/** The served answers or refusals of the stops, in the order they are sent. */
let stopAnswers: (Record<string, unknown> | ArboraError)[] = [];
let stopCall = 0;

function installServe(): void {
  sessionsAnswers = [];
  sessionsCall = 0;
  stopAnswers = [];
  stopCall = 0;
  invokeMock.mockImplementation(async (op: string) => {
    if (op === 'computer_use.sessions') {
      const next = sessionsAnswers[sessionsCall] ?? sessionsAnswers[sessionsAnswers.length - 1];
      sessionsCall += 1;
      if (!next) throw new ArboraError('BAD_RESPONSE', 0, true, {}, 'No served answer was staged.');
      if (next instanceof ArboraError) throw next;
      return next;
    }
    if (op === 'computer_use.stop') {
      const next = stopAnswers[stopCall];
      stopCall += 1;
      if (next instanceof ArboraError) throw next;
      // The stop answer is never read: the view shows the next read. A
      // stub whose value is never read stays out of the pinned schemas
      // (the scope rule of the stand-in helper).
      return next ?? { stopped: [], not_confirmed: [] };
    }
    throw new ArboraError('OP_NOT_SERVED', 404, false, {}, 'The operation is not served.');
  });
}

beforeEach(() => {
  jest.useFakeTimers();
  invokeMock.mockReset();
});

afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

describe('screen sessions', () => {
  // spec: UNDERSTORY-SURFACES-R023
  test('shows every live session and ends it', async () => {
    installServe();
    sessionsAnswers = [
      standIn('computer-use-sessions', {
        sessions: [
          screenSession(),
          screenSession({
            session_id: 'cu-session-2',
            purpose: 'book the travel',
            steps: ['opened the booking page'],
          }),
        ],
        next_cursor: null,
      }),
    ];
    await render(<SessionScreen />);
    // Every live session, each with its steps as text.
    expect(await screen.findByText('cu-session-1')).toBeOnTheScreen();
    expect(screen.getByText('cu-session-2')).toBeOnTheScreen();
    expect(screen.getByText('Purpose: fill in the timesheet')).toBeOnTheScreen();
    expect(screen.getByText('typed the week')).toBeOnTheScreen();
    expect(screen.getByText('opened the booking page')).toBeOnTheScreen();
    // End one: one served call naming the session.
    await fireEvent.press(screen.getAllByText('End session')[0]);
    await act(async () => {
      await jest.advanceTimersByTimeAsync(0);
    });
    expect(invokeMock).toHaveBeenCalledWith(
      'computer_use.stop',
      { session_id: 'cu-session-1' },
      { idempotencyKey: expect.any(String) },
    );
    // End all: one served call for the tenant.
    await fireEvent.press(screen.getByText('End all sessions'));
    await act(async () => {
      await jest.advanceTimersByTimeAsync(0);
    });
    expect(invokeMock).toHaveBeenCalledWith(
      'computer_use.stop',
      { all: true },
      { idempotencyKey: expect.any(String) },
    );
    const stops = invokeMock.mock.calls.filter(([op]) => op === 'computer_use.stop');
    expect(stops).toHaveLength(2);
  });

  // spec: UNDERSTORY-SURFACES-R023
  test('a provider that does not answer keeps the session shown as open', async () => {
    installServe();
    sessionsAnswers = [standIn('computer-use-sessions', { sessions: [screenSession()], next_cursor: null })];
    stopAnswers = [
      new ArboraError(
        'stop_not_confirmed',
        502,
        true,
        {},
        'The provider did not answer; the session takes no further call.',
      ),
    ];
    await render(<SessionScreen />);
    expect(await screen.findByText('cu-session-1')).toBeOnTheScreen();
    await fireEvent.press(screen.getByText('End session'));
    await act(async () => {
      await jest.advanceTimersByTimeAsync(0);
    });
    // The refusal is shown with its code; the session stays shown as the
    // last read served it, and the state is shown by its name.
    expect(screen.getByText('stop_not_confirmed')).toBeOnTheScreen();
    expect(screen.getByText('cu-session-1')).toBeOnTheScreen();
    expect(screen.getByText('open')).toBeOnTheScreen();
  });

  // spec: UNDERSTORY-SURFACES-R023
  test('shows an empty list as the empty list', async () => {
    installServe();
    sessionsAnswers = [standIn('computer-use-sessions', { sessions: [], next_cursor: null })];
    await render(<SessionScreen />);
    expect(await screen.findByText('No live sessions.')).toBeOnTheScreen();
  });

  // spec: UNDERSTORY-SURFACES-R023
  test('shows a refused read with its code', async () => {
    installServe();
    sessionsAnswers = [
      new ArboraError('SESSION_FORBIDDEN', 403, false, {}, 'The caller lacks the scope.', 'r-23'),
    ];
    await render(<SessionScreen />);
    expect(await screen.findByText('SESSION_FORBIDDEN')).toBeOnTheScreen();
    expect(screen.getByText(/request_id: r-23/)).toBeOnTheScreen();
    expect(screen.queryByText('No live sessions.')).toBeNull();
  });
});
