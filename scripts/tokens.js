#!/usr/bin/env node
// Generate src/theme/tokens.generated.ts from the installed
// @knuckles-team/arbora-design-tokens package, or check that the committed
// file still matches it.
//
//   node scripts/tokens.js          write the file
//   node scripts/tokens.js --check  compare only
//
// The source is the package's tokens.json payload, installed at the exact
// version package.json pins. Light values are the token `$value`; dark
// values are the `$extensions.dark` override, falling back to light. Only
// the tokens named in ROLES and SCALARS are taken; a missing one is an
// error, never a silent default.
const { createHash } = require('node:crypto');
const { readFile, writeFile } = require('node:fs/promises');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const OUTPUT = path.join(ROOT, 'src/theme/tokens.generated.ts');
const PACKAGE = '@knuckles-team/arbora-design-tokens';

/** App role -> package token path (group.name), for every colour the app uses. */
const ROLES = {
  background: 'color.background',
  foreground: 'color.foreground',
  card: 'color.card',
  cardForeground: 'color.card-foreground',
  popover: 'color.popover',
  popoverForeground: 'color.popover-foreground',
  primary: 'color.primary',
  primaryForeground: 'color.primary-foreground',
  secondary: 'color.secondary',
  secondaryForeground: 'color.secondary-foreground',
  muted: 'color.muted',
  mutedForeground: 'color.muted-foreground',
  accent: 'color.accent',
  accentForeground: 'color.accent-foreground',
  destructive: 'color.destructive',
  destructiveForeground: 'color.destructive-foreground',
  border: 'color.border',
  input: 'color.input',
  ring: 'color.ring',
  surfaceRaised: 'color.surface-raised',
  textSecondary: 'color.text-secondary',
  glassChrome: 'material.glass-chrome',
  glassControl: 'material.glass-control',
  glassLine: 'color.glass-line',
  glassEdge: 'color.glass-edge',
  buttonNeutral: 'material.button-neutral',
  buttonNeutralHover: 'material.button-neutral-hover',
  buttonNeutralActive: 'material.button-neutral-active',
  buttonNeutralForeground: 'material.button-neutral-foreground',
  buttonPrimary: 'material.button-primary',
  buttonPrimaryHover: 'material.button-primary-hover',
  statusInfo: 'color.status-info',
  statusInfoSurface: 'color.status-info-surface',
  statusWarning: 'color.status-warning',
  statusWarningSurface: 'color.status-warning-surface',
  statusSuccess: 'color.status-success',
  statusSuccessSurface: 'color.status-success-surface',
  statusDangerSurface: 'color.status-danger-surface',
};

/** Theme-independent scales as package token paths. rem values become dp at 16 per rem. */
const SCALARS = {
  text: [
    'typography.text-meta',
    'typography.text-ui',
    'typography.text-body',
    'typography.text-title',
    'typography.text-heading',
    'typography.text-display',
  ],
  leading: [
    'typography.text-meta-leading',
    'typography.text-ui-leading',
    'typography.text-body-leading',
    'typography.text-title-leading',
    'typography.text-heading-leading',
    'typography.text-display-leading',
  ],
  space: ['spacing.space-1', 'spacing.space-2', 'spacing.space-3', 'spacing.space-4', 'spacing.space-6', 'spacing.space-8'],
  radius: ['radius.radius-control', 'radius.radius-surface', 'radius.radius-chrome'],
  target: [
    'spacing.target-min',
    'spacing.target-comfortable',
    'spacing.control-height',
    'spacing.record-height',
    'spacing.panel-padding',
  ],
  motion: ['motion.motion-fast', 'motion.motion-context', 'motion.motion-panel', 'motion.motion-exit'],
  ease: ['motion.motion-ease', 'motion.motion-ease-enter', 'motion.motion-ease-exit'],
  elevation: ['shadow.elevation-0', 'shadow.elevation-1', 'shadow.elevation-2', 'shadow.elevation-3'],
};

class TokenError extends Error {
  constructor(code, message) {
    super(`${code}: ${message}`);
    this.code = code;
  }
}

/** The token at a `group.name` path in the DTCG payload. */
function pick(payload, name) {
  const [group, token] = name.split('.');
  const set = payload[group];
  if (!set || !(token in set)) throw new TokenError('TOKENS_MISSING', `the package declares no ${name}`);
  return set[token];
}

