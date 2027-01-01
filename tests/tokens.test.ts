type Tokens = typeof import('@/src/lib/auth/tokens');

const ISSUER = 'https://id.example.org/realms/test';
const TOKEN_URL = `${ISSUER}/protocol/token`;
const T0 = 1_800_000_000_000;

interface TokenReply {
  status: number;
  body: Record<string, unknown>;
}

function installFetch(replies: TokenReply[]): { forms: URLSearchParams[] } {
  const forms: URLSearchParams[] = [];
  jest.spyOn(globalThis, 'fetch').mockImplementation((async (url: string, init?: RequestInit) => {
    if (url.endsWith('/.well-known/openid-configuration')) {
      return {
        ok: true,
        status: 200,
        json: async () => ({ issuer: ISSUER, authorization_endpoint: `${ISSUER}/auth`, token_endpoint: TOKEN_URL }),
      };
    }
    if (url !== TOKEN_URL) throw new Error(`unexpected URL ${url}`);
    forms.push(new URLSearchParams(String(init?.body)));
    const reply = replies.shift();
    if (!reply) throw new Error('no reply queued');
    return { ok: reply.status < 300, status: reply.status, json: async () => reply.body };
  }) as unknown as typeof fetch);
  return { forms };
}

async function load(): Promise<Tokens> {
  return jest.requireActual<Tokens>('@/src/lib/auth/tokens');
}

async function secureItems(): Promise<Map<string, string>> {
  const store = jest.requireMock<{ __items: Map<string, string> }>('expo-secure-store');
  return store.__items;
}

beforeEach(() => {
  jest.resetModules();
  jest.useFakeTimers({ now: T0 });
});

afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

describe('code exchange', () => {
  // spec: UNDERSTORY-ACCESS-R002.5
  test('exchanges the code with the verifier and keeps the tokens in secure storage', async () => {
    const { forms } = installFetch([{ status: 200, body: { access_token: 'at-1', refresh_token: 'rt-1', expires_in: 300 } }]);
    const tokens = await load();
    const stored = await tokens.exchangeCode('code-1', 'verifier-1');
    expect(Object.fromEntries(forms[0] as URLSearchParams)).toEqual({
      grant_type: 'authorization_code',
      client_id: 'arbora-native-mcp',
      code: 'code-1',
      redirect_uri: 'http://127.0.0.1:19876/mcp/oauth/callback',
      code_verifier: 'verifier-1',
    });
    expect(stored.expiresAt).toBe(T0 + 300_000 - 10_000);
    expect(JSON.parse((await secureItems()).get('understory.tokens.v1') as string).accessToken).toBe('at-1');
  });

  // spec: UNDERSTORY-ACCESS-R002.5
  test('raises the provider error code when the exchange is refused', async () => {
    installFetch([{ status: 400, body: { error: 'invalid_grant', error_description: 'Code not valid' } }]);
    await expect((await load()).exchangeCode('code-1', 'verifier-1')).rejects.toMatchObject({ code: 'invalid_grant', message: 'Code not valid' });
    expect((await secureItems()).size).toBe(0);
  });

  // spec: UNDERSTORY-ACCESS-R002.6
  test('writes no auth material to the device log', async () => {
    const spies = (['log', 'info', 'warn', 'error', 'debug'] as const).map((level) => jest.spyOn(console, level));
    installFetch([
      { status: 200, body: { access_token: 'at-1', refresh_token: 'rt-1', expires_in: 300 } },
      { status: 400, body: { error: 'invalid_grant' } },
    ]);
    const tokens = await load();
    await tokens.exchangeCode('code-1', 'verifier-1');
    await tokens.getFreshAccessToken(true);
    const pkce = jest.requireActual<typeof import('@/src/lib/auth/pkce')>('@/src/lib/auth/pkce');
    await pkce.createPkcePair();
    for (const spy of spies) expect(spy).not.toHaveBeenCalled();
  });
});

describe('token lifecycle', () => {
  async function signedIn(tokens: Tokens, expiresIn: number): Promise<void> {
    await tokens.saveTokens({ accessToken: 'at-1', refreshToken: 'rt-1', expiresAt: T0 + expiresIn, scope: null, claims: {} });
  }

  // spec: UNDERSTORY-ACCESS-R003.1
  test('hands out the stored token while more than 60 seconds remain', async () => {
    const { forms } = installFetch([]);
    const tokens = await load();
    await signedIn(tokens, 61_000);
    await expect(tokens.getFreshAccessToken()).resolves.toBe('at-1');
    expect(forms).toHaveLength(0);
  });

  // spec: UNDERSTORY-ACCESS-R003.1
  test('refreshes once for concurrent callers near expiry', async () => {
    const { forms } = installFetch([{ status: 200, body: { access_token: 'at-2', refresh_token: 'rt-2', expires_in: 300 } }]);
    const tokens = await load();
    await signedIn(tokens, 30_000);
    const results = await Promise.all([tokens.getFreshAccessToken(), tokens.getFreshAccessToken()]);
    expect(results).toEqual(['at-2', 'at-2']);
    expect(forms).toHaveLength(1);
    expect(forms[0]?.get('grant_type')).toBe('refresh_token');
    expect(forms[0]?.get('refresh_token')).toBe('rt-1');
  });

  // spec: UNDERSTORY-ACCESS-R003.2
  test('signs out when the provider rejects the refresh token', async () => {
    installFetch([{ status: 400, body: { error: 'invalid_grant' } }]);
    const tokens = await load();
    await signedIn(tokens, 30_000);
    const lost = jest.fn();
    tokens.onAuthLost(lost);
    await expect(tokens.getFreshAccessToken()).resolves.toBeNull();
    expect(lost).toHaveBeenCalledTimes(1);
    expect((await secureItems()).size).toBe(0);
  });

  // spec: UNDERSTORY-ACCESS-R003.2
  test('keeps a still-valid session through a transient refresh failure', async () => {
    installFetch([{ status: 503, body: {} }]);
    const tokens = await load();
    await signedIn(tokens, 30_000);
    const lost = jest.fn();
    tokens.onAuthLost(lost);
    await expect(tokens.getFreshAccessToken()).resolves.toBe('at-1');
    expect(lost).not.toHaveBeenCalled();
    expect((await secureItems()).size).toBe(1);
  });

  // spec: UNDERSTORY-ACCESS-R003.3
  test('sign-out removes the tokens from secure storage', async () => {
    installFetch([]);
    const tokens = await load();
    await signedIn(tokens, 600_000);
    await tokens.clearTokens();
    expect((await secureItems()).size).toBe(0);
    await expect(tokens.getFreshAccessToken()).resolves.toBeNull();
  });

  // spec: UNDERSTORY-ACCESS-R003.1
  test('a session that nothing can renew ends with its token', async () => {
    const { onAuthLost, saveTokens, getFreshAccessToken, hasSession } = await load();
    const lost = jest.fn();
    const off = onAuthLost(lost);
    await saveTokens({ accessToken: 'at', refreshToken: null, expiresAt: Date.now() + 5_000, scope: null, claims: {} });
    await expect(getFreshAccessToken()).resolves.toBe('at');
    await saveTokens({ accessToken: 'at', refreshToken: null, expiresAt: Date.now() - 1, scope: null, claims: {} });
    await expect(getFreshAccessToken()).resolves.toBeNull();
    expect(lost).toHaveBeenCalledTimes(1);
    await expect(hasSession()).resolves.toBe(false);
    off();
  });
});
