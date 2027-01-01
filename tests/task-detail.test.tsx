import { act, fireEvent, render, screen } from '@testing-library/react-native';
import TaskScreen from '@/src/app/task/[id]';
import { cancelTask, getTask } from '@/src/lib/arbora/ops';
import { captureAlerts } from './helpers/alert';
import { standIn } from './helpers/stand-ins';

jest.mock('expo-router', () => ({
  router: { push: jest.fn(), back: jest.fn() },
  useLocalSearchParams: () => ({ id: 't-1' }),
}));
jest.mock('@/src/lib/arbora/ops', () => ({
  ...jest.requireActual('@/src/lib/arbora/ops'),
  getTask: jest.fn(),
  cancelTask: jest.fn(),
}));

const getMock = getTask as jest.MockedFunction<typeof getTask>;
const cancelMock = cancelTask as jest.MockedFunction<typeof cancelTask>;

beforeEach(() => {
  jest.useFakeTimers();
  getMock.mockReset();
  cancelMock.mockReset();
});

afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

async function tick(ms: number): Promise<void> {
  await act(async () => {
    await jest.advanceTimersByTimeAsync(ms);
  });
}

describe('task detail', () => {
  // spec: UNDERSTORY-SURFACES-R003
  test('polls every 5 seconds until the task is terminal', async () => {
    getMock.mockResolvedValue(standIn('agent-result', { value: { status: 'running' } }));
    await render(<TaskScreen />);
    expect(await screen.findAllByText('works')).not.toHaveLength(0);
    getMock.mockResolvedValue(
      standIn('agent-result', { value: { status: 'completed', output: 'all done' } }),
    );
    await tick(5_000);
    expect(await screen.findByText('all done')).toBeOnTheScreen();
    const settled = getMock.mock.calls.length;
    await tick(15_000);
    expect(getMock.mock.calls.length).toBe(settled);
    expect(screen.queryByText('Stop the run')).toBeNull();
  });

  // spec: UNDERSTORY-SURFACES-R003
  test('cancels only after the person confirms', async () => {
    const alerts = captureAlerts();
    getMock.mockResolvedValue(standIn('agent-result', { value: { status: 'running' } }));
    cancelMock.mockResolvedValue({});
    await render(<TaskScreen />);
    await fireEvent.press(await screen.findByText('Stop the run'));
    expect(cancelMock).not.toHaveBeenCalled();
    await act(async () => {
      alerts.press('Stop it');
      await jest.advanceTimersByTimeAsync(0);
    });
    expect(cancelMock).toHaveBeenCalledWith('t-1');
  });
});
