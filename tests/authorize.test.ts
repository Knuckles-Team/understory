import { buildAuthorizationUrl, classifyNavigation, validateCallback } from '@/src/lib/auth/authorize';
import { parseDeployment } from '@/src/lib/config';
import { parseQuery } from '@/src/lib/auth/pkce';

const deployment = parseDeployment({
  arboraUrl: 'https://door.example.org',
  oidcIssuer: 'https://id.example.org/realms/test',
  oidcClientId: 'arbora-native-mcp',
  oidcRedirectUri: 'http://127.0.0.1:19876/mcp/oauth/callback',
  oidcScopes: ['openid', 'offline_access'],
});
const endpoints = {
  issuer: 'https://id.example.org/realms/test',
  authorizationEndpoint: 'https://login.example.org/realms/test/auth',
  tokenEndpoint: 'https://id.example.org/realms/test/token',
};
const pkce = { verifier: 'v'.repeat(43), challenge: 'c'.repeat(43), state: 'state-1' };

describe('authorization request', () => {
  // spec: UNDERSTORY-ACCESS-R002.3
  test('asks for an S256 authorization code with the configured client', () => {
    const url = buildAuthorizationUrl(endpoints.authorizationEndpoint, deployment, pkce);
    expect(url.startsWith(`${endpoints.authorizationEndpoint}?`)).toBe(true);
    expect(parseQuery(url)).toEqual({
      client_id: 'arbora-native-mcp',
      response_type: 'code',
      scope: 'openid offline_access',
      redirect_uri: 'http://127.0.0.1:19876/mcp/oauth/callback',
      state: 'state-1',
      code_challenge: pkce.challenge,
      code_challenge_method: 'S256',
    });
  });

  // spec: UNDERSTORY-ACCESS-R002.3
  test('loads only the identity provider and intercepts the redirect', () => {
    expect(classifyNavigation('http://127.0.0.1:19876/mcp/oauth/callback?code=x', deployment, endpoints)).toBe('callback');
    expect(classifyNavigation('https://id.example.org/realms/test/login', deployment, endpoints)).toBe('allow');
    expect(classifyNavigation('https://login.example.org/realms/test/auth?x', deployment, endpoints)).toBe('allow');
    expect(classifyNavigation('https://elsewhere.example.net/', deployment, endpoints)).toBe('block');
    expect(classifyNavigation('intent://x', deployment, endpoints)).toBe('block');
  });
});

describe('authorization callback', () => {
  const redirect = deployment.oidcRedirectUri;

  // spec: UNDERSTORY-ACCESS-R002.4
  test('accepts a code with the matching state', () => {
    expect(validateCallback(`${redirect}?code=abc&state=state-1`, pkce)).toEqual({ ok: true, code: 'abc' });
  });

  // spec: UNDERSTORY-ACCESS-R002.4
  test('refuses a provider error, a foreign state and a missing code', () => {
    expect(validateCallback(`${redirect}?error=access_denied&error_description=Denied`, pkce)).toMatchObject({
      ok: false,
      refusal: 'IDP_ERROR',
      message: 'Denied',
    });
    expect(validateCallback(`${redirect}?code=abc&state=other`, pkce)).toMatchObject({ ok: false, refusal: 'STATE_MISMATCH' });
    expect(validateCallback(`${redirect}?code=abc&state=state-1`, null)).toMatchObject({ ok: false, refusal: 'STATE_MISMATCH' });
    expect(validateCallback(`${redirect}?state=state-1`, pkce)).toMatchObject({ ok: false, refusal: 'CODE_MISSING' });
  });
});
