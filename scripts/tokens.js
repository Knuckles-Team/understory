#!/usr/bin/env node
// Generate src/theme/tokens.generated.ts from overstory's stylesheet, or check
// that the committed file still matches it.
//
//   node scripts/tokens.js --source <path-or-https-url>          write the file
//   node scripts/tokens.js --source <path-or-https-url> --check  compare only
//
// The source is overstory's src/index.css. Light values come from `:root`;
// dark values are `:root` overlaid with `.dark`. Only the tokens named in ROLES
// and SCALARS are taken; a missing one is an error, never a silent default.
const { createHash } = require('node:crypto');
const { readFile, writeFile } = require('node:fs/promises');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const OUTPUT = path.join(ROOT, 'src/theme/tokens.generated.ts');
const DEFAULT_SOURCE = 'https://raw.githubusercontent.com/Knuckles-Team/overstory/main/src/index.css';

/** App role -> stylesheet custom property, for every colour the app uses. */
const ROLES = {
  background: '--background',
  foreground: '--foreground',
  card: '--card',
  cardForeground: '--card-foreground',
  popover: '--popover',
  popoverForeground: '--popover-foreground',
  primary: '--primary',
  primaryForeground: '--primary-foreground',
  secondary: '--secondary',
  secondaryForeground: '--secondary-foreground',
  muted: '--muted',
  mutedForeground: '--muted-foreground',
  accent: '--accent',
  accentForeground: '--accent-foreground',
  destructive: '--destructive',
  destructiveForeground: '--destructive-foreground',
  border: '--border',
  input: '--input',
  ring: '--ring',
  surfaceRaised: '--surface-raised',
  textSecondary: '--text-secondary',
  glassChrome: '--glass-chrome',
  glassControl: '--glass-control',
  glassLine: '--glass-line',
  glassEdge: '--glass-edge',
  buttonNeutral: '--button-neutral',
  buttonNeutralHover: '--button-neutral-hover',
  buttonNeutralActive: '--button-neutral-active',
  buttonNeutralForeground: '--button-neutral-foreground',
  buttonPrimary: '--button-primary',
  buttonPrimaryHover: '--button-primary-hover',
  statusInfo: '--status-info',
  statusInfoSurface: '--status-info-surface',
  statusWarning: '--status-warning',
  statusWarningSurface: '--status-warning-surface',
  statusSuccess: '--status-success',
  statusSuccessSurface: '--status-success-surface',
  statusDangerSurface: '--status-danger-surface',
};

/** Theme-independent scales, read from `:root`. rem values become dp at 16 per rem. */
const SCALARS = {
  text: ['--text-meta', '--text-ui', '--text-body', '--text-title', '--text-heading', '--text-display'],
  leading: [
    '--text-meta-leading',
    '--text-ui-leading',
    '--text-body-leading',
    '--text-title-leading',
    '--text-heading-leading',
    '--text-display-leading',
  ],
  space: ['--space-1', '--space-2', '--space-3', '--space-4', '--space-6', '--space-8'],
  radius: ['--radius-control', '--radius-surface', '--radius-chrome'],
  target: ['--target-min', '--target-comfortable', '--control-height', '--record-height', '--panel-padding'],
  motion: ['--motion-fast', '--motion-context', '--motion-panel', '--motion-exit'],
  ease: ['--motion-ease', '--motion-ease-enter', '--motion-ease-exit'],
  elevation: ['--elevation-0', '--elevation-1', '--elevation-2', '--elevation-3'],
};

class TokenError extends Error {
  constructor(code, message) {
    super(`${code}: ${message}`);
    this.code = code;
  }
}

