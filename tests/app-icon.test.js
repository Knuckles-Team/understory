const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');

function pngSize(file) {
  const bytes = fs.readFileSync(path.join(root, file));
  expect(bytes.subarray(1, 4).toString()).toBe('PNG');
  return [bytes.readUInt32BE(16), bytes.readUInt32BE(20)];
}

describe('app icon and documentation site', () => {
  // spec: UNDERSTORY-DESIGN-R009
  test('the icon set has the sizes the stores need and the sources exist', () => {
    for (const file of [
      'assets/icon.png',
      'assets/android-icon-foreground.png',
      'assets/android-icon-background.png',
      'assets/android-icon-monochrome.png',
      'assets/splash-icon.png',
    ]) {
      expect(pngSize(file)).toEqual([1024, 1024]);
    }
    expect(pngSize('assets/favicon.png')).toEqual([48, 48]);
    for (const file of ['assets/source/understory-mark.svg', 'assets/source/understory-monochrome.svg']) {
      expect(fs.readFileSync(path.join(root, file), 'utf8')).toContain('<svg');
    }
    const app = JSON.parse(fs.readFileSync(path.join(root, 'app.json'), 'utf8')).expo;
    expect(app.android.adaptiveIcon.backgroundColor).toBe('#eef2ea');
    expect(app.icon).toBe('./assets/icon.png');
  });

  // spec: UNDERSTORY-DESIGN-R010
  test('the documentation site is configured for the shared shell', () => {
    const config = fs.readFileSync(path.join(root, 'mkdocs.yml'), 'utf8');
    expect(config).toContain('INHERIT: .pipeline-theme/templates/mkdocs-theme/base.mkdocs.yml');
    expect(config).toContain('current: understory');
    const workflow = fs.readFileSync(path.join(root, '.github/workflows/pages.yml'), 'utf8');
    expect(workflow).toContain('pages_pipeline.yml@main');
    expect(workflow).toContain('shared_theme_enabled: true');
    expect(fs.readFileSync(path.join(root, 'docs/index.md'), 'utf8')).toMatch(/^# Understory/);
  });
});
