import { act, fireEvent, render, screen } from '@testing-library/react-native';
import * as WebBrowser from 'expo-web-browser';
import ApprovalsScreen from '@/src/app/(tabs)/approvals';
import { ArboraError, invoke } from '@/src/lib/arbora/client';
import {
  approveElevation,
  listApprovals,
  listElevations,
  revokeElevation,
  type ApprovalItem,
  type ElevationView,
} from '@/src/lib/arbora/ops';
import { captureAlerts } from './helpers/alert';
import { approvalItem, elevationView, standIn } from './helpers/stand-ins';

jest.mock('expo-router', () => ({ router: { push: jest.fn(), back: jest.fn() } }));
jest.mock('expo-web-browser', () => ({ openBrowserAsync: jest.fn() }));
jest.mock('@/src/lib/notify', () => ({ notify: jest.fn(async () => undefined) }));
// The decide call is observed at the transport: the real decideApproval
// validates the reason and carries the idempotency key to invoke.
jest.mock('@/src/lib/arbora/client', () => ({
  ...jest.requireActual('@/src/lib/arbora/client'),
  invoke: jest.fn(),
}));
jest.mock('@/src/lib/arbora/ops', () => ({
  ...jest.requireActual('@/src/lib/arbora/ops'),
  listElevations: jest.fn(),
  approveElevation: jest.fn(),
  revokeElevation: jest.fn(),
  listApprovals: jest.fn(),
}));

const listMock = listElevations as jest.MockedFunction<typeof listElevations>;
const approveMock = approveElevation as jest.MockedFunction<typeof approveElevation>;
const revokeMock = revokeElevation as jest.MockedFunction<typeof revokeElevation>;
const listApprovalsMock = listApprovals as jest.MockedFunction<typeof listApprovals>;
const invokeMock = invoke as jest.MockedFunction<typeof invoke>;
const openBrowserMock = WebBrowser.openBrowserAsync as jest.MockedFunction<
  typeof WebBrowser.openBrowserAsync
>;

const DIGEST = '3f5a9c7e2b8d1406a7c4e9f0b2d8135c6a4e7f90b2c5d8e1f3a6b9c2d5e8f1a4';

// The stand-ins are the served answers, checked against the schemas arbora
// publishes (UNDERSTORY-SURFACES-R021); the screens read their own subset.
function approval(overrides: Partial<ApprovalItem> = {}): ApprovalItem {
  return standIn('approvals-item', { ...approvalItem(), ...overrides }) as ApprovalItem;
}

function elevation(overrides: Partial<ElevationView> = {}): ElevationView {
  return standIn('elevation-view', { ...elevationView(), ...overrides }) as ElevationView;
}

beforeEach(() => {
  jest.useFakeTimers();
  listMock.mockReset();
  approveMock.mockReset();
  revokeMock.mockReset();
  listApprovalsMock.mockReset();
  invokeMock.mockReset();
  openBrowserMock.mockReset();
  listMock.mockResolvedValue([]);
  listApprovalsMock.mockResolvedValue({ items: [], next_cursor: null });
});

afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

