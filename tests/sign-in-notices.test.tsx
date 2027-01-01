import { act, render, screen } from '@testing-library/react-native';
import { SignInNotices } from '@/src/components/sign-in-notices';
import { ArboraError, invoke } from '@/src/lib/arbora/client';

// The read is observed at the transport: the real readSecurityNotice parses it.
jest.mock('@/src/lib/arbora/client', () => ({
  ...jest.requireActual('@/src/lib/arbora/client'),
  invoke: jest.fn(),
}));

const invokeMock = invoke as jest.MockedFunction<typeof invoke>;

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

beforeEach(() => {
  invokeMock.mockReset();
});

describe('sign-in notices', () => {
  // spec: UNDERSTORY-SURFACES-R042
  test('the served recovery notice shows after sign-in', async () => {
    invokeMock.mockResolvedValue(sessions(SECURITY));
    await render(<SignInNotices />);
    expect(await screen.findByText(SECURITY)).toBeOnTheScreen();
    expect(invokeMock.mock.calls.map(([op]) => op)).toEqual(['identity.self.sessions.list']);
  });

  // spec: UNDERSTORY-SURFACES-R042
  test('a served sentence longer than 500 characters is cut and marked as cut', async () => {
    const long = 'x'.repeat(520);
    invokeMock.mockResolvedValue(sessions(long));
    await render(<SignInNotices />);
    expect(await screen.findByText(`${long.slice(0, 500)}…`)).toBeOnTheScreen();
    expect(screen.queryByText(long)).toBeNull();
  });

  // spec: UNDERSTORY-SURFACES-R042
  test('a refused read shows no notice and blocks nothing', async () => {
    invokeMock.mockRejectedValue(new ArboraError('OP_NOT_SERVED', 404, false, {}, 'The operation is not served.'));
    await render(<SignInNotices />);
    await act(async () => {});
    expect(screen.queryAllByText(/./)).toHaveLength(0);
  });
});
