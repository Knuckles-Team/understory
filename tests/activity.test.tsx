import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, render, screen } from '@testing-library/react-native';
import ActivityScreen from '@/src/app/(tabs)/activity';
import { ArboraError } from '@/src/lib/arbora/client';
import { listElevations, listTasks } from '@/src/lib/arbora/ops';
import { notify } from '@/src/lib/notify';

jest.mock('expo-router', () => ({ router: { push: jest.fn(), back: jest.fn() } }));
jest.mock('@/src/lib/notify', () => ({
  notify: jest.fn(async () => undefined),
  ensureNotificationPermissions: jest.fn(async () => true),
}));
jest.mock('@/src/lib/arbora/ops', () => ({
  ...jest.requireActual('@/src/lib/arbora/ops'),
  listTasks: jest.fn(),
  listElevations: jest.fn(),
}));

const tasksMock = listTasks as jest.MockedFunction<typeof listTasks>;
const elevationsMock = listElevations as jest.MockedFunction<typeof listElevations>;
const notifyMock = notify as jest.MockedFunction<typeof notify>;

async function tick(ms: number): Promise<void> {
  await act(async () => {
    await jest.advanceTimersByTimeAsync(ms);
  });
}

beforeEach(async () => {
  jest.useFakeTimers();
  tasksMock.mockReset();
  elevationsMock.mockReset();
  notifyMock.mockClear();
  await AsyncStorage.clear();
});

afterEach(() => {
  jest.useRealTimers();
});

describe('activity', () => {
  // spec: UNDERSTORY-SURFACES-R007
  test('records a baseline, then reports a finished task and notifies', async () => {
    tasksMock.mockResolvedValue([{ id: 'task-1', status: 'running', raw: { agent_id: 'plan-helper' } }]);
    elevationsMock.mockResolvedValue([]);
    await render(<ActivityScreen />);
    await tick(0);
    expect(await screen.findByText('All quiet')).toBeOnTheScreen();
    expect(notifyMock).not.toHaveBeenCalled();
    tasksMock.mockResolvedValue([{ id: 'task-1', status: 'completed', raw: { agent_id: 'plan-helper' } }]);
    await tick(30_000);
    expect(await screen.findByText('Plan helper')).toBeOnTheScreen();
    expect(screen.getByText('Done')).toBeOnTheScreen();
    expect(notifyMock).toHaveBeenCalledWith('An agent is done', 'Plan helper: done', { task_id: 'task-1' });
  });

  // spec: UNDERSTORY-SURFACES-R007
  test('shows a refused read instead of reporting no change', async () => {
    tasksMock.mockRejectedValue(new ArboraError('INTERNAL', 500, true, {}, 'Request refused', 'r-9'));
    elevationsMock.mockResolvedValue([]);
    await render(<ActivityScreen />);
    expect(await screen.findByText('INTERNAL')).toBeOnTheScreen();
    expect(screen.getByText(/request_id: r-9/)).toBeOnTheScreen();
    expect(await AsyncStorage.getItem('understory.activity.seen.v1')).toBeNull();
  });
});
