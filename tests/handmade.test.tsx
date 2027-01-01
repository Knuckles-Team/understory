import { fireEvent, render, screen } from '@testing-library/react-native';
import { Alert, Clipboard } from 'react-native';
import TelegramScreen from '@/src/app/telegram';
import { invoke } from '@/src/lib/arbora/client';

jest.mock('expo-router', () => ({ router: { push: jest.fn(), back: jest.fn() } }));
jest.mock('@/src/lib/arbora/client', () => ({ ...jest.requireActual('@/src/lib/arbora/client'), invoke: jest.fn() }));
const invokeMock = invoke as jest.MockedFunction<typeof invoke>;

const serve = (answers: Record<string, unknown>) =>
  invokeMock.mockImplementation(async (op: string) => (answers[op] ?? {}) as never);

beforeEach(() => {
  invokeMock.mockReset();
  jest.spyOn(Alert, 'alert').mockImplementation(() => {});
});

describe('handmade pages', () => {
  // spec: UNDERSTORY-SURFACES-R046
  test('a code for Telegram is shown and copied', async () => {
    const copy = jest.spyOn(Clipboard, 'setString').mockImplementation(() => {});
    serve({ 'messaging.links.list': { links: [] }, 'messaging.links.code': { code: 'ABC123', ends_at_ms: Date.now() + 60_000, write: '/link ABC123' } });
    await render(<TelegramScreen />);
    await fireEvent.press(await screen.findByText('Get a code'));
    await fireEvent.press(await screen.findByText('Copy'));
    expect(copy).toHaveBeenCalledWith('/link ABC123');
  });
});
