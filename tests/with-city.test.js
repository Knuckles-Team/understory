const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { writeCity } = require('../plugins/with-city');

describe('city plugin', () => {
  // spec: UNDERSTORY-SURFACES-R008.1
  test('puts the page and the checked assets into the app', () => {
    const target = fs.mkdtempSync(path.join(os.tmpdir(), 'city-'));
    fs.writeFileSync(path.join(target, 'old.txt'), 'of an earlier version');
    const run = jest.fn();
    writeCity(path.resolve(__dirname, '..'), target, run);
    expect(fs.existsSync(path.join(target, 'embed', 'index.html'))).toBe(true);
    expect(fs.existsSync(path.join(target, 'old.txt'))).toBe(false);
    // The package's own command fetches the kit and refuses a wrong file.
    const [, words] = run.mock.calls[0];
    expect(words[0]).toMatch(/fetch-kit\.js$/);
    expect(words.slice(1)).toEqual(['--out', path.join(target, 'kit')]);
    fs.rmSync(target, { recursive: true });
  });

  // spec: UNDERSTORY-SURFACES-R008.1
  test('a kit that fails its check stops the build', () => {
    const target = fs.mkdtempSync(path.join(os.tmpdir(), 'city-'));
    expect(() => writeCity(path.resolve(__dirname, '..'), target, () => { throw new Error('digest'); })).toThrow('digest');
    fs.rmSync(target, { recursive: true });
  });
});
