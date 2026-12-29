import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { router } from 'expo-router';
import OwnerApproversScreen from '@/src/app/owner-approvers';
import { ArboraError, invoke } from '@/src/lib/arbora/client';
import { ownerApproversChoose, ownerApproversGet, standIn } from './helpers/stand-ins';

jest.mock('expo-router', () => ({ router: { replace: jest.fn(), push: jest.fn(), back: jest.fn() } }));
// The calls are observed at the transport: the real readOwnerApprovers and
// chooseOwnerApprovers carry the served answers to the screen.
jest.mock('@/src/lib/arbora/client', () => ({
  ...jest.requireActual('@/src/lib/arbora/client'),
  invoke: jest.fn(),
}));

const invokeMock = invoke as jest.MockedFunction<typeof invoke>;
const replaceMock = router.replace as jest.MockedFunction<typeof router.replace>;

/** The served answers of the question, in the order the screen reads them. */
let gets: (Record<string, unknown> | ArboraError)[] = [];
/** The served answers or refusals of choose, in the order the screen sends them. */
let chooses: (Record<string, unknown> | ArboraError)[] = [];
let getCall = 0;
let chooseCall = 0;

function refusal(code: string, message: string): ArboraError {
  return new ArboraError(code, 409, false, {}, message);
}

/** The served get answer at `index`, narrowed to a record. */
function servedGet(index = 0): Record<string, unknown> {
  const value = gets[index];
  if (!value || value instanceof ArboraError) throw new Error('expected a served answer');
  return value;
}

function installServe(): void {
  gets = [standIn('owner-approvers-get', ownerApproversGet())];
  chooses = [];
  getCall = 0;
  chooseCall = 0;
  invokeMock.mockImplementation(async (op: string) => {
    if (op === 'identity.owner_approvers.get') {
      const next = gets[getCall] ?? gets[gets.length - 1];
      getCall += 1;
      if (next instanceof ArboraError) throw next;
      return next;
    }
    if (op === 'approvals.reauth') {
      // The client never reads the reauth answer: the producer builds the
      // evidence for the same session and never takes it from the call
      // (ARBORA-OPS-R918.12, ARBORA-IDENTITY-R034). A stub whose value is
      // never read stays out of the pinned schemas (the scope rule of the
      // stand-in helper).
      return {};
    }
    if (op === 'identity.owner_approvers.choose') {
      const next =
        chooses[chooseCall] ?? standIn('owner-approvers-choose', ownerApproversChoose());
      chooseCall += 1;
      if (next instanceof ArboraError) throw next;
      return next;
    }
    throw new ArboraError('OP_NOT_SERVED', 404, false, {}, 'The operation is not served.');
  });
}

beforeEach(() => {
  jest.useFakeTimers();
  invokeMock.mockReset();
  replaceMock.mockReset();
});

afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

