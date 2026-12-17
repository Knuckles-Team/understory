const fs = require('fs');
const path = require('path');

const skillPath = path.resolve(__dirname, '..', 'skills', 'understory-development', 'SKILL.md');

// Internal names, addresses and local paths never belong in a public skill.
const INTERNAL = [
  /\/home\//,
  /\/var\/tmp/,
  /\/Users\//,
  /~\//,
  /\b(\d{1,3}\.){3}\d{1,3}\b/,
  /\b[\w-]+\.(lan|internal|local|home|corp)\b/,
  /homelab/i,
];

function parts() {
  const [, front, body] = fs.readFileSync(skillPath, 'utf8').split(/^---\n/m);
  const meta = {};
  const metadata = {};
  for (const line of front.split('\n')) {
    const nested = /^ {2}(\w+): '?([^']*)'?$/.exec(line);
    const top = /^(\w+):\s*(.*)$/.exec(line);
    if (nested) metadata[nested[1]] = nested[2];
    else if (top) meta[top[1]] = top[2];
  }
  return { meta, metadata, body };
}

describe('development skill', () => {
  // spec: UNDERSTORY-VIDEO-R002
  test('carries valid frontmatter in a folder named after it', () => {
    const { meta, metadata, body } = parts();
    expect(Object.keys(meta).sort()).toEqual(['description', 'license', 'metadata', 'name']);
    expect(meta.name).toBe(path.basename(path.dirname(skillPath)));
    expect(meta.name).toBe('understory-development');
    expect(meta.description.length).toBeGreaterThan(0);
    expect(meta.description.length).toBeLessThan(300);
    expect(meta.license).toBe('MIT');
    expect(Object.keys(metadata).sort()).toEqual(['author', 'version']);
    expect(body.trim().length).toBeGreaterThan(0);
  });

  // spec: UNDERSTORY-VIDEO-R002
  test('names no internal host, address or local path', () => {
    const text = fs.readFileSync(skillPath, 'utf8');
    expect(INTERNAL.filter((pattern) => pattern.test(text)).map(String)).toEqual([]);
  });
});
