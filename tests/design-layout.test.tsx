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
import { Screen } from '@/src/components/ui';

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
});
