import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { router } from 'expo-router';
import ChatScreen from '@/src/app/(tabs)/chat';
import ChatsScreen from '@/src/app/chats';
import { ArboraError, invoke } from '@/src/lib/arbora/client';
import { blocksOf } from '@/src/lib/chat/rich';
import { OPEN_CHAT_KEY } from '@/src/lib/chat/open';
import { captureAlerts } from './helpers/alert';
import { chatHistory, chatRow, chatTurn, standIn } from './helpers/stand-ins';

jest.mock('expo-router', () => ({ router: { push: jest.fn(), back: jest.fn(), navigate: jest.fn() } }));
jest.mock('@/src/lib/arbora/client', () => ({
  ...jest.requireActual('@/src/lib/arbora/client'),
  invoke: jest.fn(),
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

const invokeMock = invoke as jest.MockedFunction<typeof invoke>;
const CHAT = 'a2a-context-1';

/** Answers of arbora by operation; an operation without one is refused. */
let served: Record<string, unknown> = {};
const callsOf = (op: string) => invokeMock.mock.calls.filter(([called]) => called === op).map(([, params]) => params);

async function tick(ms = 0): Promise<void> {
  await act(async () => {
    await jest.advanceTimersByTimeAsync(ms);
  });
}

beforeEach(async () => {
  jest.useFakeTimers();
  served = {};
  invokeMock.mockReset();
  invokeMock.mockImplementation(async (op: string) => {
    const answer = served[op];
    if (answer instanceof Error) throw answer;
    if (answer === undefined) throw new ArboraError('NOT_SERVED', 404, false, {}, op);
    return answer;
  });
  await AsyncStorage.clear();
});

afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

const gives = (...turns: Record<string, unknown>[]) => {
  served['chats.get'] = standIn('chats-get', chatHistory(turns, { open: turns.some((turn) => turn.state === 'active') }));
};

describe('chat', () => {
  // spec: UNDERSTORY-SURFACES-R006
  test('begins a conversation, shows its answer and goes on in the same one', async () => {
    served['agents.run'] = standIn('agent-result', { value: { id: 'work-item:1', contextId: CHAT } });
    gives(chatTurn({ state: 'active', answer: '' }));
    await render(<ChatScreen />);
    await tick();
    await fireEvent.changeText(screen.getByLabelText('Message'), 'Which orders are late?');
    await fireEvent.press(screen.getByLabelText('Send'));
    await tick();
    const [first] = callsOf('agents.run');
    expect(first).toMatchObject({ blocking: false, message: { parts: [{ text: 'Which orders are late?' }] } });
    expect(first?.message).not.toHaveProperty('contextId');
    expect(screen.getByText('Works on it…')).toBeOnTheScreen();

    gives(chatTurn());
    await tick(4_000);
    expect(screen.getByText('Two orders are late.')).toBeOnTheScreen();
    const settled = callsOf('chats.get').length;
    await tick(12_000);
    expect(callsOf('chats.get')).toHaveLength(settled);

    await fireEvent.changeText(screen.getByLabelText('Message'), 'Write to them');
    await fireEvent.press(screen.getByLabelText('Send'));
    await tick();
    expect(callsOf('agents.run')[1]).toMatchObject({ message: { contextId: CHAT } });
  });

  // spec: UNDERSTORY-SURFACES-R006
  test('refused words come back to the person', async () => {
    served['agents.run'] = new ArboraError('RATE_LIMITED', 429, true, {}, 'Too many requests.');
    await render(<ChatScreen />);
    await tick();
    await fireEvent.changeText(screen.getByLabelText('Message'), 'keep me');
    await fireEvent.press(screen.getByLabelText('Send'));
    await tick();
    expect(screen.getByText('Too many requests.')).toBeOnTheScreen();
    expect(screen.getByLabelText('Message').props.value).toBe('keep me');
  });

  // spec: UNDERSTORY-SURFACES-R006
  test('a run that waits for a yes leads to the approvals, and a failed one says why', async () => {
    await AsyncStorage.setItem(OPEN_CHAT_KEY, CHAT);
    gives(
      chatTurn({ state: 'failed', answer: '', message: 'The shop did not answer.' }),
      chatTurn({ task_id: 'work-item:2', state: 'pending_approval', answer: '' }),
    );
    await render(<ChatScreen />);
    await tick();
    expect(screen.getByText('The shop did not answer.')).toBeOnTheScreen();
    await fireEvent.press(screen.getByText('Look at it'));
    expect(router.navigate).toHaveBeenCalledWith('/approvals');
  });

  // spec: UNDERSTORY-SURFACES-R006.1
  test('lists the conversations of every door, opens one and removes one after a yes', async () => {
    const alerts = captureAlerts();
    served['chats.list'] = standIn('chats-list', {
      value: { chats: [chatRow(), chatRow({ id: 'a2a-context-2', title: 'Plan', doors: ['agent-webui', 'arbora-desktop'] })], next_cursor: null },
    });
    served['chats.delete'] = {};
    await render(<ChatsScreen />);
    await tick();
    expect(screen.getByText(/terminal/)).toBeOnTheScreen();
    expect(screen.getByText(/browser, desktop/)).toBeOnTheScreen();
    await fireEvent.press(screen.getByText('Plan'));
    await tick();
    expect(await AsyncStorage.getItem(OPEN_CHAT_KEY)).toBe('a2a-context-2');

    await fireEvent.press(screen.getByLabelText('Change Plan'));
    await fireEvent.press(screen.getByText('Remove'));
    expect(callsOf('chats.delete')).toEqual([]);
    alerts.press('Remove');
    await tick();
    expect(callsOf('chats.delete')).toEqual([{ chat_id: 'a2a-context-2' }]);
    expect(await AsyncStorage.getItem(OPEN_CHAT_KEY)).toBeNull();
  });

  // spec: UNDERSTORY-SURFACES-R006.1
  test('a conversation that another door removed is closed here', async () => {
    await AsyncStorage.setItem(OPEN_CHAT_KEY, CHAT);
    served['chats.get'] = new ArboraError('NOT_FOUND', 404, false, {}, 'Not found.');
    await render(<ChatScreen />);
    await tick();
    expect(screen.getByText('What can I do for you?')).toBeOnTheScreen();
    expect(await AsyncStorage.getItem(OPEN_CHAT_KEY)).toBeNull();
  });

  // spec: UNDERSTORY-SURFACES-R006
  test('reads the marks of an answer and keeps markup as text', () => {
    const blocks = blocksOf('# Late\n- **Two** orders\n<b>x</b> [shop](https://shop.example)\n```\na = 1\n```');
    expect(blocks.map((block) => block.kind)).toEqual(['heading', 'item', 'text', 'code']);
    expect(blocks[1]).toMatchObject({ spans: [{ text: 'Two', mark: 'strong' }, { text: ' orders', mark: 'plain' }] });
    expect(JSON.stringify(blocks[2])).toContain('<b>x</b> ');
    expect(JSON.stringify(blocks[2])).toContain('shop (https://shop.example)');
  });
});
