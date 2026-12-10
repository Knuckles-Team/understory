import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { Pressable, Text, useColorScheme } from 'react-native';
import { APPEARANCE_KEY, ThemeProvider, contrast, makeTheme, useThemeState, type Palette } from '@/src/theme';

jest.mock('react-native/Libraries/Utilities/useColorScheme', () => ({ __esModule: true, default: jest.fn() }));

const schemeMock = useColorScheme as jest.MockedFunction<typeof useColorScheme>;

const TEXT_PAIRS: [keyof Palette, keyof Palette][] = [
  ['foreground', 'background'],
  ['cardForeground', 'card'],
  ['mutedForeground', 'background'],
  ['mutedForeground', 'card'],
  ['primaryForeground', 'primary'],
  ['destructive', 'card'],
  ['destructiveForeground', 'destructive'],
  ['statusInfo', 'card'],
  ['statusWarning', 'card'],
  ['statusSuccess', 'card'],
  ['accentForeground', 'accent'],
];
const BOUNDARY_PAIRS: [keyof Palette, keyof Palette][] = [
  ['input', 'card'],
  ['ring', 'card'],
  ['ring', 'background'],
];

function Probe() {
  const { theme, appearance, setAppearance } = useThemeState();
  return (
    <>
      <Text>{`${appearance}:${theme.scheme}`}</Text>
      <Pressable onPress={() => void setAppearance('dark')}>
        <Text>pick dark</Text>
      </Pressable>
    </>
  );
}

beforeEach(async () => {
  schemeMock.mockReset();
  await AsyncStorage.clear();
});

describe('design theme', () => {
  // spec: UNDERSTORY-DESIGN-R002
  test('meets text and boundary contrast in both schemes', () => {
    for (const scheme of ['light', 'dark'] as const) {
      const c = makeTheme(scheme).color;
      for (const [fg, bg] of TEXT_PAIRS) {
        expect({ scheme, fg, bg, ratio: contrast(c[fg], c[bg]) >= 4.5 }).toEqual({ scheme, fg, bg, ratio: true });
      }
      for (const [fg, bg] of BOUNDARY_PAIRS) {
        expect({ scheme, fg, bg, ratio: contrast(c[fg], c[bg]) >= 3 }).toEqual({ scheme, fg, bg, ratio: true });
      }
    }
  });

  // spec: UNDERSTORY-DESIGN-R003
  test('follows the system scheme until the person picks one and keeps the pick', async () => {
    schemeMock.mockReturnValue('light');
    await render(
      <ThemeProvider>
        <Probe />
      </ThemeProvider>,
    );
    expect(await screen.findByText('system:light')).toBeOnTheScreen();
    await fireEvent.press(screen.getByText('pick dark'));
    expect(await screen.findByText('dark:dark')).toBeOnTheScreen();
    expect(await AsyncStorage.getItem(APPEARANCE_KEY)).toBe('dark');
  });

  // spec: UNDERSTORY-DESIGN-R003
  test('reads an unknown stored appearance as system', async () => {
    schemeMock.mockReturnValue('dark');
    await AsyncStorage.setItem(APPEARANCE_KEY, 'sepia');
    await render(
      <ThemeProvider>
        <Probe />
      </ThemeProvider>,
    );
    await act(async () => {
      await Promise.resolve();
    });
    expect(screen.getByText('system:dark')).toBeOnTheScreen();
  });
});
