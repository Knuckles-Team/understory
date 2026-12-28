import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { router } from 'expo-router';
import { SignInNotices } from '@/src/components/sign-in-notices';
import { ArboraError, invoke } from '@/src/lib/arbora/client';
import { governedKindsPending, standIn } from './helpers/stand-ins';

jest.mock('expo-router', () => ({ router: { push: jest.fn() } }));
// The reads are observed at the transport: the real readPendingKinds and
// readSecurityNotice parse the served answers the notices show.
jest.mock('@/src/lib/arbora/client', () => ({
  ...jest.requireActual('@/src/lib/arbora/client'),
  invoke: jest.fn(),
}));

const invokeMock = invoke as jest.MockedFunction<typeof invoke>;
const pushMock = router.push as jest.MockedFunction<typeof router.push>;

/** The served recovery sentence of ARBORA-IDENTITY-R036. */
const SECURITY =
  'An approver was restored on the server at 2026-12-27 09:00. Own proposals can be approved from 2026-12-28 09:00.';

/**
 * The session read of ARBORA-IDENTITY-R036 is a waiting wire: where the
 * additive `security_notice` field sits is not pinned yet, so this row is
 * a deliberate tolerance probe for a shape arbora does not publish and
 * stays out of the pinned schemas (the scope rule of the stand-in helper).
 */
function sessions(securityNotice: string | null): Record<string, unknown> {
  return {
    sessions: [
      { session_id: 'session-1', ...(securityNotice ? { security_notice: securityNotice } : {}) },
    ],
  };
}

function serve(opts: { security?: string | null; pending?: Record<string, unknown> | null }): void {
  invokeMock.mockImplementation(async (op: string) => {
    if (op === 'identity.self.sessions.list') return sessions(opts.security ?? null);
    if (op === 'governed.kinds.pending') {
      if (!opts.pending) {
        throw new ArboraError('OP_NOT_SERVED', 404, false, {}, 'The operation is not served.');
      }
      return opts.pending;
    }
    throw new ArboraError('BAD_OP_ID', 0, false, {}, `unexpected op ${op}`);
  });
}

/** The pending-kinds answer, checked against the pinned schema. */
function pendingStandIn(): Record<string, unknown> {
  return standIn('governed-kinds-pending', governedKindsPending());
}

beforeEach(() => {
  jest.useFakeTimers();
  invokeMock.mockReset();
  pushMock.mockReset();
});

afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

describe('sign-in notices', () => {
  // spec: UNDERSTORY-SURFACES-R042
  test('served notices show after sign-in and link to the request', async () => {
    const pending = pendingStandIn();
    const notice = pending.notice as string;
    serve({ security: SECURITY, pending });
    await render(<SignInNotices />);
    await act(async () => {
      await jest.advanceTimersByTimeAsync(0);
    });
    // The first served sentence: the recovery notice of the session.
    expect(screen.getByText(SECURITY)).toBeOnTheScreen();
    // The second served sentence: the new kinds of action.
    expect(screen.getByText(notice)).toBeOnTheScreen();
    // One call each, made when the person signs in.
    expect(invokeMock).toHaveBeenCalledTimes(2);
    const ops = invokeMock.mock.calls.map(([op]) => op);
    expect(ops).toContain('identity.self.sessions.list');
    expect(ops).toContain('governed.kinds.pending');
    // The notice links to the request in the approvals list.
    await fireEvent.press(screen.getByText('Open approvals'));
    expect(pushMock).toHaveBeenCalledWith('/approvals');
  });

  // spec: UNDERSTORY-SURFACES-R042
  test('the second notice closes for this session and comes back at the next sign-in', async () => {
    const pending = pendingStandIn();
    const notice = pending.notice as string;
    serve({ security: SECURITY, pending });
    const first = await render(<SignInNotices />);
    await screen.findByText(notice);
    await fireEvent.press(screen.getByLabelText('Close'));
    // The second is closed for this session; the first cannot be closed.
    expect(screen.queryByText(notice)).toBeNull();
    expect(screen.getByText(SECURITY)).toBeOnTheScreen();
    await first.unmount();
    // The next sign-in mounts the notices again and the served notice returns.
    await render(<SignInNotices />);
    await screen.findByText(notice);
  });

  // spec: UNDERSTORY-SURFACES-R042
  test('a served sentence longer than 500 characters is cut and marked as cut', async () => {
    const long = 'x'.repeat(520);
    serve({ security: null, pending: governedKindsPending({ notice: long }) });
    await render(<SignInNotices />);
    expect(await screen.findByText(`${long.slice(0, 500)}…`)).toBeOnTheScreen();
    expect(screen.queryByText(long)).toBeNull();
  });

  // spec: UNDERSTORY-SURFACES-R042
  test('a refused read shows no notice and blocks nothing', async () => {
    invokeMock.mockRejectedValue(
      new ArboraError('OP_NOT_SERVED', 404, false, {}, 'The operation is not served.'),
    );
    await render(<SignInNotices />);
    await act(async () => {
      await jest.advanceTimersByTimeAsync(0);
    });
    // The row defines no refusal state: nothing shows, and the signed-in
    // surface is not blocked. While arbora does not serve the reads there
    // is no served sentence to show.
    expect(screen.queryAllByText(/./)).toHaveLength(0);
  });
});
