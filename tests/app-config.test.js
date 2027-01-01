const appConfig = require('../app.config');

const base = { name: 'Understory', slug: 'understory', plugins: ['expo-router'] };

describe('build-time deployment', () => {
  // spec: UNDERSTORY-ACCESS-R001.1
  test('places the deployment from the build environment into extra.understory', () => {
    const config = appConfig.buildConfig(base, {
      UNDERSTORY_ARBORA_URL: 'https://door.example.org',
      UNDERSTORY_OIDC_ISSUER: 'https://id.example.org/realms/test',
    });
    expect(config.extra.understory).toEqual({
      arboraUrl: 'https://door.example.org',
      oidcIssuer: 'https://id.example.org/realms/test',
      oidcClientId: 'arbora-native-mcp',
      oidcRedirectUri: 'http://127.0.0.1:19876/mcp/oauth/callback',
      oidcScopes: ['openid', 'profile', 'email', 'offline_access', 'agent-services', 'mcp-fleet', 'roles'],
    });
  });

  // spec: UNDERSTORY-ACCESS-R001.1
  test('leaves the door and issuer empty when the build supplies none', () => {
    const config = appConfig.buildConfig(base, {});
    expect(config.extra.understory.arboraUrl).toBe('');
    expect(config.extra.understory.oidcIssuer).toBe('');
  });

  // spec: UNDERSTORY-ACCESS-R001.1
  test('hands the TLS settings to the trust plugin and keeps the declared plugins', () => {
    const config = appConfig.buildConfig(base, { UNDERSTORY_TLS_CA_FILE: 'ca.pem', UNDERSTORY_TLS_DOMAINS: 'example.org', UNDERSTORY_CITY: 'on' });
    expect(config.plugins).toEqual([
      'expo-router',
      ['./plugins/with-tls-trust', { caFile: 'ca.pem', domains: 'example.org' }],
      './plugins/with-city',
    ]);
  });

  // spec: UNDERSTORY-SURFACES-R008.1
  test('a build carries the city only when it is told to', () => {
    const plain = appConfig.buildConfig(base, {});
    expect([plain.extra.city, plain.plugins.includes('./plugins/with-city')]).toEqual([false, false]);
    const withCity = appConfig.buildConfig(base, { UNDERSTORY_CITY: 'on' });
    expect([withCity.extra.city, withCity.plugins.includes('./plugins/with-city')]).toEqual([true, true]);
  });
});
