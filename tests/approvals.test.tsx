import { act, fireEvent, render, screen } from '@testing-library/react-native';
import ApprovalsScreen from '@/src/app/(tabs)/approvals';
import { approveElevation, listElevations, revokeElevation, type ElevationView } from '@/src/lib/arbora/ops';
import { captureAlerts } from './helpers/alert';

jest.mock('expo-router', () => ({ router: { push: jest.fn(), back: jest.fn() } }));
jest.mock('@/src/lib/notify', () => ({ notify: jest.fn(async () => undefined) }));
jest.mock('@/src/lib/arbora/ops', () => ({
  ...jest.requireActual('@/src/lib/arbora/ops'),
  listElevations: jest.fn(),
  approveElevation: jest.fn(),
  revokeElevation: jest.fn(),
}));

const listMock = listElevations as jest.MockedFunction<typeof listElevations>;
const approveMock = approveElevation as jest.MockedFunction<typeof approveElevation>;
const revokeMock = revokeElevation as jest.MockedFunction<typeof revokeElevation>;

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
});
