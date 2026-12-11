/**
 * @file tokens.generated.ts
 * @description Mobile design tokens, generated from the @knuckles-team/arbora-design-tokens package.
 * Do not edit by hand; run `node scripts/tokens.js generate`.
 * Subset: color, material, typography, spacing, radius — the package
 * (colour tokens carry the light and dark
 * theme (references resolved, modern colour syntax normalized for React Native);
 * rem dimensions are converted to px (1rem = 16px). The reading measure (ch) is not
 * consumed by the mobile theme and is not emitted.
 */

/** One colour token: its light value and its dark-theme override. */
export interface ThemeColor {
  readonly light: string;
  readonly dark: string;
}

/** One mobile design-token group as generated from the package. */
export interface MobileTokens {
  readonly color: Readonly<Record<string, ThemeColor>>;
  readonly material: Readonly<Record<string, ThemeColor>>;
  readonly typography: Readonly<Record<string, number>>;
  readonly spacing: Readonly<Record<string, number>>;
  readonly radius: Readonly<Record<string, number>>;
}

export const tokens: MobileTokens = {
  color: {
    background: { light: '#e9ede5', dark: '#121c17' },
    foreground: { light: '#111111', dark: '#f1f5eb' },
    card: { light: '#f7f8f2', dark: '#1c2a22' },
    'card-foreground': { light: '#111111', dark: '#f1f5eb' },
    popover: { light: '#ffffff', dark: '#27372d' },
    'popover-foreground': { light: '#111111', dark: '#f1f5eb' },
    primary: { light: '#04bd88', dark: '#04bd88' },
    'primary-foreground': { light: '#16251a', dark: '#16251a' },
    secondary: { light: '#e6ebe1', dark: '#16231c' },
    'secondary-foreground': { light: '#111111', dark: '#d0dbcb' },
    muted: { light: '#e6ebe1', dark: '#16231c' },
    'muted-foreground': { light: '#111111', dark: '#aabaa5' },
    accent: { light: '#dde9d8', dark: '#314a35' },
    'accent-foreground': { light: '#111111', dark: '#e4eedc' },
    destructive: { light: '#963f37', dark: '#f0b0a6' },
    'destructive-foreground': { light: '#ffffff', dark: '#381914' },
    border: { light: '#c5cfc1', dark: '#405344' },
    input: { light: '#738170', dark: '#829680' },
    ring: { light: '#245f70', dark: '#9acfe1' },
    'chart-1': { light: '#3e634f', dark: '#adc99f' },
    'chart-2': { light: '#2a5c75', dark: '#a8d3e8' },
    'chart-3': { light: '#78520a', dark: '#edd08a' },
    'chart-4': { light: '#963f37', dark: '#f0b0a6' },
    'chart-5': { light: '#655946', dark: '#d6c8ae' },
    sugar: { light: '#f7f8f2', dark: '#1c2a22' },
    sidebar: { light: '#f7f8f2', dark: '#1c2a22' },
    'sidebar-foreground': { light: '#111111', dark: '#f1f5eb' },
    'sidebar-primary': { light: '#04bd88', dark: '#04bd88' },
    'sidebar-primary-foreground': { light: '#16251a', dark: '#16251a' },
    'sidebar-accent': { light: '#dde9d8', dark: '#314a35' },
    'sidebar-accent-foreground': { light: '#111111', dark: '#e4eedc' },
    'sidebar-border': { light: '#c5cfc1', dark: '#405344' },
    'sidebar-ring': { light: '#245f70', dark: '#9acfe1' },
    'surface-raised': { light: '#ffffff', dark: '#27372d' },
    'text-secondary': { light: '#111111', dark: '#d0dbcb' },
    'material-edge': { light: '#ffffff', dark: '#829680' },
    'atmosphere-sage': { light: '#b5c5ab', dark: '#243d2e' },
    'atmosphere-light': { light: '#faf3de', dark: '#343c29' },
    'glass-field-floor': { light: '#45685b', dark: '#152d25' },
    'glass-field-light': { light: '#fff9df', dark: '#627263' },
    'glass-field-blue': { light: '#87aaba', dark: '#324d60' },
    'glass-primary': { light: '#f7f8f2', dark: '#1c2a22' },
    'glass-reading': { light: '#ffffff', dark: '#1c2a22' },
    'glass-edge': { light: 'rgba(255,255,255,0.76)', dark: 'rgba(213,234,216,0.3)' },
    'glass-line': { light: 'rgba(55,82,68,0.24)', dark: 'rgba(189,211,190,0.28)' },
    'glass-muted': { light: '#111111', dark: '#e1ebdc' },
    'status-info': { light: '#2a5c75', dark: '#a8d3e8' },
    'status-info-surface': { light: '#e0edf2', dark: '#213c49' },
    'status-warning': { light: '#78520a', dark: '#edd08a' },
    'status-warning-surface': { light: '#f5eac8', dark: '#45391f' },
    'status-success': { light: '#346447', dark: '#b5d6a8' },
    'status-success-surface': { light: '#e0ecdd', dark: '#2b422d' },
    'status-danger-surface': { light: '#f6e2dd', dark: '#4a2c28' },
  },
  material: {
    'glass-chrome': { light: 'rgba(247,248,242,0.82)', dark: 'rgba(22,33,27,0.86)' },
    'glass-secondary': { light: 'rgba(247,248,242,0.82)', dark: 'rgba(22,33,27,0.86)' },
    'glass-control': { light: 'rgba(255,255,252,0.92)', dark: 'rgba(35,55,44,0.94)' },
    'button-neutral': { light: 'rgba(184,207,185,0.64)', dark: 'rgba(61,86,66,0.88)' },
    'button-neutral-hover': { light: 'rgba(173,201,177,0.78)', dark: 'rgba(67,94,72,0.92)' },
    'button-neutral-active': { light: 'rgba(159,191,164,0.84)', dark: 'rgba(73,101,78,0.96)' },
    'button-neutral-foreground': { light: '#111111', dark: '#f1f5eb' },
    'button-primary': { light: 'rgba(4,189,136,0.96)', dark: 'rgba(4,189,136,0.96)' },
    'button-primary-hover': { light: 'rgba(3,170,122,0.98)', dark: 'rgba(20,205,152,0.98)' },
  },
  typography: {
    'text-meta': 12,
    'text-meta-leading': 16,
    'text-ui': 14,
    'text-ui-leading': 20,
    'text-body': 16,
    'text-body-leading': 24,
    'text-title': 18,
    'text-title-leading': 24,
    'text-heading': 22,
    'text-heading-leading': 28,
    'text-display': 28,
    'text-display-leading': 36,
  },
  spacing: {
    'space-1': 4,
    'space-2': 8,
    'space-3': 12,
    'space-4': 16,
    'space-6': 24,
    'space-8': 32,
    'target-min': 24,
    'target-comfortable': 44,
    'control-height': 36,
    'record-height': 52,
    'panel-padding': 12,
  },
  radius: {
    radius: 12,
    'radius-control': 8,
    'radius-surface': 12,
    'radius-chrome': 16,
  },
};
