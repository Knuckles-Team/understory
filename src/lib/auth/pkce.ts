import * as Crypto from 'expo-crypto';

/**
 * PKCE helpers plus small, dependency-free base64url / query utilities.
 * React Native's Hermes runtime does not guarantee `btoa`/`atob`/`URL`,
 * so everything here is implemented directly.
 */

// RFC 7636 unreserved charset: base64url alphabet ('-' and '_' replace '+' and '/').
const B64_CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';

export function bytesToBase64Url(bytes: Uint8Array): string {
  let out = '';
  for (let i = 0; i < bytes.length; i += 3) {
    const b0 = bytes[i] as number;
    const b1 = i + 1 < bytes.length ? (bytes[i + 1] as number) : -1;
    const b2 = i + 2 < bytes.length ? (bytes[i + 2] as number) : -1;
    out += B64_CHARS[b0 >> 2];
    out += B64_CHARS[((b0 & 0b11) << 4) | (b1 >= 0 ? b1 >> 4 : 0)];
    if (b1 >= 0) out += B64_CHARS[((b1 & 0b1111) << 2) | (b2 >= 0 ? b2 >> 6 : 0)];
    if (b2 >= 0) out += B64_CHARS[b2 & 0b111111];
  }
  return out; // base64url by construction: no padding, url-safe alphabet
}

export function base64UrlDecode(value: string): Uint8Array {
  const bytes: number[] = [];
  let buffer = 0;
  let bits = 0;
  for (const ch of value) {
    const idx = B64_CHARS.indexOf(ch);
    if (idx < 0) continue; // padding ('=') and any stray char
    buffer = (buffer << 6) | idx;
    bits += 6;
    if (bits >= 8) {
      bits -= 8;
      bytes.push((buffer >> bits) & 0xff);
    }
  }
  return new Uint8Array(bytes);
}

export function utf8Decode(bytes: Uint8Array): string {
  if (typeof TextDecoder !== 'undefined') {
    return new TextDecoder().decode(bytes);
  }
  let s = '';
  for (const b of bytes) s += String.fromCharCode(b);
  return s;
}

export interface PkcePair {
  verifier: string;
  challenge: string;
  state: string;
}

export async function computeChallenge(verifier: string): Promise<string> {
  const digest = await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, verifier, {
    encoding: Crypto.CryptoEncoding.BASE64,
  });
  return digest.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export async function createPkcePair(): Promise<PkcePair> {
  const verifier = bytesToBase64Url(await Crypto.getRandomBytesAsync(32));
  const challenge = await computeChallenge(verifier);
  const state = bytesToBase64Url(await Crypto.getRandomBytesAsync(16));
  return { verifier, challenge, state };
}

export interface IdTokenClaims {
  sub?: string;
  email?: string;
  name?: string;
  preferred_username?: string;
  [key: string]: unknown;
}

/** Decode (not verify) an ID token's claims for display purposes only. */
export function decodeIdToken(idToken: string): IdTokenClaims {
  const part = idToken.split('.')[1];
  if (!part) return {};
  try {
    const parsed: unknown = JSON.parse(utf8Decode(base64UrlDecode(part)));
    return parsed && typeof parsed === 'object' ? (parsed as IdTokenClaims) : {};
  } catch {
    return {};
  }
}

export function parseQuery(url: string): Record<string, string> {
  const query = url.split('?')[1] ?? '';
  const out: Record<string, string> = {};
  for (const pair of query.split('&')) {
    if (!pair) continue;
    const eq = pair.indexOf('=');
    const rawKey = eq >= 0 ? pair.slice(0, eq) : pair;
    const rawValue = eq >= 0 ? pair.slice(eq + 1) : '';
    try {
      out[decodeURIComponent(rawKey)] = decodeURIComponent(rawValue.replace(/\+/g, ' '));
    } catch {
      out[rawKey] = rawValue;
    }
  }
  return out;
}
