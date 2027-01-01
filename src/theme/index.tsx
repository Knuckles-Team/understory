/**
 * The design language, shared with the browser frontend.
 *
 * Every colour, size, radius, motion value and elevation comes from
 * `tokens.package.ts`, which reads the published token package
 * `@knuckles-team/arbora-design-tokens`. Screens read the current theme with
 * `useTheme` or build their styles with `useStyles`; no screen holds a colour
 * literal.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { Platform, StyleSheet, useColorScheme, type TextStyle, type ViewStyle } from 'react-native';
import { tokens, type RolePalette } from './tokens.package';

export type Scheme = 'light' | 'dark';
export type Appearance = 'system' | Scheme;
export type Palette = { [K in keyof RolePalette]: string };

/** The four weights of the bundled typeface, embedded at build time. */
export const font = {
  regular: 'Inter_400Regular',
  medium: 'Inter_500Medium',
  semibold: 'Inter_600SemiBold',
  bold: 'Inter_700Bold',
} as const;

export interface Theme {
  scheme: Scheme;
  color: Palette;
  text: typeof tokens.text;
  leading: typeof tokens.leading;
  space: typeof tokens.space;
  radius: typeof tokens.radius;
  target: typeof tokens.target;
  motion: typeof tokens.motion;
  ease: typeof tokens.ease;
  /** Wide-window behaviour in dp: the breakpoint and the column it centres. */
  layout: typeof tokens.layout;
  font: typeof font;
  /** The gradients of the site: what one presses, the line under a header, the sky of a light page. */
  gradient: { action: string; line: string; sky: string | undefined };
  /** Elevation 0 (content rests flat) to 3 (dialogs), as a style. */
  elevation: (level: 0 | 1 | 2 | 3) => ViewStyle;
  /** A type role as a text style: size, line height and family. */
  type: (role: keyof typeof tokens.text, weight?: keyof typeof font) => TextStyle;
}

export function makeTheme(scheme: Scheme): Theme {
  const color: Palette = scheme === 'dark' ? tokens.dark : tokens.light;
  return {
    scheme,
    color,
    text: tokens.text,
    leading: tokens.leading,
    space: tokens.space,
    radius: tokens.radius,
    target: tokens.target,
    motion: tokens.motion,
    ease: tokens.ease,
    layout: tokens.layout,
    font,
    gradient: {
      action: `linear-gradient(100deg, ${color.glacierSolid}, ${color.lagoonSolid})`,
      line: `linear-gradient(90deg, ${[color.glacierSolid, color.lagoonSolid, color.jungleSolid, color.mangoSolid, color.dragonSolid].join(', ')})`,
      // The night page stays black.
      sky: scheme === 'light' ? `linear-gradient(160deg, ${color.glacierSoft}, ${color.background} 45%, ${color.mangoSoft})` : undefined,
    },
    elevation: (level) => (level === 0 ? {} : { boxShadow: tokens.elevation[level] }),
    type: (role, weight = 'regular') => ({
      fontSize: tokens.text[role],
      lineHeight: tokens.leading[role],
      fontFamily: font[weight],
    }),
  };
}

export const APPEARANCE_KEY = 'understory.appearance.v1';

function parseAppearance(raw: string | null): Appearance {
  return raw === 'light' || raw === 'dark' ? raw : 'system';
}

interface ThemeState {
  theme: Theme;
  appearance: Appearance;
  setAppearance: (next: Appearance) => Promise<void>;
}

const ThemeContext = createContext<ThemeState | null>(null);

/** Follows the system light or dark setting unless the person chose one in Settings. */
export function ThemeProvider({ children }: { children: ReactNode }) {
  const system = useColorScheme();
  const [appearance, setChoice] = useState<Appearance>('system');

  useEffect(() => {
    let live = true;
    AsyncStorage.getItem(APPEARANCE_KEY).then(
      (raw) => {
        if (live) setChoice(parseAppearance(raw));
      },
      () => undefined,
    );
    return () => {
      live = false;
    };
  }, []);

  const setAppearance = useCallback(async (next: Appearance) => {
    setChoice(next);
    await AsyncStorage.setItem(APPEARANCE_KEY, next);
  }, []);

  const scheme: Scheme = appearance === 'system' ? (system === 'light' ? 'light' : 'dark') : appearance;
  const theme = useMemo(() => makeTheme(scheme), [scheme]);
  const value = useMemo(() => ({ theme, appearance, setAppearance }), [theme, appearance, setAppearance]);
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

const fallback = { theme: makeTheme('dark'), appearance: 'system' as Appearance, setAppearance: async () => undefined };

export function useThemeState(): ThemeState {
  return useContext(ThemeContext) ?? fallback;
}

export function useTheme(): Theme {
  return useThemeState().theme;
}

/** Styles built from the current theme, rebuilt only when the theme changes. */
export function useStyles<T extends Record<string, ViewStyle | TextStyle>>(factory: (theme: Theme) => T): Readonly<T> {
  const theme = useTheme();
  return useMemo(() => StyleSheet.create(factory(theme)), [factory, theme]);
}

export type Tone = 'neutral' | 'info' | 'success' | 'warning' | 'danger';

const SUCCESS = ['succeeded', 'success', 'completed', 'complete', 'done', 'ok', 'finished', 'approved', 'granted', 'allowed'];
const DANGER = ['failed', 'failure', 'error', 'rejected', 'denied', 'revoked', 'expired', 'cancelled', 'canceled', 'unauthenticated'];
const INFO = ['running', 'in_progress', 'inprogress', 'queued', 'pending', 'submitted', 'processing', 'started', 'requested', 'waiting', 'active', 'working'];
const WARNING = ['pending_approval', 'input-required', 'open_questions', 'needs_check', 'paused', 'blocked', 'elevation_required', 'degraded', 'partial', 'stale'];

export function statusTone(status: unknown): Tone {
  const s = typeof status === 'string' ? status.toLowerCase() : '';
  if (SUCCESS.includes(s)) return 'success';
  if (DANGER.includes(s)) return 'danger';
  if (INFO.includes(s)) return 'info';
  if (WARNING.includes(s)) return 'warning';
  return 'neutral';
}

/** The text colour and the surface of a tone; text always carries the state too. */
export function toneColors(theme: Theme, tone: Tone): { fg: string; surface: string } {
  const c = theme.color;
  switch (tone) {
    case 'success':
      return { fg: c.statusSuccess, surface: c.statusSuccessSurface };
    case 'danger':
      return { fg: c.statusDanger, surface: c.statusDangerSurface };
    case 'info':
      return { fg: c.statusInfo, surface: c.statusInfoSurface };
    case 'warning':
      return { fg: c.statusWarning, surface: c.statusWarningSurface };
    default:
      return { fg: c.mutedForeground, surface: c.muted };
  }
}

/** WCAG relative-luminance contrast of two opaque hex colours. */
export function contrast(a: string, b: string): number {
  const lum = (hex: string) => {
    const n = hex.replace('#', '');
    const ch = [0, 2, 4].map((i) => parseInt(n.slice(i, i + 2), 16) / 255);
    const lin = ch.map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
    return 0.2126 * lin[0] + 0.7152 * lin[1] + 0.0722 * lin[2];
  };
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

/** Monospace for identifiers such as request ids. */
export const mono = Platform.select({ ios: 'Menlo', default: 'monospace' });
