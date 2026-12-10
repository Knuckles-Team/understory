import { getDeployment } from '../config';

/**
 * OIDC discovery (UNDERSTORY-ACCESS-R002.2): the authorization and token
 * endpoints come from the issuer's discovery document, never from a
 * provider-specific path.
 */

export interface OidcEndpoints {
  issuer: string;
  authorizationEndpoint: string;
  tokenEndpoint: string;
}

export type DiscoveryErrorCode = 'DISCOVERY_FAILED' | 'DISCOVERY_ISSUER_MISMATCH';

export class DiscoveryError extends Error {
  constructor(
    readonly code: DiscoveryErrorCode,
    message: string,
  ) {
    super(message);
    this.name = 'DiscoveryError';
  }
}

const HTTPS_URL = /^https:\/\/[^\s/?#]+(\/[^\s?#]*)?$/;

function trimSlash(value: string): string {
  return value.replace(/\/+$/, '');
}

export async function discover(issuer: string, fetchImpl: typeof fetch = fetch): Promise<OidcEndpoints> {
  const base = trimSlash(issuer);
  let res: Response;
  try {
    res = await fetchImpl(`${base}/.well-known/openid-configuration`, { headers: { Accept: 'application/json' } });
  } catch (error) {
    throw new DiscoveryError('DISCOVERY_FAILED', `Could not reach the identity provider. ${(error as Error).message}`);
  }
  const json: unknown = res.ok ? await res.json().catch(() => null) : null;
  if (!json || typeof json !== 'object') {
    throw new DiscoveryError('DISCOVERY_FAILED', `The identity provider returned no discovery document (HTTP ${res.status}).`);
  }
  const doc = json as Record<string, unknown>;
  if (typeof doc.issuer !== 'string' || trimSlash(doc.issuer) !== base) {
    throw new DiscoveryError('DISCOVERY_ISSUER_MISMATCH', 'The discovery document names a different issuer.');
  }
  const authorizationEndpoint = doc.authorization_endpoint;
  const tokenEndpoint = doc.token_endpoint;
  if (
    typeof authorizationEndpoint !== 'string' ||
    typeof tokenEndpoint !== 'string' ||
    !HTTPS_URL.test(authorizationEndpoint) ||
    !HTTPS_URL.test(tokenEndpoint)
  ) {
    throw new DiscoveryError('DISCOVERY_FAILED', 'The discovery document lacks https authorization and token endpoints.');
  }
  return { issuer: base, authorizationEndpoint, tokenEndpoint };
}

let pending: Promise<OidcEndpoints> | null = null;

/** Endpoints of the configured issuer, fetched once; a failure is retried on the next call. */
export function getEndpoints(): Promise<OidcEndpoints> {
  if (!pending) {
    pending = discover(getDeployment().oidcIssuer).catch((error: unknown) => {
      pending = null;
      throw error;
    });
  }
  return pending;
}

/** The scheme and host of a URL, or '' when it has none. */
export function originOf(url: string): string {
  const match = /^(https?:\/\/[^/?#]+)/i.exec(url);
  return match ? (match[1] as string).toLowerCase() : '';
}
