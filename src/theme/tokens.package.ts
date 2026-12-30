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

/** App role -> package group and token name, for every colour the app uses. */
//
// UNDERSTORY-DESIGN-R011: the 0.2.0 refresh. The additive release adds the
// surf-0..4, line, line-strong and ink-1..3 ramps, and the surface roles
// wear them: background on surf-0, card and surfaceRaised on surf-1,
// popover (a raised overlay) and muted on surf-2, the inks on ink-1..3,
// border on line and ring on line-strong. The roles the release leaves
// unchanged — primary, secondary, accent, destructive, the status, glass
// and button tokens — keep their package names. `input` keeps the
// package's own input token too: the new `line` token is a hairline that
// fails the 3:1 boundary contrast UNDERSTORY-DESIGN-R002 measures against
// the card in both schemes, and the contrast pairs stay.
const ROLES: Record<string, [string, string]> = {
  background: ['color', 'surf-0'],
  foreground: ['color', 'ink-1'],
  card: ['color', 'surf-1'],
  cardForeground: ['color', 'ink-1'],
  popover: ['color', 'surf-2'],
  popoverForeground: ['color', 'ink-1'],
  primary: ['color', 'primary'],
  primaryForeground: ['color', 'primary-foreground'],
  secondary: ['color', 'secondary'],
  secondaryForeground: ['color', 'secondary-foreground'],
  muted: ['color', 'surf-2'],
  mutedForeground: ['color', 'ink-3'],
  accent: ['color', 'accent'],
  accentForeground: ['color', 'accent-foreground'],
  destructive: ['color', 'destructive'],
  destructiveForeground: ['color', 'destructive-foreground'],
  border: ['color', 'line'],
  input: ['color', 'input'],
  ring: ['color', 'line-strong'],
  surfaceRaised: ['color', 'surf-1'],
  textSecondary: ['color', 'ink-2'],
  glassChrome: ['material', 'glass-chrome'],
  glassControl: ['material', 'glass-control'],
  glassLine: ['color', 'glass-line'],
  glassEdge: ['color', 'glass-edge'],
  buttonNeutral: ['material', 'button-neutral'],
  buttonNeutralHover: ['material', 'button-neutral-hover'],
  buttonNeutralActive: ['material', 'button-neutral-active'],
  buttonNeutralForeground: ['material', 'button-neutral-foreground'],
  buttonPrimary: ['material', 'button-primary'],
  buttonPrimaryHover: ['material', 'button-primary-hover'],
  statusInfo: ['color', 'status-info'],
  statusInfoSurface: ['color', 'status-info-surface'],
  statusWarning: ['color', 'status-warning'],
  statusWarningSurface: ['color', 'status-warning-surface'],
  statusSuccess: ['color', 'status-success'],
  statusSuccessSurface: ['color', 'status-success-surface'],
  statusDangerSurface: ['color', 'status-danger-surface'],
};

export interface RolePalette {
  readonly background: string;
  readonly foreground: string;
  readonly card: string;
  readonly cardForeground: string;
  readonly popover: string;
  readonly popoverForeground: string;
  readonly primary: string;
  readonly primaryForeground: string;
  readonly secondary: string;
  readonly secondaryForeground: string;
  readonly muted: string;
  readonly mutedForeground: string;
  readonly accent: string;
  readonly accentForeground: string;
  readonly destructive: string;
  readonly destructiveForeground: string;
  readonly border: string;
  readonly input: string;
  readonly ring: string;
  readonly surfaceRaised: string;
  readonly textSecondary: string;
  readonly glassChrome: string;
  readonly glassControl: string;
  readonly glassLine: string;
  readonly glassEdge: string;
  readonly buttonNeutral: string;
  readonly buttonNeutralHover: string;
  readonly buttonNeutralActive: string;
  readonly buttonNeutralForeground: string;
  readonly buttonPrimary: string;
  readonly buttonPrimaryHover: string;
  readonly statusInfo: string;
  readonly statusInfoSurface: string;
  readonly statusWarning: string;
  readonly statusWarningSurface: string;
  readonly statusSuccess: string;
  readonly statusSuccessSurface: string;
  readonly statusDangerSurface: string;
}

function palette(scheme: 'light' | 'dark'): RolePalette {
  const out = {} as Record<string, string>;
  for (const [role, [group, name]] of Object.entries(ROLES)) {
    const token = groups[group][name];
    out[role] = colour(scheme === 'dark' ? (token.dark ?? token.light) : token.light);
  }
  return out as unknown as RolePalette;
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
