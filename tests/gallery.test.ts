import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(__dirname, '..');
const PICTURES = path.join(ROOT, 'docs', 'assets', 'screenshots');
const namesIn = (file: string) => {
  const text = readFileSync(path.join(ROOT, file), 'utf8');
  return new Set([...text.matchAll(/assets\/screenshots\/([\w-]+)\.png/g)].map((found) => found[1]));
};

describe('gallery', () => {
  // spec: UNDERSTORY-SURFACES-R044
  test('shows only the noted pictures', () => {
    const noted = (JSON.parse(readFileSync(path.join(PICTURES, 'manifest.json'), 'utf8')) as { pictures: Record<string, string> }).pictures;
    for (const [name, digest] of Object.entries(noted)) {
      const picture = readFileSync(path.join(PICTURES, `${name}.png`));
      expect([name, createHash('sha256').update(picture).digest('hex')]).toEqual([name, digest]);
    }
    const kept = readdirSync(PICTURES).filter((file) => file.endsWith('.png')).map((file) => file.replace('.png', ''));
    expect(new Set(kept)).toEqual(new Set(Object.keys(noted)));
    expect(namesIn('docs/screenshots.md')).toEqual(new Set(kept));
    const first = namesIn('README.md');
    expect(first.size).toBeGreaterThan(2);
    for (const name of first) expect(kept).toContain(name);
  });
});
