#!/usr/bin/env node
/**
 * @file tokens.js
 * @description Generate the mobile theme module from the design-token package.
 *
 * The canonical source is the `@arbora/design-tokens` package (vendored under
 * `vendor/design-tokens/` until the package is published; see specs/
 * mobile-design-system). This script reads the package's canonical token JSON,
 * takes the groups the mobile theme consumes (color, material, typography,
 * spacing, radius — the package's mobile subset plus the glass chrome
 * materials the app's language renders), resolves the package's token
 * references, normalizes modern colour syntax into the forms React Native
 * parses, converts rem dimensions to px (1rem = 16px) and writes
 * `src/theme/tokens.generated.ts`.
 *
 * Usage:
 *   node scripts/tokens.js generate          rewrite src/theme/tokens.generated.ts
 *   node scripts/tokens.js check [--output P]  fail when the module at P (default:
 *                                     the generated module) drifts from the
 *                                     package payload (also accepts --check)
 *
 * Colours with units outside the mobile subset are never emitted: a dimension
 * that is not in rem (the reading measure, in ch) is skipped, and any token of
 * another type inside a subset group fails the run instead of being guessed.
 */
'use strict';

const { readFileSync, writeFileSync, existsSync, mkdirSync } = require('node:fs');
const { join } = require('node:path');

const ROOT = join(__dirname, '..');
const OUTPUT_PATH = join(ROOT, 'src', 'theme', 'tokens.generated.ts');
const MOBILE_GROUPS = ['color', 'material', 'typography', 'spacing', 'radius'];
const COLOUR_GROUPS = new Set(['color', 'material']);
const REM_PX = 16;

/** Resolve the canonical token JSON through the package's exports map. */
function packageJsonPath() {
  try {
    return require.resolve('@arbora/design-tokens/json');
  } catch {
    // Before `npm ci` has run (or in a bare CI checkout) the installed
    // package is absent; the payload the dependency points at is committed
    // under vendor/design-tokens/, so read it directly.
    const vendored = join(ROOT, 'vendor', 'design-tokens', 'tokens.json');
    if (existsSync(vendored)) return vendored;
    throw new Error(
      'the design-token package is not installed: run `npm ci` (the payload is vendored under vendor/design-tokens/)',
    );
  }
}

function readModel() {
  const model = JSON.parse(readFileSync(packageJsonPath(), 'utf-8'));
  if (model === null || typeof model !== 'object' || Array.isArray(model)) {
    throw new Error('the design-token package payload is not a token object');
  }
  return model;
}

/** Resolve one token value: `{group.name}` references resolve recursively. */
function resolveValue(model, group, name, value, seen) {
  if (typeof value !== 'string' || !value.startsWith('{')) return value;
  const match = /^\{([a-z][a-z0-9-]*)\.([a-z][a-z0-9-]*)\}$/.exec(value);
  if (!match) throw new Error(`token ${group}.${name} has a malformed reference ${value}`);
  const targetGroup = match[1];
  const targetName = match[2];
  const target = model[targetGroup] && model[targetGroup][targetName];
  if (!target) throw new Error(`token ${group}.${name} references missing ${value}`);
  const key = `${targetGroup}.${targetName}`;
  if (seen.has(key)) throw new Error(`token ${group}.${name} reference cycle at ${key}`);
  seen.add(key);
  return resolveValue(model, targetGroup, targetName, target.$value, seen);
}

/**
 * Normalize one colour into a form React Native parses: the package writes
 * modern syntax (`rgb(35 55 44 / 94%)`); React Native reads the comma form
 * (`rgba(35,55,44,0.94)`). Hex values pass through unchanged.
 */
function normalizeColor(value) {
  const modern = /^rgba?\(([0-9]+) ([0-9]+) ([0-9]+)(?: \/ ([0-9]+)%)?\)$/.exec(value);
  if (modern) {
    if (modern[4] === undefined) return `rgb(${modern[1]},${modern[2]},${modern[3]})`;
    const alpha = String(Number(modern[4]) / 100);
    return `rgba(${modern[1]},${modern[2]},${modern[3]},${alpha})`;
  }
  return value;
}

/**
 * Convert one rem dimension to a px number. A dimension outside rem (the
 * reading measure, in ch) is not consumed by the mobile theme and returns
 * null so the caller skips it; the value stays in the package.
 */
function dimensionToPx(group, name, value) {
  if (typeof value !== 'string') throw new Error(`token ${group}.${name} is not a dimension string`);
  const rem = /^([0-9]+(?:\.[0-9]+)?)rem$/.exec(value);
  if (!rem) return null;
  return Number(rem[1]) * REM_PX;
}

function quote(name) {
  return /^[a-z][a-z0-9]*$/.test(name) ? name : `'${name}'`;
}

