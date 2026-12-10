const { readdirSync, readFileSync, statSync } = require('node:fs');
const path = require('node:path');
const tokensScript = require('../scripts/tokens');

const ROOT = path.resolve(__dirname, '..');

/** A stylesheet that declares every token the generator reads, with `overrides` replacing values. */
function fixtureCss({ omit = [], dark = {} } = {}) {
  const light = {};
  for (const name of Object.values(tokensScript.ROLES)) light[name] = '#102030';
  light['--primary'] = '#04bd88';
  light['--glass-chrome'] = 'rgb(247 248 242 / 82%)';
  for (const name of [...tokensScript.SCALARS.text, ...tokensScript.SCALARS.leading]) light[name] = '1rem';
  light['--text-meta'] = '0.75rem';
  for (const name of [...tokensScript.SCALARS.space, ...tokensScript.SCALARS.radius, ...tokensScript.SCALARS.target]) light[name] = '0.5rem';
  for (const name of tokensScript.SCALARS.motion) light[name] = '150ms';
  for (const name of tokensScript.SCALARS.ease) light[name] = 'cubic-bezier(0.2, 0, 0, 1)';
  for (const name of tokensScript.SCALARS.elevation) light[name] = '0 1px 2px rgb(20 32 26 / 8%)';
  light['--elevation-0'] = 'none';
  for (const name of omit) delete light[name];
  const decls = (set) => Object.entries(set).map(([k, v]) => `  ${k}: ${v};`).join('\n');
  return `/* fixture */\n:root {\n${decls(light)}\n}\n.dark {\n${decls(dark)}\n}\n`;
}

function memoryIo(css, current) {
  const writes = [];
  return {
    writes,
    io: {
      readSource: async () => css,
      readFile: async () => current,
      writeFile: async (file, text) => writes.push([file, text]),
      log: () => undefined,
    },
  };
}

describe('design tokens', () => {
  // spec: UNDERSTORY-DESIGN-R001
  test('derives both colour schemes and the scales from a stylesheet', () => {
    const tokens = tokensScript.deriveTokens(fixtureCss({ dark: { '--primary': '#36d69f' } }));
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
  test('refuses a stylesheet without a required token', async () => {
    expect(() => tokensScript.deriveTokens(fixtureCss({ omit: ['--primary'] }))).toThrow(/TOKENS_MISSING/);
    expect(() => tokensScript.deriveTokens(fixtureCss({ dark: { '--card': 'oklch(0.5 0.1 120)' } }))).toThrow(/TOKENS_UNSUPPORTED/);
    const { io, writes } = memoryIo(fixtureCss({ omit: ['--ring'] }), '');
    await expect(tokensScript.main(['--source', 'fixture.css'], io)).rejects.toMatchObject({ code: 'TOKENS_MISSING' });
    expect(writes).toHaveLength(0);
    await expect(tokensScript.readSource(path.join(ROOT, 'tests', 'no-such-stylesheet.css'))).rejects.toMatchObject({
      code: 'TOKENS_SOURCE_UNREADABLE',
    });
  });

  // spec: UNDERSTORY-DESIGN-R001.2
  test('refuses a generated file that differs from the source', async () => {
    const css = fixtureCss();
    const fresh = tokensScript.render(css);
    await expect(tokensScript.main(['--check'], memoryIo(css, fresh).io)).resolves.toBeUndefined();
    const stale = fresh.replace('#04bd88', '#04bd89');
    await expect(tokensScript.main(['--check'], memoryIo(css, stale).io)).rejects.toMatchObject({ code: 'TOKENS_DRIFT' });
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
