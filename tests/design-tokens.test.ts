/**
 * @file design-tokens.test.ts
 * @description Audit tests for UNDERSTORY-DESIGN (specs/mobile-design-system).
 * The theme is generated from the @knuckles-team/arbora-design-tokens package; these tests
 * keep the generated module, the theme module and the package payload in
 * step, and prove the drift check fails on divergence.
 */
import { spawnSync } from 'node:child_process';
import { copyFileSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import * as appTheme from '@/src/theme';
import { tokens } from '@/src/theme/tokens.generated';

const ROOT = join(__dirname, '..');
const GENERATED = join(ROOT, 'src', 'theme', 'tokens.generated.ts');
const GENERATOR = join(ROOT, 'scripts', 'tokens.js');
const PAYLOAD = require.resolve('@knuckles-team/arbora-design-tokens/json');

function runCheck(...args: string[]) {
  return spawnSync(process.execPath, [GENERATOR, 'check', ...args], {
    cwd: ROOT,
    encoding: 'utf-8',
  });
}

/** The package writes modern colour syntax; React Native reads the comma form. */
function normalizeModernColor(value: string): string {
  const modern = /^rgba?\(([0-9]+) ([0-9]+) ([0-9]+)(?: \/ ([0-9]+)%)?\)$/.exec(value);
  if (!modern) return value;
  if (modern[4] === undefined) return `rgb(${modern[1]},${modern[2]},${modern[3]})`;
  return `rgba(${modern[1]},${modern[2]},${modern[3]},${Number(modern[4]) / 100})`;
}

/** The package writes rem dimensions; the mobile theme consumes px (1rem = 16px). */
function remToPx(value: string): number {
  const rem = /^([0-9]+(?:\.[0-9]+)?)rem$/.exec(value);
  if (!rem) throw new Error(`expected a rem dimension, got ${value}`);
  return Number(rem[1]) * 16;
}

// spec: UNDERSTORY-DESIGN-R001.1
it('theme_values_equal_the_package_payload', () => {
  // The committed module is byte-identical to a fresh render from the package.
  const check = runCheck();
  expect(check.status).toBe(0);

  // Every palette value the screens can reach is the package's dark-theme value.
  expect(appTheme.palette.background).toBe(tokens.color.background.dark);
  expect(appTheme.palette.card).toBe(tokens.color.card.dark);
  expect(appTheme.palette.surfaceRaised).toBe(tokens.color['surface-raised'].dark);
  expect(appTheme.palette.control).toBe(tokens.material['glass-control'].dark);
  expect(appTheme.palette.chrome).toBe(tokens.material['glass-chrome'].dark);
  expect(appTheme.palette.foreground).toBe(tokens.color.foreground.dark);
  expect(appTheme.palette.textSecondary).toBe(tokens.color['text-secondary'].dark);
  expect(appTheme.palette.mutedForeground).toBe(tokens.color['muted-foreground'].dark);
  expect(appTheme.palette.glassMuted).toBe(tokens.color['glass-muted'].dark);
  expect(appTheme.palette.primary).toBe(tokens.color.primary.dark);
  expect(appTheme.palette.primaryForeground).toBe(tokens.color['primary-foreground'].dark);
  expect(appTheme.palette.border).toBe(tokens.color.border.dark);
  expect(appTheme.palette.input).toBe(tokens.color.input.dark);
  expect(appTheme.palette.glassEdge).toBe(tokens.color['glass-edge'].dark);
  expect(appTheme.palette.glassLine).toBe(tokens.color['glass-line'].dark);
  expect(appTheme.palette.ring).toBe(tokens.color.ring.dark);
  expect(appTheme.palette.destructive).toBe(tokens.color.destructive.dark);
  expect(appTheme.palette.destructiveForeground).toBe(tokens.color['destructive-foreground'].dark);
  expect(appTheme.palette.dangerSurface).toBe(tokens.color['status-danger-surface'].dark);
  expect(appTheme.palette.statusInfo).toBe(tokens.color['status-info'].dark);
  expect(appTheme.palette.statusInfoSurface).toBe(tokens.color['status-info-surface'].dark);
  expect(appTheme.palette.statusWarning).toBe(tokens.color['status-warning'].dark);
  expect(appTheme.palette.statusWarningSurface).toBe(tokens.color['status-warning-surface'].dark);
  expect(appTheme.palette.statusSuccess).toBe(tokens.color['status-success'].dark);
  expect(appTheme.palette.statusSuccessSurface).toBe(tokens.color['status-success-surface'].dark);
  expect(appTheme.palette.accentMaterial).toBe(tokens.color.accent.dark);
  expect(appTheme.palette.accentMaterialForeground).toBe(tokens.color['accent-foreground'].dark);

  // The screen-facing aliases resolve to the same dark values.
  expect(appTheme.theme.bg).toBe(appTheme.palette.background);
  expect(appTheme.theme.bgAlt).toBe(tokens.color.secondary.dark);
  expect(appTheme.theme.card).toBe(appTheme.palette.card);
  expect(appTheme.theme.cardStrong).toBe(appTheme.palette.surfaceRaised);
  expect(appTheme.theme.cardBorder).toBe(appTheme.palette.glassLine);
  expect(appTheme.theme.text).toBe(appTheme.palette.foreground);
  expect(appTheme.theme.textDim).toBe(appTheme.palette.mutedForeground);
  expect(appTheme.theme.accent).toBe(appTheme.palette.primary);
  expect(appTheme.theme.blue).toBe(appTheme.palette.statusInfo);
  expect(appTheme.theme.green).toBe(appTheme.palette.statusSuccess);
  expect(appTheme.theme.amber).toBe(appTheme.palette.statusWarning);
  expect(appTheme.theme.red).toBe(appTheme.palette.destructive);

  // Type, space, radius and target come from the package's dimensions.
  expect(appTheme.type).toEqual({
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
  });
  expect(appTheme.space).toEqual({
    1: tokens.spacing['space-1'],
    2: tokens.spacing['space-2'],
    3: tokens.spacing['space-3'],
    4: tokens.spacing['space-4'],
    6: tokens.spacing['space-6'],
    8: tokens.spacing['space-8'],
  });
  expect(appTheme.radius).toEqual({
    control: tokens.radius['radius-control'],
    surface: tokens.radius['radius-surface'],
    chrome: tokens.radius['radius-chrome'],
  });
  expect(appTheme.target).toEqual({
    min: tokens.spacing['target-min'],
    comfortable: tokens.spacing['target-comfortable'],
    controlHeight: tokens.spacing['control-height'],
  });

  // Independent oracle: sampled generated values equal the raw package payload,
  // so a misrendering generator cannot pass by agreeing with itself.
  const payload = JSON.parse(readFileSync(PAYLOAD, 'utf-8')) as Record<string, Record<string, any>>;
  expect(tokens.color.background.dark).toBe(payload.color.background.$extensions.dark);
  expect(tokens.color.primary.dark).toBe(payload.color.primary.$extensions.dark);
  expect(tokens.material['glass-control'].dark).toBe(
    normalizeModernColor(String(payload.material['glass-control'].$extensions.dark)),
  );
  expect(tokens.material['glass-chrome'].dark).toBe(
    normalizeModernColor(String(payload.material['glass-chrome'].$extensions.dark)),
  );
  expect(tokens.typography['text-ui']).toBe(remToPx(String(payload.typography['text-ui'].$value)));
  expect(tokens.spacing['space-4']).toBe(remToPx(String(payload.spacing['space-4'].$value)));
  expect(tokens.radius['radius-control']).toBe(remToPx(String(payload.radius['radius-control'].$value)));
  expect(tokens.spacing['target-comfortable']).toBe(remToPx(String(payload.spacing['target-comfortable'].$value)));
});

// spec: UNDERSTORY-DESIGN-R001.2
it('drift_check_fails_on_a_tampered_theme', () => {
  // A clean tree passes.
  expect(runCheck().status).toBe(0);

  const dir = mkdtempSync(join(tmpdir(), 'understory-tokens-'));
  try {
    // A hand-edited module fails, naming the drifted file.
    const tampered = join(dir, 'tokens.generated.ts');
    copyFileSync(GENERATED, tampered);
    const content = readFileSync(tampered, 'utf-8');
    expect(content).toContain('#121c17');
    writeFileSync(tampered, content.replace('#121c17', '#121c18'));
    const drift = runCheck('--output', tampered);
    expect(drift.status).toBe(1);
    expect(drift.stderr).toContain(tampered);

    // A missing module fails, naming the missing file.
    const missing = join(dir, 'missing.generated.ts');
    const gone = runCheck('--output', missing);
    expect(gone.status).toBe(1);
    expect(gone.stderr).toContain(missing);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }

  // The committed module is untouched and still passes.
  expect(runCheck().status).toBe(0);
});