describe('owner approvers', () => {
  // spec: UNDERSTORY-SURFACES-R041
  test('the owner is asked once and only the answer is sent', async () => {
    installServe();
    await render(<OwnerApproversScreen />);
    const question = servedGet()['question'] as string;
    const digest = servedGet()['list_digest'] as string;
    // The served question, as served.
    expect(await screen.findByText(question)).toBeOnTheScreen();
    // Every group with its served sentence.
    expect(screen.getByText('release-approvers')).toBeOnTheScreen();
    expect(screen.getByText('Members approve release orders.')).toBeOnTheScreen();
    // No answer is selected in advance: one read, and nothing was sent.
    expect(invokeMock).toHaveBeenCalledTimes(1);
    expect(invokeMock).toHaveBeenCalledWith('identity.owner_approvers.get');
    // Accept asks for the second factor, then sends the answer with the
    // digest of the list on the screen — the choice and the digest only.
    await fireEvent.press(screen.getByText('Accept'));
    await act(async () => {
      await jest.advanceTimersByTimeAsync(0);
    });
    expect(invokeMock).toHaveBeenCalledWith('approvals.reauth', { list_digest: digest });
    expect(invokeMock).toHaveBeenCalledWith('identity.owner_approvers.choose', {
      choice: 'accept',
      list_digest: digest,
    });
    // The question is answered and does not come back.
    expect(replaceMock).toHaveBeenCalledWith('/runs');
  });

  // spec: UNDERSTORY-SURFACES-R041
  test('decline sends the answer at once and claims no second factor', async () => {
    installServe();
    await render(<OwnerApproversScreen />);
    await screen.findByText(servedGet()['question'] as string);
    await fireEvent.press(screen.getByText('Decline'));
    await act(async () => {
      await jest.advanceTimersByTimeAsync(0);
    });
    expect(invokeMock).toHaveBeenCalledWith('identity.owner_approvers.choose', {
      choice: 'decline',
      list_digest: servedGet()['list_digest'],
    });
    const ops = invokeMock.mock.calls.map(([op]) => op);
    expect(ops).not.toContain('approvals.reauth');
    expect(replaceMock).toHaveBeenCalledWith('/runs');
  });

  // spec: UNDERSTORY-SURFACES-R041
  test('the list change loads the new list and asks again', async () => {
    installServe();
    chooses = [refusal('IDENTITY_OWNER_LIST_CHANGED', 'The list changed since it was read.')];
    const freshDigest = '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef';
    gets = [
      gets[0],
      standIn('owner-approvers-get', ownerApproversGet({
        question: 'A new question for the changed list.',
        list_digest: freshDigest,
      })),
    ];
    await render(<OwnerApproversScreen />);
    await screen.findByText(servedGet()['question'] as string);
    await fireEvent.press(screen.getByText('Accept'));
    await act(async () => {
      await jest.advanceTimersByTimeAsync(0);
    });
    // The refusal shows with its message, and the new list is on the screen.
    expect(screen.getByText('The list changed since it was read.')).toBeOnTheScreen();
    expect(screen.getByText('A new question for the changed list.')).toBeOnTheScreen();
    // The next answer carries the digest of the new list.
    await fireEvent.press(screen.getByText('Accept'));
    await act(async () => {
      await jest.advanceTimersByTimeAsync(0);
    });
    expect(invokeMock).toHaveBeenLastCalledWith('identity.owner_approvers.choose', {
      choice: 'accept',
      list_digest: freshDigest,
    });
  });

  // spec: UNDERSTORY-SURFACES-R041
  test('the reauth refusal asks for the second factor again', async () => {
    installServe();
    chooses = [
      refusal('IDENTITY_OWNER_REAUTH_REQUIRED', 'The session has no second factor of the last 300 seconds.'),
      standIn('owner-approvers-choose', ownerApproversChoose()),
    ];
    await render(<OwnerApproversScreen />);
    await screen.findByText(servedGet()['question'] as string);
    await fireEvent.press(screen.getByText('Accept'));
    await act(async () => {
      await jest.advanceTimersByTimeAsync(0);
    });
    // The second factor was asked for twice; the answer went with the same
    // digest — the list on the screen did not change.
    const reauths = invokeMock.mock.calls.filter(([op]) => op === 'approvals.reauth');
    expect(reauths).toHaveLength(2);
    expect(invokeMock).toHaveBeenLastCalledWith('identity.owner_approvers.choose', {
      choice: 'accept',
      list_digest: servedGet()['list_digest'],
    });
    expect(replaceMock).toHaveBeenCalledWith('/runs');
  });

  // spec: UNDERSTORY-SURFACES-R041
  test('the two end codes end the question with the served message', async () => {
    for (const code of ['IDENTITY_OWNER_CHOICE_ANSWERED', 'IDENTITY_OWNER_NOT_SOLE'] as const) {
      installServe();
      const message = `The producer's message for ${code}.`;
      chooses = [refusal(code, message)];
      const view = await render(<OwnerApproversScreen />);
      await screen.findByText(servedGet()['question'] as string);
      await fireEvent.press(screen.getByText('Accept'));
      await act(async () => {
        await jest.advanceTimersByTimeAsync(0);
      });
      // The question ends with the served message; no answer is offered.
      expect(screen.getByText(message)).toBeOnTheScreen();
      expect(screen.queryByText('Accept')).toBeNull();
      expect(screen.queryByText('Decline')).toBeNull();
      await view.unmount();
    }
  });

  // spec: UNDERSTORY-SURFACES-R041
  test('closing the question sends nothing', async () => {
    installServe();
    await render(<OwnerApproversScreen />);
    await screen.findByText(servedGet()['question'] as string);
    await fireEvent.press(screen.getByLabelText('Close'));
    await act(async () => {
      await jest.advanceTimersByTimeAsync(0);
    });
    const ops = invokeMock.mock.calls.map(([op]) => op);
    expect(ops).toEqual(['identity.owner_approvers.get']);
    expect(replaceMock).toHaveBeenCalledWith('/runs');
  });
});