/** Render the generated TypeScript module from the token model. */
function renderModule(model) {
  const lines = [];
  lines.push('/**');
  lines.push(' * @file tokens.generated.ts');
  lines.push(' * @description Mobile design tokens, generated from the @arbora/design-tokens package.');
  lines.push(' * Do not edit by hand; run `node scripts/tokens.js generate`.');
  lines.push(' * Subset: color, material, typography, spacing, radius — the package');
  lines.push(' * (colour tokens carry the light and dark');
  lines.push(' * theme (references resolved, modern colour syntax normalized for React Native);');
  lines.push(' * rem dimensions are converted to px (1rem = 16px). The reading measure (ch) is not');
  lines.push(' * consumed by the mobile theme and is not emitted.');
  lines.push(' */');
  lines.push('');
  lines.push('/** One colour token: its light value and its dark-theme override. */');
  lines.push('export interface ThemeColor {');
  lines.push('  readonly light: string;');
  lines.push('  readonly dark: string;');
  lines.push('}');
  lines.push('');
  lines.push('/** One mobile design-token group as generated from the package. */');
  lines.push('export interface MobileTokens {');
  lines.push('  readonly color: Readonly<Record<string, ThemeColor>>;');
  lines.push('  readonly material: Readonly<Record<string, ThemeColor>>;');
  lines.push('  readonly typography: Readonly<Record<string, number>>;');
  lines.push('  readonly spacing: Readonly<Record<string, number>>;');
  lines.push('  readonly radius: Readonly<Record<string, number>>;');
  lines.push('}');
  lines.push('');
  lines.push('export const tokens: MobileTokens = {');
  for (const group of MOBILE_GROUPS) {
    const groupTokens = model[group];
    if (!groupTokens || typeof groupTokens !== 'object') {
      throw new Error(`the token package has no ${group} group`);
    }
    lines.push(`  ${group}: {`);
    for (const [name, token] of Object.entries(groupTokens)) {
      const value = resolveValue(model, group, name, token.$value, new Set());
      if (COLOUR_GROUPS.has(group)) {
        // The material group also carries web-chrome render parameters
        // (glass-blur, shell-alpha); they are dimensions, not colours, and
        // the mobile theme does not consume them.
        if (token.$type === 'dimension') continue;
        if (token.$type !== 'color') {
          throw new Error(`token ${group}.${name} has type ${token.$type}; the colour groups consume colours only`);
        }
        if (typeof value !== 'string') throw new Error(`token ${group}.${name} is not a colour value`);
        // A colour without a dark override keeps its light value (DTCG semantics).
        const override = token.$extensions && token.$extensions.dark;
        const dark =
          override === undefined ? value : resolveValue(model, group, name, String(override), new Set());
        lines.push(
          `    ${quote(name)}: { light: '${normalizeColor(value)}', dark: '${normalizeColor(dark)}' },`,
        );
      } else {
        if (token.$type !== 'dimension') {
          throw new Error(`token ${group}.${name} has type ${token.$type}; the mobile theme consumes dimensions only`);
        }
        const px = dimensionToPx(group, name, value);
        if (px === null) continue; // outside the mobile subset (e.g. the ch reading measure)
        lines.push(`    ${quote(name)}: ${px},`);
      }
    }
    lines.push('  },');
  }
  lines.push('};');
  lines.push('');
  return `${lines.join('\n')}`;
}

function render() {
  return renderModule(readModel());
}

function writeOutput() {
  const content = render();
  mkdirSync(join(ROOT, 'src', 'theme'), { recursive: true });
  writeFileSync(OUTPUT_PATH, content);
  console.log(`tokens: wrote ${OUTPUT_PATH}`);
}

function check(target = OUTPUT_PATH) {
  const expected = render();
  if (!existsSync(target)) {
    console.error(`tokens: drift detected: ${target} is missing`);
    return 1;
  }
  const current = readFileSync(target, 'utf-8');
  if (current !== expected) {
    console.error(`tokens: drift detected: ${target} differs from the design-token package`);
    console.error('tokens: run `node scripts/tokens.js generate` and commit the result');
    return 1;
  }
  console.log(`tokens: ${target} matches the design-token package`);
  return 0;
}

function main(argv) {
  const command = argv[0] === '--check' ? 'check' : argv[0];
  if (command === 'generate') {
    writeOutput();
    return 0;
  }
  if (command === 'check') {
    const flagIndex = argv.indexOf('--output');
    if (flagIndex === -1) return check();
    const target = argv[flagIndex + 1];
    if (target === undefined || target.startsWith('--')) {
      console.error('usage: node scripts/tokens.js check --output <path>');
      return 1;
    }
    return check(target);
  }
  console.error('usage: node scripts/tokens.js <generate|check>');
  return 1;
}

process.exitCode = main(process.argv.slice(2));
