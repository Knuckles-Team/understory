// UNDERSTORY-DESIGN-R008: the theme reads the published token package.
//
// Every value comes from `@knuckles-team/arbora-design-tokens` at import
// time; this module holds no values of its own. It maps the package's token
// names onto the roles and scales the app reads: colour strings become React
// Native colours, rem values become dp at 16 per rem, millisecond and
// cubic-bezier values become numbers and number arrays, and shadow lists
// keep their string form with each colour converted.
import { designTokens } from '@knuckles-team/arbora-design-tokens';

type PackageToken = { light: string; dark?: string };
const groups = designTokens as unknown as Record<string, Record<string, PackageToken>>;

function colour(value: string): string {
  const v = value.trim().toLowerCase();
  if (/^#[0-9a-f]{6}$/.test(v)) return v;
  const m = v.match(/^rgb\(\s*(\d+)\s+(\d+)\s+(\d+)\s*\/\s*(\d+(?:\.\d+)?)%\s*\)$/);
  if (m) return `rgba(${m[1]}, ${m[2]}, ${m[3]}, ${Number(m[4]) / 100})`;
  throw new Error(`tokens.package: cannot convert colour "${value}"`);
}

function dp(value: string): number {
  const m = value.trim().match(/^(\d+(?:\.\d+)?)rem$/);
  if (!m) throw new Error(`tokens.package: cannot convert length "${value}"`);
  return Math.round(Number(m[1]) * 16 * 100) / 100;
}

function millis(value: string): number {
  const m = value.trim().match(/^(\d+)ms$/);
  if (!m) throw new Error(`tokens.package: cannot convert duration "${value}"`);
  return Number(m[1]);
}

function curve(value: string): number[] {
  const m = value.trim().match(/^cubic-bezier\(\s*([^)]*)\)$/);
  if (!m) throw new Error(`tokens.package: cannot convert easing "${value}"`);
  return m[1].split(',').map((n) => Number(n.trim()));
}

function shadow(value: string): string {
  return value.trim().replace(/rgb\([^)]*\)/g, (c) => colour(c));
}

/**
 * App role -> package token, for every colour the app uses (UNDERSTORY-DESIGN-R011).
 *
 * The app wears the colours of the ecosystem's site: glacier and lagoon for what one
 * presses, and glacier, lagoon, jungle, mango, dragon and passion for places and states.
 * A soft colour is a surface, its ink is the text on it. `input` is `line-strong`, because
 * the hairline `line` does not reach the contrast of a boundary.
 */
const ROLES = {
  background: 'surf-0',
  foreground: 'ink-1',
  card: 'surf-1',
  cardForeground: 'ink-1',
  popover: 'surf-2',
  popoverForeground: 'ink-1',
  primary: 'lagoon-solid',
  primaryForeground: 'lagoon-on',
  secondary: 'lagoon-soft',
  secondaryForeground: 'lagoon-soft-ink',
  muted: 'surf-3',
  mutedForeground: 'ink-3',
  accent: 'glacier-soft',
  accentForeground: 'glacier-soft-ink',
  destructive: 'berry-solid',
  destructiveForeground: 'berry-on',
  border: 'line',
  input: 'line-strong',
  ring: 'line-strong',
  surfaceRaised: 'surf-1',
  textSecondary: 'ink-2',
  chrome: 'surf-0',
  field: 'surf-1',
  buttonNeutral: 'surf-3',
  buttonNeutralActive: 'surf-4',
  buttonNeutralForeground: 'ink-1',
  statusInfo: 'glacier-ink',
  statusInfoSurface: 'glacier-soft',
  statusWarning: 'mango-ink',
  statusWarningSurface: 'mango-soft',
  statusSuccess: 'jungle-ink',
  statusSuccessSurface: 'jungle-soft',
  statusDanger: 'berry-ink',
  statusDangerSurface: 'berry-soft',
  glacierSolid: 'glacier-solid',
  glacierInk: 'glacier-ink',
  glacierSoft: 'glacier-soft',
  lagoonSolid: 'lagoon-solid',
  lagoonInk: 'lagoon-ink',
  lagoonSoft: 'lagoon-soft',
  jungleSolid: 'jungle-solid',
  jungleInk: 'jungle-ink',
  jungleSoft: 'jungle-soft',
  mangoSolid: 'mango-solid',
  mangoInk: 'mango-ink',
  mangoSoft: 'mango-soft',
  dragonSolid: 'dragon-solid',
  dragonInk: 'dragon-ink',
  dragonSoft: 'dragon-soft',
  passionSolid: 'passion-solid',
  passionInk: 'passion-ink',
  passionSoft: 'passion-soft',
} as const;

