import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { router } from 'expo-router';
import RunsScreen from '@/src/app/(tabs)/runs';
import { ArboraError } from '@/src/lib/arbora/client';
import { listTasks, runAgent } from '@/src/lib/arbora/ops';

jest.mock('expo-router', () => ({ router: { push: jest.fn(), back: jest.fn() } }));
jest.mock('@/src/lib/arbora/ops', () => ({
  ...jest.requireActual('@/src/lib/arbora/ops'),
  listTasks: jest.fn(),
  runAgent: jest.fn(),
}));

const listMock = listTasks as jest.MockedFunction<typeof listTasks>;
const runMock = runAgent as jest.MockedFunction<typeof runAgent>;

beforeEach(() => {
  jest.useFakeTimers();
  listMock.mockReset();
  runMock.mockReset();
  (router.push as jest.Mock).mockReset();
});

afterEach(() => {
  jest.useRealTimers();
});

describe('runs', () => {
  // spec: UNDERSTORY-SURFACES-R002
  test('lists the owned tasks and polls every 15 seconds', async () => {
    listMock.mockResolvedValue([{ id: 'task-alpha', status: 'running', raw: {} }]);
    await render(<RunsScreen />);
    expect(await screen.findByText(/task-alpha/)).toBeOnTheScreen();
    expect(listMock).toHaveBeenCalledWith(30);
    await act(async () => {
      await jest.advanceTimersByTimeAsync(15_000);
    });
    expect(listMock).toHaveBeenCalledTimes(2);
  });

  // spec: UNDERSTORY-SURFACES-R002
  test('starts a run from the prompt and opens its task', async () => {
    listMock.mockResolvedValue([]);
    runMock.mockResolvedValue({ value: { task_id: 't-7' } });
    await render(<RunsScreen />);
    await fireEvent.changeText(screen.getByPlaceholderText('Run an agent task…'), 'summarize the day');
    await fireEvent.press(screen.getByText('Send'));
    await act(async () => {
      await jest.advanceTimersByTimeAsync(0);
    });
    expect(runMock.mock.calls[0]?.[0]).toMatchObject({ parts: [{ kind: 'text', text: 'summarize the day' }] });
    expect(router.push).toHaveBeenCalledWith('/task/t-7');
  });

  // spec: UNDERSTORY-SURFACES-R002
  test('shows a refused list as the error banner with its request id', async () => {
    listMock.mockRejectedValue(new ArboraError('INTERNAL', 500, true, {}, 'Request refused', 'r-1'));
    await render(<RunsScreen />);
    expect(await screen.findByText('INTERNAL')).toBeOnTheScreen();
    expect(screen.getByText(/request_id: r-1/)).toBeOnTheScreen();
  });
});
