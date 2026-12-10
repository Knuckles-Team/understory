import { base64UrlDecode, bytesToBase64Url, computeChallenge, createPkcePair, decodeIdToken, parseQuery } from '@/src/lib/auth/pkce';

describe('PKCE', () => {
  // spec: UNDERSTORY-ACCESS-R002.1
  test('derives the S256 challenge of the published test vector', async () => {
    await expect(computeChallenge('dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk')).resolves.toBe(
      'E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM',
    );
  });

  // spec: UNDERSTORY-ACCESS-R002.1
  test('creates a 43-character base64url verifier, its challenge and a state', async () => {
    const pair = await createPkcePair();
    expect(pair.verifier).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(pair.state).toMatch(/^[A-Za-z0-9_-]{22}$/);
    await expect(computeChallenge(pair.verifier)).resolves.toBe(pair.challenge);
  });

  // spec: UNDERSTORY-ACCESS-R002.1
  test('encodes and decodes base64url without padding', () => {
    const bytes = new Uint8Array([0, 251, 255, 16, 32]);
    const encoded = bytesToBase64Url(bytes);
    expect(encoded).not.toMatch(/[+/=]/);
    expect(Array.from(base64UrlDecode(encoded))).toEqual(Array.from(bytes));
  });

  // spec: UNDERSTORY-ACCESS-R002.1
  test('reads display claims from an ID token and the callback query', () => {
    const payload = bytesToBase64Url(new TextEncoder().encode(JSON.stringify({ email: 'a@example.org' })));
    expect(decodeIdToken(`h.${payload}.s`).email).toBe('a@example.org');
    expect(decodeIdToken('garbage')).toEqual({});
    expect(parseQuery('http://x/cb?code=a%2Bb&state=s+t')).toEqual({ code: 'a+b', state: 's t' });
  });
});
