import * as SecureStore from 'expo-secure-store';
import { getDeployment } from '../config';
import { getEndpoints } from './discovery';
import { decodeIdToken, type IdTokenClaims } from './pkce';

/**
 * Token lifecycle: exchange, refresh, persist in SecureStore, and hand out
 * fresh access tokens to the Arbora client. A transient network failure never
 * signs the user out; only an `invalid_grant` refresh does.
 */

const STORE_KEY = 'understory.tokens.v1';

export interface StoredTokens {
  accessToken: string;
  refreshToken: string | null;
  /** Epoch ms at which the access token is considered expired (with skew). */
  expiresAt: number;
  scope: string | null;
  claims: IdTokenClaims;
}

let cache: StoredTokens | null = null;
let refreshPromise: Promise<StoredTokens> | null = null;

type Listener = () => void;
const listeners = new Set<Listener>();

export function onAuthLost(fn: Listener): () => void {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}

function emitAuthLost(): void {
  for (const fn of [...listeners]) {
    try {
      fn();
    } catch {
      // listener errors must not break auth
    }
  }
}

function formEncode(fields: Record<string, string>): string {
  return Object.entries(fields)
    .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`)
    .join('&');
}

async function postTokenForm(body: string): Promise<Record<string, unknown>> {
  const { tokenEndpoint } = await getEndpoints();
  const res = await fetch(tokenEndpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
      Accept: 'application/json',
    },
    body,
  });
  const json: unknown = await res.json().catch(() => null);
  const record = json && typeof json === 'object' ? (json as Record<string, unknown>) : null;
  if (!res.ok || !record || typeof record.access_token !== 'string') {
    const code = typeof record?.error === 'string' ? record.error : 'TOKEN_ERROR';
    const description =
      typeof record?.error_description === 'string'
        ? record.error_description
        : `Token endpoint failed (HTTP ${res.status}).`;
    const error = new Error(description) as Error & { code?: string };
    error.code = code;
    throw error;
  }
  return record;
}

function buildTokens(json: Record<string, unknown>): StoredTokens {
  const expiresIn = typeof json.expires_in === 'number' ? json.expires_in : 300;
  const claims =
    typeof json.id_token === 'string' ? decodeIdToken(json.id_token) : {};
  return {
    accessToken: json.access_token as string,
    refreshToken: typeof json.refresh_token === 'string' ? json.refresh_token : null,
    // Refresh 10s early so in-flight calls never race expiry.
    expiresAt: Date.now() + Math.max(30, expiresIn) * 1000 - 10_000,
    scope: typeof json.scope === 'string' ? json.scope : null,
    claims,
  };
}

export async function loadTokens(): Promise<StoredTokens | null> {
  if (cache) return cache;
  try {
    const raw = await SecureStore.getItemAsync(STORE_KEY);
    cache = raw ? (JSON.parse(raw) as StoredTokens) : null;
  } catch {
    cache = null;
  }
  return cache;
}

export async function saveTokens(tokens: StoredTokens): Promise<void> {
  cache = tokens;
  await SecureStore.setItemAsync(STORE_KEY, JSON.stringify(tokens));
}

export async function clearTokens(): Promise<void> {
  cache = null;
  try {
    await SecureStore.deleteItemAsync(STORE_KEY);
  } catch {
    // best effort
  }
}

export async function exchangeCode(code: string, verifier: string): Promise<StoredTokens> {
  const deployment = getDeployment();
  const body = formEncode({
    grant_type: 'authorization_code',
    client_id: deployment.oidcClientId,
    code,
    redirect_uri: deployment.oidcRedirectUri,
    code_verifier: verifier,
  });
  const json = await postTokenForm(body);
  const tokens = buildTokens(json);
  await saveTokens(tokens);
  return tokens;
}

async function refreshTokens(): Promise<StoredTokens> {
  const current = await loadTokens();
  if (!current?.refreshToken) {
    throw new Error('No refresh token; sign in again.');
  }
  const body = formEncode({
    grant_type: 'refresh_token',
    client_id: getDeployment().oidcClientId,
    refresh_token: current.refreshToken,
  });
  try {
    const json = await postTokenForm(body);
    const tokens = buildTokens(json);
    await saveTokens(tokens);
    return tokens;
  } catch (error) {
    const code = (error as Error & { code?: string }).code;
    if (code === 'invalid_grant') {
      await clearTokens();
      emitAuthLost();
    }
    throw error;
  }
}

/** End a session that no longer works, so that the person signs in again. */
export async function endSession(): Promise<void> {
  await clearTokens();
  emitAuthLost();
}

/** Whether a session is kept, even one that cannot be renewed right now. */
export async function hasSession(): Promise<boolean> {
  return (await loadTokens()) !== null;
}

/**
 * Return a valid access token, refreshing when close to expiry. `force`
 * ignores the expiry window (used after a 401 from Arbora).
 */
export async function getFreshAccessToken(force = false): Promise<string | null> {
  const current = await loadTokens();
  if (!current) return null;
  if (!force && current.expiresAt - Date.now() > 60_000) return current.accessToken;
  if (!current.refreshToken) {
    // Nothing can renew it: after its end the person signs in again.
    if (!force && current.expiresAt > Date.now()) return current.accessToken;
    await endSession();
    return null;
  }
  if (!refreshPromise) {
    refreshPromise = refreshTokens().finally(() => {
      refreshPromise = null;
    });
  }
  try {
    const fresh = await refreshPromise;
    return fresh.accessToken;
  } catch {
    // Refresh failed. Keep any still-valid access token unless forced.
    const after = await loadTokens();
    if (after && !force && after.expiresAt - Date.now() > 0) return after.accessToken;
    return null;
  }
}