export type RolePalette = Readonly<Record<keyof typeof ROLES, string>>;

/**
 * The night is black, so that the pixels of the page are off (UNDERSTORY-DESIGN-R012).
 * Each surface is one step deeper than in the package's dark colours.
 */
const BLACK = '#000000';
const NIGHT: Partial<Record<keyof typeof ROLES, keyof typeof designTokens.color>> = {
  card: 'surf-0',
  surfaceRaised: 'surf-0',
  field: 'surf-0',
  popover: 'surf-1',
  muted: 'surf-2',
  buttonNeutral: 'surf-2',
  buttonNeutralActive: 'surf-3',
};

function palette(scheme: 'light' | 'dark'): RolePalette {
  const night = scheme === 'dark';
  const read = (name: string) => colour((night ? groups.color[name].dark : undefined) ?? groups.color[name].light);
  const named = Object.entries(ROLES).map(([role, name]) => [role, read((night && NIGHT[role as keyof typeof ROLES]) || name)]);
  const all = Object.fromEntries(named) as Record<keyof typeof ROLES, string>;
  return night ? { ...all, background: BLACK, chrome: BLACK } : all;
}

function scale(entries: Record<string, [string, string]>, convert: (value: string) => number): Record<string, number> {
  const out: Record<string, number> = {};
  for (const [key, [group, name]] of Object.entries(entries)) out[key] = convert(groups[group][name].light);
  return out;
}

const TYPE_ROLES = ['meta', 'ui', 'body', 'title', 'heading', 'display'] as const;
const textEntries = Object.fromEntries(TYPE_ROLES.map((role) => [role, ['typography', `text-${role}`]])) as Record<string, [string, string]>;
const leadingEntries = Object.fromEntries(TYPE_ROLES.map((role) => [role, ['typography', `text-${role}-leading`]])) as Record<string, [string, string]>;

export const tokens = {
  light: palette('light'),
  dark: palette('dark'),
  text: scale(textEntries, dp),
  leading: scale(leadingEntries, dp),
  space: scale({ 1: ['spacing', 'space-1'], 2: ['spacing', 'space-2'], 3: ['spacing', 'space-3'], 4: ['spacing', 'space-4'], 6: ['spacing', 'space-6'], 8: ['spacing', 'space-8'] }, dp),
  radius: scale({ control: ['radius', 'radius-control'], surface: ['radius', 'radius-surface'], chrome: ['radius', 'radius-chrome'] }, dp),
  target: scale(
    {
      min: ['spacing', 'target-min'],
      comfortable: ['spacing', 'target-comfortable'],
      controlHeight: ['spacing', 'control-height'],
      recordHeight: ['spacing', 'record-height'],
      panelPadding: ['spacing', 'panel-padding'],
    },
    dp,
  ),
  motion: scale({ fast: ['motion', 'motion-fast'], context: ['motion', 'motion-context'], panel: ['motion', 'motion-panel'], exit: ['motion', 'motion-exit'] }, millis),
  elevation: [0, 1, 2, 3].map((level) => shadow(groups['shadow'][`elevation-${level}`].light)),
  ease: {
    standard: curve(groups['motion']['motion-ease'].light),
    enter: curve(groups['motion']['motion-ease-enter'].light),
    exit: curve(groups['motion']['motion-ease-exit'].light),
  },
  // UNDERSTORY-DESIGN-R010: the wide-window behaviour, in dp.
  //
  // The browser app treats 40rem as its phone breakpoint. The same 16-per-rem
  // basis that converts every other length converts it here. At or above the
  // breakpoint a screen's content becomes a centred column no wider than the
  // breakpoint; below it the content fills the window.
  layout: { wide: dp('40rem') },
};
