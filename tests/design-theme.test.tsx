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
    expect(light.color.primary).toBe(designTokens.color.primary.light);
    expect(dark.color.primary).toBe(designTokens.color.primary.dark);
    expect(light.color.background).toBe(designTokens.color['surf-0'].light);
    expect(dark.color.background).toBe(designTokens.color['surf-0'].dark);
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
  test('wears the 0.2.0 ramps: the surface roles read surf, ink and line', () => {
    const light = makeTheme('light');
    const dark = makeTheme('dark');
    // The additive 0.2.0 ramps carry the surface roles, per scheme.
    expect(light.color.background).toBe(designTokens.color['surf-0'].light);
    expect(dark.color.background).toBe(designTokens.color['surf-0'].dark);
    expect(light.color.foreground).toBe(designTokens.color['ink-1'].light);
    expect(dark.color.foreground).toBe(designTokens.color['ink-1'].dark);
    expect(light.color.card).toBe(designTokens.color['surf-1'].light);
    expect(dark.color.card).toBe(designTokens.color['surf-1'].dark);
    expect(light.color.cardForeground).toBe(designTokens.color['ink-1'].light);
    expect(dark.color.cardForeground).toBe(designTokens.color['ink-1'].dark);
    expect(light.color.popover).toBe(designTokens.color['surf-2'].light);
    expect(dark.color.popover).toBe(designTokens.color['surf-2'].dark);
    expect(light.color.popoverForeground).toBe(designTokens.color['ink-1'].light);
    expect(light.color.muted).toBe(designTokens.color['surf-2'].light);
    expect(light.color.mutedForeground).toBe(designTokens.color['ink-3'].light);
    expect(dark.color.mutedForeground).toBe(designTokens.color['ink-3'].dark);
    expect(light.color.border).toBe(designTokens.color.line.light);
    expect(dark.color.border).toBe(designTokens.color.line.dark);
    expect(light.color.ring).toBe(designTokens.color['line-strong'].light);
    expect(dark.color.ring).toBe(designTokens.color['line-strong'].dark);
    expect(light.color.surfaceRaised).toBe(designTokens.color['surf-1'].light);
    expect(light.color.textSecondary).toBe(designTokens.color['ink-2'].light);
    expect(dark.color.textSecondary).toBe(designTokens.color['ink-2'].dark);
    // `input` keeps the package's own input token: `line` is a hairline
    // and fails the 3:1 boundary contrast the contrast test measures.
    expect(light.color.input).toBe(designTokens.color.input.light);
    expect(dark.color.input).toBe(designTokens.color.input.dark);
    // The roles 0.2.0 leaves unchanged keep their package names. The
    // glass and button tokens carry the rgb(r g b / n%) form, which the
    // theme converts to React Native colours.
    const asRN = (value: string) => {
      const m = value.trim().match(/^rgb\(\s*(\d+)\s+(\d+)\s+(\d+)\s*\/\s*(\d+(?:\.\d+)?)%\s*\)$/);
      return m ? `rgba(${m[1]}, ${m[2]}, ${m[3]}, ${Number(m[4]) / 100})` : value;
    };
    // The row enumerates primary among the roles that keep their names.
    expect(light.color.primary).toBe(designTokens.color.primary.light);
    expect(dark.color.primary).toBe(designTokens.color.primary.dark);
    expect(light.color.secondary).toBe(designTokens.color.secondary.light);
    expect(light.color.accent).toBe(designTokens.color.accent.light);
    expect(light.color.destructive).toBe(designTokens.color.destructive.light);
    expect(light.color.statusInfo).toBe(designTokens.color['status-info'].light);
    expect(light.color.statusDangerSurface).toBe(designTokens.color['status-danger-surface'].light);
    expect(light.color.glassChrome).toBe(asRN(designTokens.material['glass-chrome'].light));
    expect(light.color.glassLine).toBe(asRN(designTokens.color['glass-line'].light));
    expect(light.color.buttonPrimary).toBe(asRN(designTokens.material['button-primary'].light));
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