/** The custom properties declared directly in the first block whose selector is exactly `selector`. */
function block(css, selector) {
  const clean = css.replace(/\/\*[\s\S]*?\*\//g, '');
  const re = new RegExp(`(^|[}\\s])${selector.replace('.', '\\.')}\\s*\\{([^}]*)\\}`, 'm');
  const match = clean.match(re);
  if (!match) throw new TokenError('TOKENS_MISSING', `no "${selector}" block in the source`);
  const out = {};
  for (const decl of match[2].split(';')) {
    const m = decl.match(/^\s*(--[a-z0-9-]+)\s*:\s*([^]*?)\s*$/i);
    if (m) out[m[1]] = m[2];
  }
  return out;
}

/** A stylesheet colour as a React Native colour string. */
function rnColor(value) {
  const v = value.trim().toLowerCase();
  if (/^#[0-9a-f]{6}$/.test(v)) return v;
  const m = v.match(/^rgb\(\s*(\d+)\s+(\d+)\s+(\d+)\s*\/\s*(\d+(?:\.\d+)?)%\s*\)$/);
  if (m) return `rgba(${m[1]}, ${m[2]}, ${m[3]}, ${Number(m[4]) / 100})`;
  throw new TokenError('TOKENS_UNSUPPORTED', `cannot convert colour "${value}"`);
}

/** A box-shadow list with each colour converted; `none` stays `none`. */
function shadow(value) {
  return value.trim().replace(/rgb\([^)]*\)/g, (c) => rnColor(c));
}

function remOrMs(name, value) {
  const v = value.trim();
  let m = v.match(/^(\d+(?:\.\d+)?)rem$/);
  if (m) return Math.round(Number(m[1]) * 16 * 100) / 100;
  m = v.match(/^(\d+)ms$/);
  if (m) return Number(m[1]);
  throw new TokenError('TOKENS_UNSUPPORTED', `cannot convert ${name} "${value}"`);
}

function bezier(name, value) {
  const m = value.match(/^cubic-bezier\(\s*([^)]*)\)$/);
  if (!m) throw new TokenError('TOKENS_UNSUPPORTED', `cannot convert ${name} "${value}"`);
  return m[1].split(',').map((n) => Number(n.trim()));
}

function camel(name) {
  return name.replace(/-([a-z0-9])/g, (_, c) => c.toUpperCase());
}

function pick(set, name) {
  if (!(name in set)) throw new TokenError('TOKENS_MISSING', `the source declares no ${name}`);
  return set[name];
}

/** The token object the app consumes. */
function deriveTokens(css) {
  const light = block(css, ':root');
  const dark = { ...light, ...block(css, '.dark') };
  const colors = (set) => Object.fromEntries(Object.entries(ROLES).map(([role, name]) => [role, rnColor(pick(set, name))]));
  const key = (n) => camel(n.replace(/^--(text-|space-|radius-|target-|motion-)?/, ''));
  const scale = (names) => Object.fromEntries(names.map((n) => [key(n), remOrMs(n, pick(light, n))]));
  return {
    light: colors(light),
    dark: colors(dark),
    text: scale(SCALARS.text),
    leading: Object.fromEntries(SCALARS.leading.map((n) => [n.replace(/^--text-|-leading$/g, ''), remOrMs(n, pick(light, n))])),
    space: scale(SCALARS.space),
    radius: scale(SCALARS.radius),
    target: scale(SCALARS.target),
    motion: scale(SCALARS.motion),
    elevation: SCALARS.elevation.map((n) => shadow(pick(light, n))),
    ease: Object.fromEntries(SCALARS.ease.map((n) => [camel(n.replace(/^--motion-ease-?/, '') || 'standard'), bezier(n, pick(light, n))])),
  };
}

function render(css) {
  const digest = createHash('sha256').update(css).digest('hex');
  const tokens = deriveTokens(css);
  return [
    '// Generated by scripts/tokens.js from overstory src/index.css. Do not edit.',
    '// Regenerate: npm run tokens -- --source <overstory src/index.css>',
    `export const tokensSourceSha256 = '${digest}';`,
    '',
    `export const tokens = ${JSON.stringify(tokens, null, 2).replace(/"([A-Za-z0-9]+)":/g, '$1:').replace(/"/g, "'")} as const;`,
    '',
  ].join('\n');
}

async function readSource(source, fetchImpl = globalThis.fetch) {
  try {
    if (/^https:\/\//.test(source)) {
      const res = await fetchImpl(source);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return await res.text();
    }
    return await readFile(source, 'utf8');
  } catch (error) {
    throw new TokenError('TOKENS_SOURCE_UNREADABLE', `${source}: ${error.message}`);
  }
}

async function main(argv, io = { readSource, readFile, writeFile, log: console.log }) {
  const check = argv.includes('--check');
  const i = argv.indexOf('--source');
  const source = i >= 0 ? argv[i + 1] : DEFAULT_SOURCE;
  const css = await io.readSource(source);
  const next = render(css);
  if (check) {
    const current = await io.readFile(OUTPUT, 'utf8');
    if (current !== next) {
      throw new TokenError('TOKENS_DRIFT', 'src/theme/tokens.generated.ts differs from the source; run npm run tokens');
    }
    io.log('tokens: OK, the generated file matches the source');
    return;
  }
  await io.writeFile(OUTPUT, next);
  io.log(`tokens: wrote ${path.relative(ROOT, OUTPUT)}`);
}

module.exports = { OUTPUT, DEFAULT_SOURCE, ROLES, SCALARS, TokenError, block, rnColor, deriveTokens, render, readSource, main };

if (require.main === module) {
  main(process.argv.slice(2)).catch((error) => {
    console.error(error.message);
    process.exit(1);
  });
}
