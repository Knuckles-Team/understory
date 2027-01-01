/**
 * The layout answers to the window's width (UNDERSTORY-DESIGN-R010).
 *
 * The window's size is the one input these tests vary. The hook that reports
 * it is replaced per render, so one file proves all three sizes: the phone at
 * 360 wide, a 4:3 tablet at 1024x768 and a widescreen display at 2560x1440.
 */
import { render, screen } from '@testing-library/react-native';
import { Text } from 'react-native';
import { type TestInstance } from 'test-renderer';
import ChatScreen from '@/src/app/(tabs)/chat';
import { Screen } from '@/src/components/ui';
import { invoke } from '@/src/lib/arbora/client';
import { chatRow, standIn } from './helpers/stand-ins';

jest.mock('expo-router', () => ({ router: { push: jest.fn() } }));
jest.mock('@/src/components/push-to-talk', () => ({ PushToTalk: () => null }));
jest.mock('@/src/lib/arbora/client', () => ({ ...jest.requireActual('@/src/lib/arbora/client'), invoke: jest.fn() }));
const invokeMock = invoke as jest.MockedFunction<typeof invoke>;

const mockWindow = { width: 360, height: 800 };

jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({
  __esModule: true,
  default: () => ({ width: mockWindow.width, height: mockWindow.height, scale: 2, fontScale: 1 }),
}));

/** 40rem at the theme's 16-per-rem basis. */
const COLUMN = 640;

function flatten(style: unknown): Record<string, unknown> {
  return Object.assign({}, ...(Array.isArray(style) ? style : [style]));
}

function columnViews(root: TestInstance | null) {
  if (!root) return [];
  return root.queryAll((node) => node.type === 'View' && flatten(node.props.style).maxWidth !== undefined);
}

describe('design layout', () => {
  // spec: UNDERSTORY-DESIGN-R010
  test('fills the phone window, centres the column at 4:3 and on widescreen', async () => {
    // The phone: the content fills the window; no column constraint exists.
    mockWindow.width = 360;
    mockWindow.height = 800;
    let view = await render(
      <Screen>
        <Text>mark</Text>
      </Screen>,
    );
    expect(screen.getByText('mark')).toBeOnTheScreen();
    expect(columnViews(view.root)).toEqual([]);
    await view.unmount();

    // The 4:3 tablet: one centred column no wider than the breakpoint.
    mockWindow.width = 1024;
    mockWindow.height = 768;
    view = await render(
      <Screen>
        <Text>mark</Text>
      </Screen>,
    );
    expect(screen.getByText('mark')).toBeOnTheScreen();
    let columns = columnViews(view.root);
    expect(columns).toHaveLength(1);
    expect(flatten(columns[0]!.props.style)).toMatchObject({
      width: '100%',
      maxWidth: COLUMN,
      alignSelf: 'center',
    });
    await view.unmount();

    // The widescreen display: the same column, still centred.
    mockWindow.width = 2560;
    mockWindow.height = 1440;
    view = await render(
      <Screen>
        <Text>mark</Text>
      </Screen>,
    );
    expect(screen.getByText('mark')).toBeOnTheScreen();
    columns = columnViews(view.root);
    expect(columns).toHaveLength(1);
    expect(flatten(columns[0]!.props.style)).toMatchObject({
      width: '100%',
      maxWidth: COLUMN,
      alignSelf: 'center',
    });
    await view.unmount();
  });

  // spec: UNDERSTORY-DESIGN-R010
  test('shows the conversations beside the open one on a wide window', async () => {
    invokeMock.mockImplementation(async (op: string) => {
      if (op === 'chats.list') return standIn('chats-list', { value: { chats: [chatRow({ title: 'Trip' })], next_cursor: null } });
      throw new Error(op);
    });
    mockWindow.width = 820;
    mockWindow.height = 910;
    let view = await render(<ChatScreen />);
    expect(await screen.findByText('Trip')).toBeOnTheScreen();
    expect(screen.queryByLabelText('Conversations')).toBeNull();
    await view.unmount();

    // Folded: the list is one press away.
    mockWindow.width = 360;
    mockWindow.height = 780;
    view = await render(<ChatScreen />);
    expect(await screen.findByLabelText('Conversations')).toBeOnTheScreen();
    expect(screen.queryByText('Trip')).toBeNull();
    await view.unmount();
  });
});
