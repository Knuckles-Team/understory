import AsyncStorage from '@react-native-async-storage/async-storage';
import { designTokens } from '@knuckles-team/arbora-design-tokens';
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
  ['secondaryForeground', 'secondary'],
  ['buttonNeutralForeground', 'buttonNeutral'],
  ['buttonNeutralForeground', 'buttonNeutralActive'],
  ['mutedForeground', 'muted'],
  ['mutedForeground', 'chrome'],
  // The text of a main button stands on both ends of its gradient.
  ['primaryForeground', 'glacierSolid'],
  ['statusInfo', 'statusInfoSurface'],
  ['statusWarning', 'statusWarningSurface'],
  ['statusSuccess', 'statusSuccessSurface'],
  ['statusDanger', 'statusDangerSurface'],
  ['glacierInk', 'glacierSoft'],
  ['mangoInk', 'mangoSoft'],
  ['jungleInk', 'jungleSoft'],
  ['dragonInk', 'dragonSoft'],
  ['passionInk', 'passionSoft'],
  ['dragonInk', 'card'],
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
  // spec: UNDERSTORY-DESIGN-R008
  test('reads the theme from the published token package', () => {
    const light = makeTheme('light');
    const dark = makeTheme('dark');
    // The role values are the package's own values, per theme.
    expect(light.color.primary).toBe(designTokens.color['lagoon-solid'].light);
    expect(dark.color.primary).toBe(designTokens.color['lagoon-solid'].dark);
    expect(light.color.background).toBe(designTokens.color['surf-0'].light);
    // The scales are the package's strings converted: rem to dp at 16 per
    // rem, milliseconds to numbers, easings to arrays, shadow colours to
    // React Native colours.
    expect(light.text.body).toBe(16);
    expect(light.leading.body).toBe(24);
    expect(light.space[8]).toBe(32);
    expect(light.radius.chrome).toBe(16);
    expect(light.target.comfortable).toBe(44);
    expect(light.motion.panel).toBe(220);
    expect(light.ease.standard).toEqual([0.2, 0, 0, 1]);
    expect(light.elevation(1)).toEqual({ boxShadow: '0 1px 2px rgba(20, 32, 26, 0.08)' });
  });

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

  // spec: UNDERSTORY-DESIGN-R011
  test('wears the colours of the site in both schemes', () => {
    const from = { foreground: 'ink-1', primary: 'lagoon-solid', accent: 'glacier-soft', statusWarning: 'mango-ink', dragonInk: 'dragon-ink', border: 'line' } as const;
    for (const scheme of ['light', 'dark'] as const) {
      const { color, gradient } = makeTheme(scheme);
      for (const [role, name] of Object.entries(from)) {
        expect([scheme, role, color[role as keyof typeof from]]).toEqual([scheme, role, designTokens.color[name][scheme]]);
      }
      expect(gradient.action).toContain(designTokens.color['glacier-solid'][scheme]);
      expect(gradient.action).toContain(designTokens.color['lagoon-solid'][scheme]);
    }
  });

  // spec: UNDERSTORY-DESIGN-R012
  test('the night page is black and the light page is not', () => {
    const night = makeTheme('dark');
    expect([night.color.background, night.color.chrome, night.gradient.sky]).toEqual(['#000000', '#000000', undefined]);
    // A card still stands off the page, by its surface and by its line.
    expect(night.color.card).toBe(designTokens.color['surf-0'].dark);
    expect(contrast(night.color.border, night.color.background)).toBeGreaterThan(2);
    expect(makeTheme('light').color.background).toBe(designTokens.color['surf-0'].light);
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
