const path = require('path');
const plugin = require('../plugins/with-tls-trust');

// A certificate-shaped fixture built at run time; it is not a real certificate.
const PEM = ['-----BEGIN CERTIFICATE-----', 'TUlJQ2Zha2U=', '-----END CERTIFICATE-----', ''].join('\n');
const KEY_MARKER = ['-----BEGIN', 'PRIVATE KEY-----'].join(' ');

function reader(files) {
  return (file) => {
    if (!(file in files)) throw new Error('ENOENT');
    return files[file];
  };
}

function code(fn) {
  try {
    fn();
  } catch (error) {
    return error.code;
  }
  return 'accepted';
}

describe('build-time TLS trust', () => {
  const root = '/project';
  const caPath = path.resolve(root, 'deploy/ca.pem');

  // spec: UNDERSTORY-ACCESS-R001.3
  test('changes nothing when the build supplies no authority', () => {
    const config = { name: 'x', _internal: { projectRoot: root } };
    expect(plugin.resolveTlsOptions({ caFile: '', domains: '' }, root)).toBeNull();
    expect(plugin(config, { caFile: '', domains: '' })).toBe(config);
  });

  // spec: UNDERSTORY-ACCESS-R001.3
  test('reads the authority and the domain list', () => {
    const resolved = plugin.resolveTlsOptions(
      { caFile: 'deploy/ca.pem', domains: 'Door.Example.org, example.net' },
      root,
      reader({ [caPath]: PEM }),
    );
    expect(resolved).toEqual({ pem: PEM, domains: ['door.example.org', 'example.net'] });
  });

  // spec: UNDERSTORY-ACCESS-R001.3
  test('refuses incomplete or unsafe settings with typed codes', () => {
    const files = reader({ [caPath]: PEM, [path.resolve(root, 'key.pem')]: `${PEM}${KEY_MARKER}\n`, [path.resolve(root, 'x.txt')]: 'x' });
    expect(code(() => plugin.resolveTlsOptions({ domains: 'example.org' }, root, files))).toBe('TLS_CA_MISSING');
    expect(code(() => plugin.resolveTlsOptions({ caFile: 'deploy/ca.pem' }, root, files))).toBe('TLS_DOMAINS_MISSING');
    expect(code(() => plugin.resolveTlsOptions({ caFile: 'deploy/ca.pem', domains: 'not a domain' }, root, files))).toBe('TLS_DOMAIN_INVALID');
    expect(code(() => plugin.resolveTlsOptions({ caFile: 'missing.pem', domains: 'example.org' }, root, files))).toBe('TLS_CA_UNREADABLE');
    expect(code(() => plugin.resolveTlsOptions({ caFile: 'x.txt', domains: 'example.org' }, root, files))).toBe('TLS_CA_NOT_PEM');
    expect(code(() => plugin.resolveTlsOptions({ caFile: 'key.pem', domains: 'example.org' }, root, files))).toBe('TLS_CA_HOLDS_KEY');
  });

  // spec: UNDERSTORY-ACCESS-R001.3
  test('scopes the extra anchor to the supplied domains and keeps cleartext off', () => {
    const xml = plugin.networkSecurityConfigXml(['door.example.org']);
    expect(xml).toContain('cleartextTrafficPermitted="false"');
    expect(xml).toContain('<domain includeSubdomains="true">door.example.org</domain>');
    expect(xml).toContain('<certificates src="system" />');
    expect(xml).toContain('<certificates src="@raw/understory_private_ca" />');
    expect(xml).not.toContain('src="user"');
  });

  // spec: UNDERSTORY-ACCESS-R001.3
  test('writes the resources and points the manifest at them', () => {
    const written = {};
    const io = { mkdirSync: () => undefined, writeFileSync: (file, data) => (written[file] = data) };
    plugin.writeTlsResources('/res', { pem: PEM, domains: ['example.org'] }, io);
    expect(written[path.join('/res', 'raw', 'understory_private_ca')]).toBe(PEM);
    expect(written[path.join('/res', 'xml', 'network_security_config.xml')]).toContain('example.org');
    const manifest = { manifest: { application: [{ $: {} }] } };
    plugin.setNetworkSecurityConfig(manifest);
    expect(manifest.manifest.application[0].$['android:networkSecurityConfig']).toBe('@xml/network_security_config');
    expect(code(() => plugin.setNetworkSecurityConfig({ manifest: {} }))).toBe('TLS_MANIFEST_INVALID');
  });
});
