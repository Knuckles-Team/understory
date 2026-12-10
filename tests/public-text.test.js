const { execFileSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');

function trackedFiles() {
  return execFileSync('git', ['ls-files', '-z'], { cwd: root, encoding: 'utf8' })
    .split('\0')
    .filter((f) => f.length > 0 && fs.existsSync(path.join(root, f)));
}

// Private-network names and addresses that never belong in a public file. Loopback stays allowed:
// the sign-in redirect is the loopback address the native-app OAuth profile prescribes.
const PRIVATE_NAME = /\b[a-z0-9-]+(\.[a-z0-9-]+)*\.(arpa|internal|lan|home|corp|localdomain)\b/i;
const PRIVATE_IP = /\b(10\.\d{1,3}|192\.168|172\.(1[6-9]|2\d|3[01]))\.\d{1,3}\.\d{1,3}\b/;
const HOME_PATH = /(\/home\/[a-z][a-z0-9_-]*\/|\/Users\/[A-Za-z][A-Za-z0-9_-]*\/)/;
const CERT_FILE = /\.(crt|cer|pem|p12|jks|keystore)$/i;

describe('public text', () => {
  // spec: UNDERSTORY-ACCESS-R001.4
  test('tracked files carry no private host, address, home path or certificate', () => {
    const findings = [];
    for (const file of trackedFiles()) {
      if (CERT_FILE.test(file)) findings.push(`${file}: certificate or key file`);
      if (/\.(png|jpg|jpeg|gif|webp|ico)$/i.test(file) || file === 'package-lock.json') continue;
      const text = fs.readFileSync(path.join(root, file), 'utf8');
      for (const [name, pattern] of [
        ['private host', PRIVATE_NAME],
        ['private address', PRIVATE_IP],
        ['home path', HOME_PATH],
      ]) {
        const match = pattern.exec(text);
        if (match && !(file === 'tests/public-text.test.js')) findings.push(`${file}: ${name} ${match[0]}`);
      }
    }
    expect(findings).toEqual([]);
  });
});
