import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import ChatScreen from '@/src/app/(tabs)/chat';
import { getTask, runAgent } from '@/src/lib/arbora/ops';
import { captureAlerts } from './helpers/alert';
import { standIn } from './helpers/stand-ins';

jest.mock('@/src/lib/arbora/ops', () => ({
  ...jest.requireActual('@/src/lib/arbora/ops'),
  getTask: jest.fn(),
  runAgent: jest.fn(),
}));

// The speech control is native and the Chat tests never hold it; a quiet
// stand-in keeps the module graph whole (UNDERSTORY-SURFACES-R024).
jest.mock('expo-speech-recognition', () => ({
  ExpoSpeechRecognitionModule: {
    requestMicrophonePermissionsAsync: jest.fn(),
    isRecognitionAvailable: jest.fn(),
    supportsRecording: jest.fn(),
    start: jest.fn(),
    stop: jest.fn(),
    abort: jest.fn(),
    addListener: jest.fn(() => ({ remove: jest.fn() })),
  },
}));
jest.mock('expo-file-system', () => ({
  File: jest.fn(() => ({ delete: jest.fn() })),
}));

const getMock = getTask as jest.MockedFunction<typeof getTask>;
const runMock = runAgent as jest.MockedFunction<typeof runAgent>;

async function tick(ms: number): Promise<void> {
  await act(async () => {
    await jest.advanceTimersByTimeAsync(ms);
  });
}

beforeEach(async () => {
  jest.useFakeTimers();
  getMock.mockReset();
  runMock.mockReset();
  await AsyncStorage.clear();
});

afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

describe('chat', () => {
  // spec: UNDERSTORY-SURFACES-R006
  test('sends the prompt through agents.run and polls the task every 4 seconds until it settles', async () => {
    // The run answer is the served AgentResult; the screen reads the task id
    // out of its value (UNDERSTORY-SURFACES-R021 stand-in).
    runMock.mockResolvedValue(standIn('agent-result', { value: { task_id: 't-5' } }));
    getMock.mockResolvedValue(standIn('agent-result', { value: { status: 'completed', output: 'the answer' } }));
    await render(<ChatScreen />);
    await fireEvent.changeText(screen.getByPlaceholderText('Message the ecosystem…'), 'what changed?');
    await fireEvent.press(screen.getByText('Send'));
    await tick(0);
    expect(runMock.mock.calls[0]?.[0]).toMatchObject({ parts: [{ text: 'what changed?' }] });
    expect(getMock).not.toHaveBeenCalled();
    await tick(4_000);
    expect(getMock).toHaveBeenCalledWith('t-5');
    expect(await screen.findByText('the answer')).toBeOnTheScreen();
    const settled = getMock.mock.calls.length;
    await tick(12_000);
    expect(getMock.mock.calls.length).toBe(settled);
  });

  // spec: UNDERSTORY-SURFACES-R006
  test('keeps the thread on the device and clears it only after confirmation', async () => {
    const alerts = captureAlerts();
    await AsyncStorage.setItem('understory.chat.v1', JSON.stringify([{ id: 'm-1', role: 'user', text: 'kept message', ts: 0 }]));
    await render(<ChatScreen />);
    expect(await screen.findByText('kept message')).toBeOnTheScreen();
    await fireEvent.press(screen.getByText('New'));
    expect(screen.getByText('kept message')).toBeOnTheScreen();
    await act(async () => {
      alerts.press('New chat');
      await jest.advanceTimersByTimeAsync(0);
    });
    expect(screen.queryByText('kept message')).toBeNull();
    expect(JSON.parse((await AsyncStorage.getItem('understory.chat.v1')) ?? '[]')).toEqual([]);
  });
});
