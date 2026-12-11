const { spawnSync } = require('node:child_process');
const { readdirSync, readFileSync, statSync } = require('node:fs');
const path = require('node:path');
const tokensScript = require('../scripts/tokens');

const ROOT = path.resolve(__dirname, '..');

/** A package payload that declares every token the generator reads, with `overrides` replacing values. */
function fixturePayload({ omit = [], dark = {} } = {}) {
  const payload = {};
  const put = (name, token) => {
    const [group, key] = name.split('.');
    (payload[group] ??= {})[key] = token;
  };
  const color = (value) => ({ $type: 'color', $value: value });
  for (const name of Object.values(tokensScript.ROLES)) put(name, color('#102030'));
  put('color.primary', color('#04bd88'));
  put('material.glass-chrome', color('rgb(247 248 242 / 82%)'));
  for (const name of [...tokensScript.SCALARS.text, ...tokensScript.SCALARS.leading]) put(name, { $type: 'dimension', $value: '1rem' });
  put('typography.text-meta', { $type: 'dimension', $value: '0.75rem' });
  for (const name of [...tokensScript.SCALARS.space, ...tokensScript.SCALARS.radius, ...tokensScript.SCALARS.target]) {
    put(name, { $type: 'dimension', $value: '0.5rem' });
  }
  for (const name of tokensScript.SCALARS.motion) put(name, { $type: 'dimension', $value: '150ms' });
  for (const name of tokensScript.SCALARS.ease) put(name, { $type: 'cubicBezier', $value: [0.2, 0, 0, 1] });
  for (const name of tokensScript.SCALARS.elevation) {
    put(name, { $type: 'shadow', $value: [{ color: 'rgb(20 32 26 / 8%)', offsetX: '0', offsetY: '1px', blur: '2px' }] });
  }
  put('shadow.elevation-0', { $type: 'shadow', $value: [] });
  for (const [name, value] of Object.entries(dark)) {
    const [group, key] = name.split('.');
    put(name, { ...payload[group][key], $extensions: { dark: value } });
  }
  for (const name of omit) {
    const [group, key] = name.split('.');
    delete payload[group][key];
  }
  return payload;
}

function memoryIo(payload, current) {
  const writes = [];
  return {
    writes,
    io: {
      readPayload: async () => payload,
      readFile: async () => current,
      writeFile: async (file, text) => writes.push([file, text]),
      log: () => undefined,
    },
  };
}

