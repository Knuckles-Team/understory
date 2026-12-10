import Constants from 'expo-constants';

/**
 * Deployment configuration (UNDERSTORY-ACCESS-R001).
 *
 * A deployment supplies the door URL and the identity provider at build time
 * (`app.config.js`). The app reads them here and refuses to call anything
 * when they are missing or malformed. Nothing about a deployment is committed.
 */

export interface Deployment {
  /** Base URL of the Arbora door (served operations). */
  arboraUrl: string;
  /** OIDC issuer the door trusts. Endpoints come from its discovery document. */
  oidcIssuer: string;
  /** Public PKCE client that Arbora declares. */
  oidcClientId: string;
  /** Loopback redirect that the sign-in view intercepts. */
  oidcRedirectUri: string;
  oidcScopes: string[];
}

export type ConfigErrorCode = 'CONFIG_MISSING' | 'CONFIG_INVALID';

export class ConfigError extends Error {
  constructor(
    readonly code: ConfigErrorCode,
    message: string,
  ) {
    super(message);
    this.name = 'ConfigError';
  }
}

const HTTPS_URL = /^https:\/\/[^\s/?#]+(\/[^\s?#]*)?$/;
const HTTP_URL = /^https?:\/\/[^\s/?#]+(\/[^\s?#]*)?$/;

function text(record: Record<string, unknown>, key: string): string {
  const value = record[key];
  return typeof value === 'string' ? value.trim() : '';
}

/** Validate the build-time block; throws a typed ConfigError. */
export function parseDeployment(raw: unknown): Deployment {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    throw new ConfigError('CONFIG_MISSING', 'This build carries no deployment configuration.');
  }
  const record = raw as Record<string, unknown>;
  const arboraUrl = text(record, 'arboraUrl').replace(/\/+$/, '');
  const oidcIssuer = text(record, 'oidcIssuer').replace(/\/+$/, '');
  const oidcClientId = text(record, 'oidcClientId');
  const oidcRedirectUri = text(record, 'oidcRedirectUri');
  const scopes = Array.isArray(record.oidcScopes)
    ? record.oidcScopes.filter((s): s is string => typeof s === 'string' && s.length > 0)
    : [];

  const missing = [
    ['UNDERSTORY_ARBORA_URL', arboraUrl],
    ['UNDERSTORY_OIDC_ISSUER', oidcIssuer],
    ['UNDERSTORY_OIDC_CLIENT_ID', oidcClientId],
    ['UNDERSTORY_OIDC_REDIRECT_URI', oidcRedirectUri],
  ]
    .filter(([, value]) => !value)
    .map(([name]) => name);
  if (missing.length > 0) {
    throw new ConfigError('CONFIG_MISSING', `This build is missing ${missing.join(', ')}.`);
  }
  if (!HTTPS_URL.test(arboraUrl)) {
    throw new ConfigError('CONFIG_INVALID', 'UNDERSTORY_ARBORA_URL must be an https URL.');
  }
  if (!HTTPS_URL.test(oidcIssuer)) {
    throw new ConfigError('CONFIG_INVALID', 'UNDERSTORY_OIDC_ISSUER must be an https URL.');
  }
  if (!HTTP_URL.test(oidcRedirectUri)) {
    throw new ConfigError('CONFIG_INVALID', 'UNDERSTORY_OIDC_REDIRECT_URI must be an http or https URL.');
  }
  if (!scopes.includes('openid')) {
    throw new ConfigError('CONFIG_INVALID', 'UNDERSTORY_OIDC_SCOPES must include openid.');
  }
  return { arboraUrl, oidcIssuer, oidcClientId, oidcRedirectUri, oidcScopes: scopes };
}

let cached: Deployment | null = null;

/** The deployment of this build; throws ConfigError when it is unusable. */
export function getDeployment(): Deployment {
  if (cached) return cached;
  const extra = Constants.expoConfig?.extra as Record<string, unknown> | undefined;
  cached = parseDeployment(extra?.understory);
  return cached;
}

/** Statuses after which a task will not change again. */
const TERMINAL_STATUSES = new Set([
  'succeeded',
  'success',
  'completed',
  'complete',
  'done',
  'finished',
  'ok',
  'failed',
  'error',
  'cancelled',
  'canceled',
  'rejected',
  'denied',
  'expired',
]);

export function isTerminalStatus(status: unknown): boolean {
  return typeof status === 'string' && TERMINAL_STATUSES.has(status.toLowerCase());
}
