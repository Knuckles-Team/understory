import { act, fireEvent, render, screen } from '@testing-library/react-native';
import * as Clipboard from 'expo-clipboard';
import { Alert, type AlertButton } from 'react-native';
import MemoriesScreen from '@/src/app/memories';
import ModelsScreen from '@/src/app/models';
import SchedulesScreen from '@/src/app/schedules';
import StopAgentsScreen from '@/src/app/stop-agents';
import TelegramScreen from '@/src/app/telegram';
import UsageScreen from '@/src/app/usage';
import { RunDetails } from '@/src/components/run-details';
import { attachmentPart } from '@/src/lib/arbora/attach';
import { invoke } from '@/src/lib/arbora/client';

jest.mock('expo-clipboard', () => ({ setStringAsync: jest.fn(async () => true) }));
jest.mock('expo-router', () => ({ router: { push: jest.fn(), back: jest.fn() } }));
jest.mock('@/src/lib/arbora/client', () => ({ ...jest.requireActual('@/src/lib/arbora/client'), invoke: jest.fn() }));
const invokeMock = invoke as jest.MockedFunction<typeof invoke>;

const serve = (answers: Record<string, unknown>) =>
  invokeMock.mockImplementation(async (op: string) => (answers[op] ?? {}) as never);
const sent = (op: string) => invokeMock.mock.calls.filter(([one]) => one === op).map(([, params]) => params);

/** Press the button of the last question that carries these words. */
async function answer(words: string) {
  const buttons = (jest.mocked(Alert.alert).mock.calls.at(-1)?.[2] ?? []) as AlertButton[];
  await act(async () => buttons.find((b) => b.text === words)?.onPress?.());
}

beforeEach(() => {
  invokeMock.mockReset();
  jest.spyOn(Alert, 'alert').mockImplementation(() => {});
});

describe('handmade pages', () => {
  // spec: UNDERSTORY-SURFACES-R046
  test('a code for Telegram is shown and copied', async () => {
    serve({ 'messaging.links.list': { links: [] }, 'messaging.links.code': { code: 'ABC123', ends_at_ms: Date.now() + 60_000, write: '/link ABC123' } });
    await render(<TelegramScreen />);
    await fireEvent.press(await screen.findByText('Get a code'));
    await fireEvent.press(await screen.findByText('Copy'));
    expect(Clipboard.setStringAsync).toHaveBeenCalledWith('/link ABC123');
    expect(await screen.findByText('Copied')).toBeOnTheScreen();
  });

  // spec: UNDERSTORY-SURFACES-R047
  test('all agents stop only after the yes', async () => {
    serve({ 'agents.autonomy.state': { value: { own: { stopped: false }, all: { stopped: false } } } });
    await render(<StopAgentsScreen />);
    await fireEvent.press(await screen.findByText('Stop all my agents'));
    expect(sent('agents.autonomy.stop')).toEqual([]);
    await answer('Stop all');
    expect(sent('agents.autonomy.stop')).toEqual([{ scope: 'own' }]);
  });

  // spec: UNDERSTORY-SURFACES-R048
  test('a memory is shown and deleted after the yes', async () => {
    serve({ 'memories.list': { value: { memories: [{ memory_id: 'm-1', text: 'Likes tea.' }], next_cursor: null, enabled: true } } });
    await render(<MemoriesScreen />);
    expect(await screen.findByText('Likes tea.')).toBeOnTheScreen();
    await fireEvent.press(screen.getByText('Delete'));
    await answer('Delete');
    expect(sent('memories.delete')).toEqual([{ memory_id: 'm-1' }]);
  });

  // spec: UNDERSTORY-SURFACES-R049
  test('each schedule is a card with its timing in words and its own buttons', async () => {
    const item = (name: string, state: string, expression: string) => ({
      id: name, name, agent_id: 'a-1', state, expression, next_run_ms: null, budget_seconds: null, budget_tokens: null,
    });
    serve({
      'evolution.schedules.list': {
        value: { items: [item('morning-mail', 'active', '{"cron":{"hour":"7","minute":"30"}}'), item('tidy', 'paused', '{"interval":{"every_ms":7200000,"start_ms":0}}')], next_cursor: null },
      },
    });
    await render(<SchedulesScreen />);
    expect(await screen.findByText('At 07:30 UTC')).toBeOnTheScreen();
    expect(screen.getByText('Every 2 hours')).toBeOnTheScreen();
    await fireEvent.press(screen.getByText('Pause'));
    await fireEvent.press(await screen.findByText('Resume'));
    expect(sent('schedules.pause')).toEqual([{ name: 'morning-mail' }]);
    expect(sent('schedules.resume')).toEqual([{ name: 'tidy' }]);
    await fireEvent.press(screen.getAllByText('Delete')[0]!);
    expect(sent('schedules.delete')).toEqual([]);
    await answer('Delete it');
    expect(sent('schedules.delete')).toEqual([{ name: 'morning-mail' }]);
  });

  // spec: UNDERSTORY-SURFACES-R050
  test('usage is read for the chosen span', async () => {
    serve({ 'usage.read': { value: { groups: [{ model: 'm-a', tokens: 182400, runs: 1 }] } } });
    await render(<UsageScreen />);
    expect(await screen.findByText('182,400 tokens')).toBeOnTheScreen();
    expect(screen.getByText('1 run')).toBeOnTheScreen();
    await fireEvent.press(screen.getByText('30 days'));
    expect(sent('usage.read')).toHaveLength(2);
  });

  // spec: UNDERSTORY-SURFACES-R051
  test('the models are shown with the default', async () => {
    serve({ 'models.list': { value: { models: [{ id: 'm-a', display_name: 'Model A', default: true }], next_cursor: null } } });
    await render(<ModelsScreen />);
    expect(await screen.findByText('Model A')).toBeOnTheScreen();
    expect(screen.getByText(/used by default/)).toBeOnTheScreen();
  });

  // spec: UNDERSTORY-SURFACES-R052
  test('a run shows its tool calls and how they ended', async () => {
    serve({
      'runs.calls': { run_id: 'r-1', calls: [{ server: 'mail-connector', tool: 'send', outcome: 'failed' }], has_more: false },
      'runs.current_plan': { value: { availability: 'available', snapshot: { items: [{ text: 'Write the mail', status: 'in_progress' }] } } },
    });
    await render(<RunDetails runId="r-1" />);
    expect(await screen.findByText('mail-connector: send')).toBeOnTheScreen();
    expect(screen.getByText('failed')).toBeOnTheScreen();
    expect(await screen.findByText('1. Write the mail (at work)')).toBeOnTheScreen();
  });

  // spec: UNDERSTORY-SURFACES-R053
  test('a picture is uploaded and named, another kind is refused', async () => {
    serve({ 'a2a.media.upload': { value: { digest: 'sha256:ab' } } });
    await expect(attachmentPart({ name: 'a.png', mimeType: 'image/png', base64: 'AAAA' })).resolves.toEqual({
      kind: 'file',
      file: { mimeType: 'image/png', uri: 'media:sha256:ab' },
    });
    await expect(attachmentPart({ name: 'a.zip', mimeType: 'application/zip', base64: 'AAAA' })).rejects.toMatchObject({ code: 'FILE_TYPE' });
  });
});
