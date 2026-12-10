import { discover, DiscoveryError, originOf } from '@/src/lib/auth/discovery';

const ISSUER = 'https://id.example.org/realms/test';

function fakeFetch(status: number, body: unknown): typeof fetch {
  return (async () => ({ ok: status >= 200 && status < 300, status, json: async () => body })) as unknown as typeof fetch;
}

async function refusal(promise: Promise<unknown>): Promise<string> {
  try {
    await promise;
  } catch (error) {
    if (error instanceof DiscoveryError) return error.code;
    throw error;
  }
  return 'accepted';
}

describe('OIDC discovery', () => {
  // spec: UNDERSTORY-ACCESS-R002.2
  test('reads the endpoints of the configured issuer', async () => {
    const calls: string[] = [];
    const fetchImpl = (async (url: string) => {
      calls.push(url);
      return {
        ok: true,
        status: 200,
        json: async () => ({
          issuer: ISSUER,
          authorization_endpoint: `${ISSUER}/auth`,
          token_endpoint: `${ISSUER}/token`,
        }),
      };
    }) as unknown as typeof fetch;
    await expect(discover(`${ISSUER}/`, fetchImpl)).resolves.toEqual({
      issuer: ISSUER,
      authorizationEndpoint: `${ISSUER}/auth`,
      tokenEndpoint: `${ISSUER}/token`,
    });
    expect(calls).toEqual([`${ISSUER}/.well-known/openid-configuration`]);
  });

  // spec: UNDERSTORY-ACCESS-R002.2
  test('refuses a document that names another issuer', async () => {
    const body = { issuer: 'https://other.example.org', authorization_endpoint: 'https://a', token_endpoint: 'https://t' };
    await expect(refusal(discover(ISSUER, fakeFetch(200, body)))).resolves.toBe('DISCOVERY_ISSUER_MISMATCH');
  });

  // spec: UNDERSTORY-ACCESS-R002.2
  test('refuses an unreachable provider, an error status and cleartext endpoints', async () => {
    const down = (async () => {
      throw new Error('offline');
    }) as unknown as typeof fetch;
    await expect(refusal(discover(ISSUER, down))).resolves.toBe('DISCOVERY_FAILED');
    await expect(refusal(discover(ISSUER, fakeFetch(503, null)))).resolves.toBe('DISCOVERY_FAILED');
    const cleartext = { issuer: ISSUER, authorization_endpoint: 'http://id.example.org/auth', token_endpoint: `${ISSUER}/token` };
    await expect(refusal(discover(ISSUER, fakeFetch(200, cleartext)))).resolves.toBe('DISCOVERY_FAILED');
  });

  // spec: UNDERSTORY-ACCESS-R002.2
  test('reduces a URL to its origin', () => {
    expect(originOf('https://ID.example.org:8443/realms/x?y')).toBe('https://id.example.org:8443');
    expect(originOf('about:blank')).toBe('');
  });
});