describe('design tokens', () => {
  // spec: UNDERSTORY-DESIGN-R001
  test('derives both colour schemes and the scales from the package payload', () => {
    const tokens = tokensScript.deriveTokens(fixturePayload({ dark: { 'color.primary': '#36d69f' } }));
    expect(tokens.light.primary).toBe('#04bd88');
    expect(tokens.dark.primary).toBe('#36d69f');
    expect(tokens.dark.card).toBe('#102030');
    expect(tokens.light.glassChrome).toBe('rgba(247, 248, 242, 0.82)');
    expect(tokens.text.meta).toBe(12);
    expect(tokens.leading.meta).toBe(16);
    expect(tokens.space[1]).toBe(8);
    expect(tokens.motion.fast).toBe(150);
    expect(tokens.ease.standard).toEqual([0.2, 0, 0, 1]);
    expect(tokens.elevation[0]).toBe('none');
    expect(tokens.elevation[1]).toBe('0 1px 2px rgba(20, 32, 26, 0.08)');
    expect(Object.keys(tokens.light)).toHaveLength(Object.keys(tokensScript.ROLES).length);
  });

  // spec: UNDERSTORY-DESIGN-R001.1
  test('refuses a payload without a required token', async () => {
    expect(() => tokensScript.deriveTokens(fixturePayload({ omit: ['color.primary'] }))).toThrow(/TOKENS_MISSING/);
    expect(() => tokensScript.deriveTokens(fixturePayload({ dark: { 'color.card': 'oklch(0.5 0.1 120)' } }))).toThrow(/TOKENS_UNSUPPORTED/);
    const { io, writes } = memoryIo({ raw: '', tokens: fixturePayload({ omit: ['color.ring'] }) }, '');
    await expect(tokensScript.main([], io)).rejects.toMatchObject({ code: 'TOKENS_MISSING' });
    expect(writes).toHaveLength(0);
    await expect(tokensScript.readPayloadFile(path.join(ROOT, 'tests', 'no-such-tokens.json'))).rejects.toMatchObject({
      code: 'TOKENS_SOURCE_UNREADABLE',
    });
  });

  // spec: UNDERSTORY-DESIGN-R001.2
  test('refuses a generated file that differs from the source', async () => {
    const tokens = fixturePayload();
    const payload = { raw: JSON.stringify(tokens), tokens };
    const fresh = tokensScript.render(payload);
    await expect(tokensScript.main(['--check'], memoryIo(payload, fresh).io)).resolves.toBeUndefined();
    const stale = fresh.replace('#04bd88', '#04bd89');
    await expect(tokensScript.main(['--check'], memoryIo(payload, stale).io)).rejects.toMatchObject({ code: 'TOKENS_DRIFT' });
  });

  // spec: UNDERSTORY-DESIGN-R008
  test('consumes the published token package at an exact pin', () => {
    const manifest = JSON.parse(readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
    expect(manifest.devDependencies[tokensScript.PACKAGE]).toBe('0.1.0');
    const script = readFileSync(path.join(ROOT, 'scripts', 'tokens.js'), 'utf8');
    expect(script).not.toMatch(/index\.css|stylesheet|--source/);
    const check = spawnSync(process.execPath, [path.join(ROOT, 'scripts', 'tokens.js'), '--check'], { encoding: 'utf8' });
    expect(check.status).toBe(0);
    expect(check.stdout).toMatch(/tokens: OK/);
  });

  // spec: UNDERSTORY-DESIGN-R006
  test('keeps colour literals inside the theme', () => {
    const offenders = [];
    const walk = (dir) => {
      for (const entry of readdirSync(dir)) {
        const full = path.join(dir, entry);
        if (statSync(full).isDirectory()) {
          if (full !== path.join(ROOT, 'src', 'theme')) walk(full);
        } else if (/\.(ts|tsx|js)$/.test(entry)) {
          const text = readFileSync(full, 'utf8');
          if (/#[0-9a-fA-F]{3,8}\b|rgba?\(/.test(text)) offenders.push(path.relative(ROOT, full));
        }
      }
    };
    walk(path.join(ROOT, 'src'));
    expect(offenders).toEqual([]);
  });

  // spec: UNDERSTORY-DESIGN-R006
  test('gives every tab a line icon and a label', () => {
    const layout = readFileSync(path.join(ROOT, 'src', 'app', '(tabs)', '_layout.tsx'), 'utf8');
    for (const title of ['Runs', 'Approvals', 'Chat', 'Activity', 'City']) expect(layout).toMatch(new RegExp(`title: '${title}', icon: '[a-z-]+'`));
    expect(layout).not.toMatch(/[\u{1F300}-\u{1FAFF}]/u);
  });

  // spec: UNDERSTORY-DESIGN-R007
  test('embeds the typeface and follows orientation and appearance', () => {
    const { expo } = JSON.parse(readFileSync(path.join(ROOT, 'app.json'), 'utf8'));
    expect(expo.orientation).toBe('default');
    expect(expo.userInterfaceStyle).toBe('automatic');
    const fontPlugin = expo.plugins.find((p) => Array.isArray(p) && p[0] === 'expo-font');
    const fonts = fontPlugin[1].fonts;
    for (const weight of ['400Regular', '500Medium', '600SemiBold', '700Bold']) {
      expect(fonts.some((f) => f.endsWith(`_${weight}.ttf`))).toBe(true);
    }
    expect(fonts.some((f) => f.endsWith('/Feather.ttf'))).toBe(true);
    for (const file of fonts) expect(statSync(path.join(ROOT, file)).isFile()).toBe(true);
  });
});
