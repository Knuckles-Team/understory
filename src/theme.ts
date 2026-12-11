/**
 * Understory theme — the ecosystem's glass design language, generated from
 * the `@knuckles-team/arbora-design-tokens` package.
 *
 * Every colour, type size, space and radius value below is read from
 * `src/theme/tokens.generated.ts` (regenerate with `node scripts/tokens.js
 * generate`; see specs/mobile-design-system). The language's rules, kept here:
 *  - Content surfaces are opaque; translucency lives on chrome only.
 *  - Spacing on the 4px grid; radius roles: control 8 / surface 12 / chrome 16.
 *  - Motion is state feedback only: 150–250ms, cubic-bezier(0.2, 0, 0, 1);
 *    motion is app-side state feedback and outside the token subset.
 *  - A control's edge uses the input token; minimum pointer target 44px.
 *  - Type scale: meta 12 / ui 14 / body 16 / title 18 / heading 22 / display 28.
 */

import { tokens } from './theme/tokens.generated';

export const palette = {
  // Base materials (dark level)
  background: tokens.color.background.dark,
  card: tokens.color.card.dark, // --card / --glass-primary (content is opaque)
  surfaceRaised: tokens.color['surface-raised'].dark,
  control: tokens.material['glass-control'].dark,
  chrome: tokens.material['glass-chrome'].dark,

  // Ink
  foreground: tokens.color.foreground.dark,
  textSecondary: tokens.color['text-secondary'].dark,
  mutedForeground: tokens.color['muted-foreground'].dark,
  glassMuted: tokens.color['glass-muted'].dark,

  // Brand + edges
  primary: tokens.color.primary.dark,
  primaryForeground: tokens.color['primary-foreground'].dark,
  border: tokens.color.border.dark,
  input: tokens.color.input.dark, // control edge token
  glassEdge: tokens.color['glass-edge'].dark,
  glassLine: tokens.color['glass-line'].dark,
  ring: tokens.color.ring.dark,

  // Destructive
  destructive: tokens.color.destructive.dark,
  destructiveForeground: tokens.color['destructive-foreground'].dark,
  dangerSurface: tokens.color['status-danger-surface'].dark,

  // Status (dark level)
  statusInfo: tokens.color['status-info'].dark,
  statusInfoSurface: tokens.color['status-info-surface'].dark,
  statusWarning: tokens.color['status-warning'].dark,
  statusWarningSurface: tokens.color['status-warning-surface'].dark,
  statusSuccess: tokens.color['status-success'].dark,
  statusSuccessSurface: tokens.color['status-success-surface'].dark,

  // Chip accent material
  accentMaterial: tokens.color.accent.dark,
  accentMaterialForeground: tokens.color['accent-foreground'].dark,
};

/**
 * Screen-facing aliases. Every screen imports `colors`; the values are the
 * canonical dark glass tokens above, so the app renders the ecosystem's
 * language rather than an invented one.
 */
export const theme = {
  bg: palette.background,
  bgAlt: tokens.color.secondary.dark, // chrome-ish panels and bars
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
};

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
  meta: tokens.typography['text-meta'],
  metaLeading: tokens.typography['text-meta-leading'],
  ui: tokens.typography['text-ui'],
  uiLeading: tokens.typography['text-ui-leading'],
  body: tokens.typography['text-body'],
  bodyLeading: tokens.typography['text-body-leading'],
  title: tokens.typography['text-title'],
  titleLeading: tokens.typography['text-title-leading'],
  heading: tokens.typography['text-heading'],
  headingLeading: tokens.typography['text-heading-leading'],
  display: tokens.typography['text-display'],
  displayLeading: tokens.typography['text-display-leading'],
};

export const space = {
  1: tokens.spacing['space-1'],
  2: tokens.spacing['space-2'],
  3: tokens.spacing['space-3'],
  4: tokens.spacing['space-4'],
  6: tokens.spacing['space-6'],
  8: tokens.spacing['space-8'],
};

export const radius = {
  control: tokens.radius['radius-control'],
  surface: tokens.radius['radius-surface'],
  chrome: tokens.radius['radius-chrome'],
};

/** Motion budget: state feedback only, 150–250ms (app-side; outside the token subset). */
export const motion = { fast: 150, context: 180, panel: 220, exit: 160 };
export const motionEase = [0.2, 0, 0, 1]; // cubic-bezier(0.2, 0, 0, 1)

export const target = {
  min: tokens.spacing['target-min'],
  comfortable: tokens.spacing['target-comfortable'],
  controlHeight: tokens.spacing['control-height'],
};
