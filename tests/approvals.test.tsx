import { act, fireEvent, render, screen } from '@testing-library/react-native';
import ApprovalsScreen from '@/src/app/(tabs)/approvals';
import { invoke } from '@/src/lib/arbora/client';
import {
  approveElevation,
  listApprovals,
  listElevations,
  revokeElevation,
  type ApprovalItem,
  type ElevationView,
} from '@/src/lib/arbora/ops';
import { captureAlerts } from './helpers/alert';

jest.mock('expo-router', () => ({ router: { push: jest.fn(), back: jest.fn() } }));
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

const DIGEST = '3f5a9c7e2b8d1406a7c4e9f0b2d8135c6a4e7f90b2c5d8e1f3a6b9c2d5e8f1a4';

function approval(overrides: Partial<ApprovalItem>): ApprovalItem {
  return {
    approval_id: 'action_approval:a1b2c3d4',
    state: 'pending',
    op: 'orders.write',
    plan_digest: DIGEST,
    proposer: 'agent-b',
    gate_class: 'high',
    approver_roles: ['approver'],
    expires_at_ms: 0,
    ...overrides,
  };
}

function elevation(overrides: Partial<ElevationView>): ElevationView {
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
    own: false,
    ...overrides,
  };
}

beforeEach(() => {
  jest.useFakeTimers();
  listMock.mockReset();
  approveMock.mockReset();
  revokeMock.mockReset();
  listApprovalsMock.mockReset();
  invokeMock.mockReset();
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
    invokeMock.mockResolvedValue({ item: approval({ state: 'approved' }), changed: true });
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
});
