import type { Deployment } from '../config';
import { originOf, type OidcEndpoints } from './discovery';
import { parseQuery, type PkcePair } from './pkce';

/**
 * The authorization-code request and its callback (UNDERSTORY-ACCESS-R002).
 * Pure functions, so the sign-in view holds only presentation.
 */

export function buildAuthorizationUrl(authorizationEndpoint: string, deployment: Deployment, pkce: PkcePair): string {
  const qs = [
    `client_id=${encodeURIComponent(deployment.oidcClientId)}`,
    'response_type=code',
    `scope=${encodeURIComponent(deployment.oidcScopes.join(' '))}`,
    `redirect_uri=${encodeURIComponent(deployment.oidcRedirectUri)}`,
    `state=${encodeURIComponent(pkce.state)}`,
    `code_challenge=${encodeURIComponent(pkce.challenge)}`,
    'code_challenge_method=S256',
  ].join('&');
  const separator = authorizationEndpoint.includes('?') ? '&' : '?';
  return `${authorizationEndpoint}${separator}${qs}`;
}

export type NavigationVerdict = 'callback' | 'allow' | 'block';

/**
 * The sign-in view loads only the identity provider. The redirect URI is
 * intercepted and never loaded; every other origin is blocked.
 */
export function classifyNavigation(url: string, deployment: Deployment, endpoints: OidcEndpoints): NavigationVerdict {
  if (url.startsWith(deployment.oidcRedirectUri)) return 'callback';
  const origin = originOf(url);
  if (!origin) return 'block';
  const allowed = new Set([originOf(endpoints.issuer), originOf(endpoints.authorizationEndpoint)]);
  return allowed.has(origin) ? 'allow' : 'block';
}

export type CallbackRefusal = 'IDP_ERROR' | 'STATE_MISMATCH' | 'CODE_MISSING';

export type CallbackResult =
  | { ok: true; code: string }
  | { ok: false; refusal: CallbackRefusal; message: string };

export function validateCallback(url: string, pkce: PkcePair | null): CallbackResult {
  const query = parseQuery(url);
  if (query.error) {
    return { ok: false, refusal: 'IDP_ERROR', message: query.error_description || query.error };
  }
  if (!pkce || query.state !== pkce.state) {
    return { ok: false, refusal: 'STATE_MISMATCH', message: 'The sign-in callback failed validation. Please try again.' };
  }
  if (!query.code) {
    return { ok: false, refusal: 'CODE_MISSING', message: 'The sign-in callback carried no authorization code.' };
  }
  return { ok: true, code: query.code };
}
