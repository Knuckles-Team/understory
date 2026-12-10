import { ConfigError, getDeployment, parseDeployment } from '@/src/lib/config';

const valid = {
  arboraUrl: 'https://door.example.org/',
  oidcIssuer: 'https://id.example.org/realms/test/',
  oidcClientId: 'arbora-native-mcp',
  oidcRedirectUri: 'http://127.0.0.1:19876/mcp/oauth/callback',
  oidcScopes: ['openid', 'offline_access'],
};

function refusal(raw: unknown): ConfigError {
  try {
    parseDeployment(raw);
  } catch (error) {
    if (error instanceof ConfigError) return error;
    throw error;
  }
  throw new Error('parseDeployment accepted the input');
}

describe('deployment configuration', () => {
  // spec: UNDERSTORY-ACCESS-R001.2
  test('accepts a complete deployment and trims trailing slashes', () => {
    expect(parseDeployment(valid)).toEqual({
      ...valid,
      arboraUrl: 'https://door.example.org',
      oidcIssuer: 'https://id.example.org/realms/test',
    });
  });

  // spec: UNDERSTORY-ACCESS-R001.2
  test('refuses a build without the block with CONFIG_MISSING', () => {
    expect(refusal(undefined).code).toBe('CONFIG_MISSING');
  });

  // spec: UNDERSTORY-ACCESS-R001.2
  test('names every missing setting', () => {
    const error = refusal({ ...valid, arboraUrl: '', oidcIssuer: ' ' });
    expect(error.code).toBe('CONFIG_MISSING');
    expect(error.message).toContain('UNDERSTORY_ARBORA_URL');
    expect(error.message).toContain('UNDERSTORY_OIDC_ISSUER');
  });

  // spec: UNDERSTORY-ACCESS-R001.2
  test('refuses a cleartext door or issuer with CONFIG_INVALID', () => {
    expect(refusal({ ...valid, arboraUrl: 'http://door.example.org' }).code).toBe('CONFIG_INVALID');
    expect(refusal({ ...valid, oidcIssuer: 'http://id.example.org' }).code).toBe('CONFIG_INVALID');
  });

  // spec: UNDERSTORY-ACCESS-R001.2
  test('refuses scopes without openid', () => {
    expect(refusal({ ...valid, oidcScopes: ['profile'] }).code).toBe('CONFIG_INVALID');
  });

  // spec: UNDERSTORY-ACCESS-R001.2
  test('reads the block the build placed in the app config', () => {
    expect(getDeployment().arboraUrl).toBe('https://door.example.org');
  });
});
