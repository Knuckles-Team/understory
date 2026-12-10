/**
 * Understory theme — the ecosystem's glass design language, ported for mobile.
 *
 * Canonical token source: Overstory's design tokens (src/index.css, dark
 * material level). The language's rules, kept here:
 *  - Content surfaces are opaque; translucency lives on chrome only.
 *  - Spacing on the 4px grid; radius roles: control 8 / surface 12 / chrome 16.
 *  - Motion is state feedback only: 150–250ms, cubic-bezier(0.2, 0, 0, 1).
 *  - A control's edge uses the input token; minimum pointer target 44px.
 *  - Type scale: meta 12 / ui 14 / body 16 / title 18 / heading 22 / display 28.
 */

export const palette = {
  // Base materials (dark level)
  background: '#121c17', // --background
  card: '#1c2a22', //       --card / --glass-primary (content is opaque)
  surfaceRaised: '#27372d', // --popover / --surface-raised
  control: 'rgba(35,55,44,0.94)', // --glass-control
  chrome: 'rgba(22,33,27,0.86)', //  --glass-chrome

  // Ink
  foreground: '#f1f5eb', // --foreground
  textSecondary: '#d0dbcb', // --text-secondary
  mutedForeground: '#aabaa5', // --muted-foreground
  glassMuted: '#e1ebdc', // --glass-muted

  // Brand + edges
  primary: '#04bd88', // --primary (button-primary)
  primaryForeground: '#16251a', // --primary-foreground
  border: '#405344', // --border
  input: '#829680', // --input (control edge token)
  glassEdge: 'rgba(213,234,216,0.30)', // --glass-edge
  glassLine: 'rgba(189,211,190,0.28)', // --glass-line
  ring: '#9acfe1', // --ring

  // Destructive
  destructive: '#f0b0a6', // --destructive (dark)
  destructiveForeground: '#381914',
  dangerSurface: '#4a2c28', // --status-danger-surface

  // Status (dark level)
  statusInfo: '#a8d3e8',
  statusInfoSurface: '#213c49',
  statusWarning: '#edd08a',
  statusWarningSurface: '#45391f',
  statusSuccess: '#b5d6a8',
  statusSuccessSurface: '#2b422d',

  // Chip accent material
  accentMaterial: '#314a35', // --accent
  accentMaterialForeground: '#e4eedc', // --accent-foreground
} as const;

/**
 * Screen-facing aliases. Every screen imports `colors`; the values are the
 * canonical dark glass tokens above, so the app renders the ecosystem's
 * language rather than an invented one.
 */
export const theme = {
  bg: palette.background,
  bgAlt: '#16231c', // --secondary, chrome-ish panels and bars
  card: palette.card,
  cardStrong: palette.surfaceRaised,
  cardBorder: palette.glassLine,
  text: palette.foreground,
  textDim: palette.mutedForeground,
  accent: palette.primary,
  blue: palette.statusInfo,
  green: palette.statusSuccess,
  amber: palette.statusWarning,
  red: palette.destructive,
} as const;

export const colors = theme;

export type Tone = 'accent' | 'blue' | 'green' | 'amber' | 'red' | 'textDim';

const SUCCESS = ['succeeded', 'success', 'completed', 'complete', 'done', 'ok', 'finished', 'approved', 'active', 'granted', 'allowed'];
const DANGER = ['failed', 'failure', 'error', 'rejected', 'denied', 'revoked', 'expired', 'cancelled', 'canceled', 'unauthenticated'];
const INFO = ['running', 'in_progress', 'inprogress', 'queued', 'pending', 'submitted', 'processing', 'started', 'requested', 'waiting'];
const WARNING = ['paused', 'blocked', 'elevation_required', 'degraded', 'partial'];

export function statusTone(status: unknown): Tone {
  const s = typeof status === 'string' ? status.toLowerCase() : '';
  if (!s) return 'textDim';
  if (SUCCESS.includes(s)) return 'green';
  if (DANGER.includes(s)) return 'red';
  if (INFO.includes(s)) return 'blue';
  if (WARNING.includes(s)) return 'amber';
  return 'textDim';
}

export function toneColor(tone: Tone): string {
  switch (tone) {
    case 'accent':
      return colors.accent;
    case 'blue':
      return colors.blue;
    case 'green':
      return colors.green;
    case 'amber':
      return colors.amber;
    case 'red':
      return colors.red;
    default:
      return colors.textDim;
  }
}

export const type = {
  meta: 12,
  metaLeading: 16,
  ui: 14,
  uiLeading: 20,
  body: 16,
  bodyLeading: 24,
  title: 18,
  titleLeading: 24,
  heading: 22,
  headingLeading: 28,
  display: 28,
  displayLeading: 36,
} as const;

export const space = { 1: 4, 2: 8, 3: 12, 4: 16, 6: 24, 8: 32 } as const;

export const radius = { control: 8, surface: 12, chrome: 16 } as const;

/** Motion budget: state feedback only, 150–250ms. */
export const motion = { fast: 150, context: 180, panel: 220, exit: 160 } as const;
export const motionEase = [0.2, 0, 0, 1] as const; // cubic-bezier(0.2, 0, 0, 1)

export const target = { min: 24, comfortable: 44, controlHeight: 36 } as const;
