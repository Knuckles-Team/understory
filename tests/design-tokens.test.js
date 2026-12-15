const { readdirSync, readFileSync, statSync } = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');

describe('design tokens', () => {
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

  // spec: UNDERSTORY-DESIGN-R009
  test('keeps spacing literals out of the screens and components', () => {
    const offenders = [];
    const walk = (dir) => {
      for (const entry of readdirSync(dir)) {
        const full = path.join(dir, entry);
        if (statSync(full).isDirectory()) {
          walk(full);
        } else if (/\.(ts|tsx)$/.test(entry)) {
          const text = readFileSync(full, 'utf8');
          if (/(padding|margin|gap)[A-Za-z]*:\s*-?\d/.test(text)) offenders.push(path.relative(ROOT, full));
        }
      }
    };
    walk(path.join(ROOT, 'src', 'app'));
    walk(path.join(ROOT, 'src', 'components'));
    expect(offenders).toEqual([]);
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