/** A package colour as a React Native colour string. */
function rnColor(value) {
  const v = String(value).trim().toLowerCase();
  if (/^#[0-9a-f]{6}$/.test(v)) return v;
  const m = v.match(/^rgb\(\s*(\d+)\s+(\d+)\s+(\d+)\s*\/\s*(\d+(?:\.\d+)?)%\s*\)$/);
  if (m) return `rgba(${m[1]}, ${m[2]}, ${m[3]}, ${Number(m[4]) / 100})`;
  throw new TokenError('TOKENS_UNSUPPORTED', `cannot convert colour ${JSON.stringify(value)}`);
}

/** A shadow layer list as a React Native boxShadow string; an empty list is `none`. */
function shadow(name, value) {
  if (!Array.isArray(value)) throw new TokenError('TOKENS_UNSUPPORTED', `cannot convert ${name} ${JSON.stringify(value)}`);
  if (value.length === 0) return 'none';
  return value
    .map((layer) => {
      const parts = layer ? [layer.offsetX, layer.offsetY, layer.blur, layer.color] : null;
      if (layer?.inset || !parts || !parts.every((part) => typeof part === 'string')) {
        throw new TokenError('TOKENS_UNSUPPORTED', `cannot convert ${name} shadow layer`);
      }
      return `${layer.offsetX} ${layer.offsetY} ${layer.blur} ${rnColor(layer.color)}`;
    })
    .join(', ');
}

function remOrMs(name, value) {
  const v = String(value).trim();
  let m = v.match(/^(\d+(?:\.\d+)?)rem$/);
  if (m) return Math.round(Number(m[1]) * 16 * 100) / 100;
  m = v.match(/^(\d+)ms$/);
  if (m) return Number(m[1]);
  throw new TokenError('TOKENS_UNSUPPORTED', `cannot convert ${name} ${JSON.stringify(value)}`);
}

function bezier(name, value) {
  if (!Array.isArray(value) || value.length !== 4 || !value.every((n) => typeof n === 'number' && Number.isFinite(n))) {
    throw new TokenError('TOKENS_UNSUPPORTED', `cannot convert ${name} ${JSON.stringify(value)}`);
  }
  return value;
}

function camel(name) {
  return name.replace(/-([a-z0-9])/g, (_, c) => c.toUpperCase());
}

/** The token name without its group: `typography.text-meta` -> `text-meta`. */
const bare = (name) => name.slice(name.indexOf('.') + 1);

/** The token object the app consumes. */
function deriveTokens(payload) {
  const colors = (scheme) =>
    Object.fromEntries(
      Object.entries(ROLES).map(([role, name]) => {
        const token = pick(payload, name);
        const dark = token.$extensions?.dark;
        const value = scheme === 'dark' && dark !== undefined ? dark : token.$value;
        return [role, rnColor(value)];
      }),
    );
  const key = (name) => camel(bare(name).replace(/^(text-|space-|radius-|target-|motion-)?/, ''));
  const scale = (names) => Object.fromEntries(names.map((name) => [key(name), remOrMs(name, pick(payload, name).$value)]));
  return {
    light: colors('light'),
    dark: colors('dark'),
    text: scale(SCALARS.text),
    leading: Object.fromEntries(
      SCALARS.leading.map((name) => [bare(name).replace(/^text-|-leading$/g, ''), remOrMs(name, pick(payload, name).$value)]),
    ),
    space: scale(SCALARS.space),
    radius: scale(SCALARS.radius),
    target: scale(SCALARS.target),
    motion: scale(SCALARS.motion),
    elevation: SCALARS.elevation.map((name) => shadow(name, pick(payload, name).$value)),
    ease: Object.fromEntries(
      SCALARS.ease.map((name) => [camel(bare(name).replace(/^motion-ease-?/, '') || 'standard'), bezier(name, pick(payload, name).$value)]),
    ),
  };
}

function render(payload) {
  const digest = createHash('sha256').update(payload.raw).digest('hex');
  const tokens = deriveTokens(payload.tokens);
  return [
    '// Generated by scripts/tokens.js from the @knuckles-team/arbora-design-tokens package payload. Do not edit.',
    '// Regenerate: npm run tokens',
    `export const tokensSourceSha256 = '${digest}';`,
    '',
    `export const tokens = ${JSON.stringify(tokens, null, 2).replace(/"([A-Za-z0-9]+)":/g, '$1:').replace(/"/g, "'")} as const;`,
    '',
  ].join('\n');
}

/** Read one payload file; the raw text feeds the digest, the parse feeds the theme. */
async function readPayloadFile(file) {
  try {
    const raw = await readFile(file, 'utf8');
    return { raw, tokens: JSON.parse(raw) };
  } catch (error) {
    throw new TokenError('TOKENS_SOURCE_UNREADABLE', `${file}: ${error.message}`);
  }
}

async function readPayload() {
  let file;
  try {
    file = require.resolve(`${PACKAGE}/json`);
  } catch {
    throw new TokenError('TOKENS_SOURCE_UNREADABLE', `${PACKAGE} is not installed: run npm ci`);
  }
  return readPayloadFile(file);
}

async function main(argv, io = { readPayload, readFile, writeFile, log: console.log }) {
  if (argv.some((arg) => arg !== '--check')) {
    throw new Error('usage: node scripts/tokens.js [--check]');
  }
  const check = argv.includes('--check');
  const payload = await io.readPayload();
  const next = render(payload);
  if (check) {
    const current = await io.readFile(OUTPUT, 'utf8');
    if (current !== next) {
      throw new TokenError('TOKENS_DRIFT', 'src/theme/tokens.generated.ts differs from the installed token package; run npm run tokens');
    }
    io.log('tokens: OK, the generated file matches the installed token package');
    return;
  }
  await io.writeFile(OUTPUT, next);
  io.log(`tokens: wrote ${path.relative(ROOT, OUTPUT)}`);
}

module.exports = { OUTPUT, PACKAGE, ROLES, SCALARS, TokenError, deriveTokens, render, readPayload, readPayloadFile, main };

if (require.main === module) {
  main(process.argv.slice(2)).catch((error) => {
    console.error(error.message);
    process.exit(1);
  });
}