describe('approvals', () => {
  // spec: UNDERSTORY-SURFACES-R004
  test('approves with the digest shown in the confirmation', async () => {
    const alerts = captureAlerts();
    listMock.mockResolvedValue([elevation({})]);
    approveMock.mockResolvedValue({});
    await render(<ApprovalsScreen />);
    await fireEvent.press(await screen.findByText('Approve'));
    expect(alerts.lastMessage()).toContain('abcdef0123456789');
    expect(approveMock).not.toHaveBeenCalled();
    await act(async () => {
      alerts.press('Approve');
      await jest.advanceTimersByTimeAsync(0);
    });
    expect(approveMock).toHaveBeenCalledWith('e-1', 'abcdef0123456789ffff');
  });

  // spec: UNDERSTORY-SURFACES-R004
  test('revokes an own pending request after confirmation and polls every 20 seconds', async () => {
    const alerts = captureAlerts();
    listMock.mockResolvedValue([elevation({ own: true })]);
    revokeMock.mockResolvedValue({});
    await render(<ApprovalsScreen />);
    await fireEvent.press(await screen.findByText('Revoke'));
    await act(async () => {
      alerts.press('Revoke');
      await jest.advanceTimersByTimeAsync(0);
    });
    expect(revokeMock).toHaveBeenCalledWith('e-1');
    const before = listMock.mock.calls.length;
    await act(async () => {
      await jest.advanceTimersByTimeAsync(20_000);
    });
    expect(listMock.mock.calls.length).toBe(before + 1);
  });

  // spec: UNDERSTORY-SURFACES-R011
  test('decides a pending approval with the shown plan digest', async () => {
    listApprovalsMock.mockResolvedValue({ items: [approval({})], next_cursor: null });
    invokeMock.mockResolvedValue(
      standIn('approvals-decide', { item: approval({ state: 'approved' }), changed: true }),
    );
    await render(<ApprovalsScreen />);
    expect(await screen.findByText(DIGEST)).toBeOnTheScreen();
    await fireEvent.changeText(screen.getByLabelText('Reason for orders.write'), 'reviewed the plan');
    await fireEvent.press(screen.getByText('Approve'));
    await act(async () => {
      await jest.advanceTimersByTimeAsync(0);
    });
    expect(invokeMock).toHaveBeenCalledWith(
      'approvals.decide',
      {
        approval_id: 'action_approval:a1b2c3d4',
        decision: 'approved',
        plan_digest: DIGEST,
        reason: 'reviewed the plan',
      },
      { idempotencyKey: expect.any(String) },
    );
  });

  // spec: UNDERSTORY-SURFACES-R011
  test('refuses a decision without the person\'s reason', async () => {
    listApprovalsMock.mockResolvedValue({ items: [approval({})], next_cursor: null });
    await render(<ApprovalsScreen />);
    await fireEvent.press(await screen.findByText('Approve'));
    await act(async () => {
      await jest.advanceTimersByTimeAsync(0);
    });
    expect(await screen.findByText('REASON_MISSING')).toBeOnTheScreen();
    // The refusal happens before the door: nothing was sent.
    expect(invokeMock).not.toHaveBeenCalled();
  });

  // spec: UNDERSTORY-SURFACES-R040
  test('a request nobody can approve shows the served notice', async () => {
    const notice =
      'Nobody can approve this: the group release-approvers is empty. An administrator can add a person to it.';
    listApprovalsMock.mockResolvedValue({
      items: [
        approval({}),
        approval({
          approval_id: 'action_approval:gap00001',
          op: 'deploy.write',
          plan_digest: '0000000000000000000000000000000000000000000000000000000000000000',
          approver_gap: { needed: 1, possible: 0, groups: ['release-approvers'], notice },
        }),
      ],
      next_cursor: null,
    });
    await render(<ApprovalsScreen />);
    // The served sentence shows under the request, as served.
    expect(await screen.findByText(notice)).toBeOnTheScreen();
    // The request with the gap stands before the others.
    expect(
      screen
        .getAllByText(/^(Orders|Deploy): write$/)
        .map((element) => element.props.children),
    ).toEqual(['Deploy: write', 'Orders: write']);
    // It shows no params and offers no decision.
    expect(
      screen.queryByText('0000000000000000000000000000000000000000000000000000000000000000'),
    ).toBeNull();
    expect(screen.queryByLabelText('Reason for deploy.write')).toBeNull();
    expect(screen.getAllByText('Approve')).toHaveLength(1);
    expect(screen.getByLabelText('Reason for orders.write')).toBeOnTheScreen();
    // The way to fix it opens the user management page in the system browser.
    await fireEvent.press(screen.getByText('Open user management'));
    await act(async () => {
      await jest.advanceTimersByTimeAsync(0);
    });
    expect(openBrowserMock).toHaveBeenCalledWith('https://door.example.org/users');
  });

  // spec: UNDERSTORY-SURFACES-R040
  test('a notice longer than 500 characters is cut and marked as cut', async () => {
    const long = 'x'.repeat(520);
    listApprovalsMock.mockResolvedValue({
      items: [
        approval({
          approval_id: 'action_approval:gap00002',
          approver_gap: { needed: 1, possible: 0, groups: ['release-approvers'], notice: long },
        }),
      ],
      next_cursor: null,
    });
    await render(<ApprovalsScreen />);
    expect(await screen.findByText(`${long.slice(0, 500)}…`)).toBeOnTheScreen();
    expect(screen.queryByText(long)).toBeNull();
  });

  // spec: UNDERSTORY-SURFACES-R011.1
  test('shows what runs, who asks and every fact of a payment', async () => {
    const named = (argument: string, value: unknown) => [{ argument, value }];
    const call = {
      kind: 'connector_tool',
      target: 'bank-connector',
      name: 'send_money',
      arguments: { a: 1, b: 2, c: 3, d: 4, e: 5, iban: 'XX00 1234' },
      always_open: ['iban'],
      payment: {
        amount: [...named('amount', 40), ...named('total', 45)],
        currency: named('currency', 'EUR'),
        recipient: [],
        paid_from: [],
        no_number: [],
        not_read: [],
        not_assigned: ['memo_text'],
      },
      note: 'One value is masked.',
    };
    listApprovalsMock.mockResolvedValue({ items: [approval({ call })], next_cursor: null });
    await render(<ApprovalsScreen />);
    expect(await screen.findByText('Bank connector: send money')).toBeOnTheScreen();
    expect(screen.getByText('the rule covers the called tool')).toBeOnTheScreen();
    // Two amounts stand there as two; what is missing is said.
    expect(screen.getByLabelText('Amount: "40" and "45"')).toBeOnTheScreen();
    expect(screen.getByLabelText('To: not named')).toBeOnTheScreen();
    expect(screen.getByText('Look at these too: memo text.')).toBeOnTheScreen();
    expect(screen.getByText('One value is masked.')).toBeOnTheScreen();
    // Who gets what is never folded; the rest opens with one press.
    expect(screen.getByLabelText('iban: XX00 1234')).toBeOnTheScreen();
    expect(screen.queryByLabelText('e: 5')).toBeNull();
    await fireEvent.press(screen.getByText('Show 2 more values'));
    expect(screen.getByLabelText('e: 5')).toBeOnTheScreen();
  });

  // spec: UNDERSTORY-SURFACES-R011.1
  test.each([
    ['/console/approve/action_approval:a1b2c3d4', true],
    ['https://elsewhere.example.org/approve', false],
  ])('an own request is confirmed only on the page of arbora: %s', async (url, offered) => {
    listApprovalsMock.mockResolvedValue({ items: [approval({})], next_cursor: null });
    invokeMock.mockRejectedValue(new ArboraError('SELF_APPROVAL', 403, false, { console_url: url }, 'You asked for this yourself.'));
    await render(<ApprovalsScreen />);
    await fireEvent.changeText(await screen.findByLabelText('Reason for orders.write'), 'my own plan');
    await fireEvent.press(screen.getByText('Approve'));
    await act(async () => {
      await jest.advanceTimersByTimeAsync(0);
    });
    expect(screen.getByText('You asked for this yourself.')).toBeOnTheScreen();
    const button = screen.queryByText('Sign in again and approve');
    expect(button !== null).toBe(offered);
    if (!button) return;
    await fireEvent.press(button);
    await act(async () => {
      await jest.advanceTimersByTimeAsync(0);
    });
    expect(openBrowserMock).toHaveBeenCalledWith(`https://door.example.org${url}`);
  });
});
