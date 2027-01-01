import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { router } from 'expo-router';
import RunsScreen from '@/src/app/(tabs)/runs';
import { OPEN_CHAT_KEY, readOpenChat } from '@/src/lib/chat/open';
import { ArboraError } from '@/src/lib/arbora/client';
import { listTasks, readRunningAgents, type RunningAgents } from '@/src/lib/arbora/ops';

jest.mock('expo-router', () => ({ router: { push: jest.fn(), back: jest.fn(), navigate: jest.fn() } }));
jest.mock('@/src/lib/arbora/ops', () => ({
  ...jest.requireActual('@/src/lib/arbora/ops'),
  listTasks: jest.fn(),
  readRunningAgents: jest.fn(),
}));

const listMock = listTasks as jest.MockedFunction<typeof listTasks>;
const fleetMock = readRunningAgents as jest.MockedFunction<typeof readRunningAgents>;

/** The empty fleet: the R002 tests own the task list, not the fleet. */
const emptyFleet: RunningAgents = { schema_version: '1', count: 0, agents: [], model_limits: [] };

beforeEach(() => {
  jest.useFakeTimers();
  listMock.mockReset();
  fleetMock.mockReset();
  fleetMock.mockResolvedValue(emptyFleet);
  (router.push as jest.Mock).mockReset();
});

afterEach(() => {
  jest.useRealTimers();
});

describe('runs', () => {
  // spec: UNDERSTORY-SURFACES-R002
  test('lists the owned tasks and polls every 15 seconds', async () => {
    listMock.mockResolvedValue([{ id: 'task-alpha', status: 'active', raw: { agent_id: 'garden-planner' } }]);
    await render(<RunsScreen />);
    expect(await screen.findByText('Garden planner')).toBeOnTheScreen();
    expect(screen.getByText('works')).toBeOnTheScreen();
    expect(screen.queryByText(/task-alpha/)).toBeNull();
    expect(listMock).toHaveBeenCalledWith(30);
    await act(async () => {
      await jest.advanceTimersByTimeAsync(15_000);
    });
    expect(listMock).toHaveBeenCalledTimes(2);
  });

  // spec: UNDERSTORY-SURFACES-R002
  test('a new task begins a new conversation', async () => {
    listMock.mockResolvedValue([]);
    await AsyncStorage.setItem(OPEN_CHAT_KEY, 'an-old-one');
    await render(<RunsScreen />);
    await fireEvent.press(screen.getByLabelText('Give an agent a task'));
    await act(async () => {
      await jest.advanceTimersByTimeAsync(0);
    });
    expect(await readOpenChat()).toBeNull();
    expect(router.navigate).toHaveBeenCalledWith('/chat');
  });

  // spec: UNDERSTORY-SURFACES-R002
  test('shows a refused list as the error banner with its request id', async () => {
    listMock.mockRejectedValue(new ArboraError('INTERNAL', 500, true, {}, 'Request refused', 'r-1'));
    await render(<RunsScreen />);
    expect(await screen.findByText('INTERNAL')).toBeOnTheScreen();
    expect(screen.getByText(/request_id: r-1/)).toBeOnTheScreen();
  });

  // spec: UNDERSTORY-DESIGN-R005
  test('shows the refusal in place of the empty state', async () => {
    listMock.mockRejectedValue(new ArboraError('INTERNAL', 500, true, {}, 'Request refused', 'r-2'));
    await render(<RunsScreen />);
    expect(await screen.findByText('Error.')).toBeOnTheScreen();
    expect(screen.getByText(/request_id: r-2 · HTTP 500/)).toBeOnTheScreen();
    expect(screen.queryByText('No runs yet.')).toBeNull();
    expect(screen.queryByText('Nothing here yet.')).toBeNull();
  });

  // spec: UNDERSTORY-DESIGN-R005
  test('keeps the last list under a later refusal and marks it stale', async () => {
    listMock.mockResolvedValueOnce([{ id: 'task-beta', status: 'completed', raw: { title: 'Water the beds' } }]);
    listMock.mockRejectedValue(new ArboraError('INTERNAL', 500, true, {}, 'Request refused', 'r-3'));
    await render(<RunsScreen />);
    expect(await screen.findByText('Water the beds')).toBeOnTheScreen();
    await act(async () => {
      await jest.advanceTimersByTimeAsync(15_000);
    });
    expect(screen.getByText('Stale.')).toBeOnTheScreen();
    expect(screen.getByText(/request_id: r-3/)).toBeOnTheScreen();
    expect(screen.getByText('Water the beds')).toBeOnTheScreen();
  });

  // spec: UNDERSTORY-SURFACES-R001
  test('opens Settings from the header', async () => {
    listMock.mockResolvedValue([]);
    await render(<RunsScreen />);
    await fireEvent.press(await screen.findByLabelText('Settings'));
    expect(router.push).toHaveBeenCalledWith('/settings');
  });

  // spec: UNDERSTORY-SURFACES-R002
  test('a run that waits for the person stands first', async () => {
    listMock.mockResolvedValue([
      { id: 't-1', status: 'done', raw: { title: 'Sort the photos' } },
      { id: 't-2', status: 'pending_approval', raw: { title: 'Write to Kim' } },
    ]);
    await render(<RunsScreen />);
    expect(await screen.findByText('Needs you')).toBeOnTheScreen();
    const shown = screen.getAllByText(/^(Needs you|Write to Kim|Before|Sort the photos)$/).map((part) => part.props.children);
    expect(shown).toEqual(['Needs you', 'Write to Kim', 'Before', 'Sort the photos']);
  });
});
