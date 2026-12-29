// spec: UNDERSTORY-SURFACES-R030.3

// The install page states what the app shows, which phones carry it, how to
// install it and what it reads. Static contract test: it reads the committed
// page and the README it links, never the network.

import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const ROOT = resolve(__dirname, '..');
const read = (p: string) => readFileSync(join(ROOT, p), 'utf8');

const PRIVATE_IPV4 = /\b(?:10(?:\.{1,3}){3}|192\.168(?:\.{1,3}){2}|172\.(?:1[6-9]|2\d|3[01])(?:\.{1,3}){2})\b/;
const MACHINE_HOME = /\/(?:home|Users)\/[^/\s]+/i;
const ENVIRONMENT_DNS = /\b(?:[A-Za-z0-9-]+\.)+(?:arpa|local)\b/i;

describe('the install page', () => {
  // spec: UNDERSTORY-SURFACES-R030.3
  test('the install page is complete and neutral', () => {
    const page = read('docs/open-planet.md');
    const readme = read('README.md');

    // The page holds the four parts.
    for (const part of ['What it shows', 'Which phones', 'How to install', 'What it reads']) {
      expect(page).toContain(part);
    }

    // (1) What it shows: the planet of a linked world, read only.
    expect(page).toMatch(/read\s+only/i);
    expect(page).toMatch(/Nothing can be\s+edited/);

    // (2) Which phones: 6 GB of memory or more, by the check of R030.5.
    expect(page).toMatch(/6\s+GB/);
    expect(page).toContain('UNDERSTORY-SURFACES-R030.5');

    // (3) How to install: one link to the Quick start section of the README.
    const link = page.match(/\]\(([^)\s]+README\.md#quick-start)\)/);
    expect(link).not.toBeNull();
    if (!link) throw new Error('the install link must lead to the README');
    const [relative, anchor] = (link[1] ?? '').split('#');
    expect(readFileSync(resolve(ROOT, 'docs', relative), 'utf8')).toBe(readme);
    const headings = [...readme.matchAll(/^#{2,3}\s+(.+)$/gm)].map((heading) =>
      (heading[1] ?? '').trim().toLowerCase().replace(/\s+/g, '-'),
    );
    expect(headings).toContain(anchor);

    // The page names a store only when a listing exists; there is none.
    expect(page).not.toMatch(/App Store|Google Play|play\.google|apps\.apple|fdroid/i);

    // (4) What it reads: the policy, the edits and the snapshots through
    // the door (R030.4); nothing stays after the screen closes.
    expect(page).toMatch(/policy/);
    expect(page).toMatch(/edits/);
    expect(page).toMatch(/snapshots/);
    expect(page).toMatch(/through\s+the\s+door/);
    expect(page).toContain('UNDERSTORY-SURFACES-R030.4');
    expect(page).toMatch(/Nothing stays after the screen\s+closes/);

    // It asks the person to go back to the game and press the button again.
    expect(page).toMatch(/go back to the game and press the\s+button\s+again/i);

    // The page holds no script, takes no parameter and names no host outside
    // the public project site and the public repository: it holds no absolute
    // address at all, and no private or environment address.
    expect(page).not.toMatch(/<script|javascript:|data:/i);
    expect(page).not.toContain('?');
    expect(page).not.toMatch(/https?:\/\//);
    expect(PRIVATE_IPV4.test(page)).toBe(false);
    expect(MACHINE_HOME.test(page)).toBe(false);
    expect(ENVIRONMENT_DNS.test(page)).toBe(false);
  });
});
