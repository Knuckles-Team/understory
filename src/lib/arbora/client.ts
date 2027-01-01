import * as Crypto from 'expo-crypto';
import { getFreshAccessToken, hasSession } from '../auth/tokens';
import { getArboraBase } from '../settings';

/**
 * The one door: every call goes to Arbora's served-operations REST API.
 * The served-operation contract: POST /api/v1/ops/<opId>, the
 * {ok, result} / {ok:false, error} envelope, X-Request-ID, optional
 * Arbora-Plan-Ref and Idempotency-Key headers, authenticated with the OIDC
 * bearer token of the signed-in person (UNDERSTORY-DOOR-R001).
 */

export class ArboraError extends Error {
  constructor(
    readonly code: string,
    readonly httpStatus: number,
    readonly retryable: boolean,
    readonly details: Record<string, unknown>,
    message?: string,
    readonly requestId?: string,
    readonly source?: string,
  ) {
    super(message ?? code);
    this.name = 'ArboraError';
  }
}

export interface InvokeOptions {
  planRef?: string;
  idempotencyKey?: string;
  timeoutMs?: number;
}

interface EnvelopeError {
  code?: string;
  source?: string;
  message?: string;
  retryable?: boolean;
  op?: string;
  request_id?: string;
  details?: Record<string, unknown>;
}

interface Envelope {
  ok?: boolean;
  result?: unknown;
  error?: EnvelopeError;
  meta?: { registry_digest?: string; api_version?: string };
}

let lastRegistryDigest: string | null = null;
let lastApiVersion: string | null = null;

export function getLastRegistryInfo(): { digest: string | null; apiVersion: string | null } {
  return { digest: lastRegistryDigest, apiVersion: lastApiVersion };
}

const OP_ID = /^[A-Za-z][A-Za-z0-9_]*(?:\.[A-Za-z][A-Za-z0-9_]*)+$/;

async function post(op: string, params: Record<string, unknown>, token: string, options: InvokeOptions): Promise<Response> {
  const base = await getArboraBase();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    Accept: 'application/json',
    Authorization: `Bearer ${token}`,
    'X-Request-ID': Crypto.randomUUID(),
  };
  if (options.planRef) headers['Arbora-Plan-Ref'] = options.planRef;
  if (options.idempotencyKey) headers['Idempotency-Key'] = options.idempotencyKey;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), options.timeoutMs ?? 25_000);
  try {
    return await fetch(`${base}/api/v1/ops/${op}`, {
      method: 'POST',
      headers,
      body: JSON.stringify(params),
      signal: controller.signal,
    });
  } finally {
    clearTimeout(timer);
  }
}

export async function invoke<T = unknown>(
  op: string,
  params: Record<string, unknown> = {},
  options: InvokeOptions = {},
): Promise<T> {
  if (!OP_ID.test(op)) throw new ArboraError('BAD_OP_ID', 0, false, {}, `Invalid operation id: ${op}`);
  let token = await getFreshAccessToken();
  if (!token) {
    // A session that could not be renewed is not a missing one.
    if (await hasSession()) {
      throw new ArboraError('IDENTITY_UNREACHABLE', 0, true, {}, 'The sign-in service does not answer. Try again in a moment.');
    }
    throw new ArboraError('NO_CREDENTIAL', 0, false, {}, 'Not signed in to Arbora. Sign in first.');
  }

  let res: Response;
  try {
    res = await post(op, params, token, options);
  } catch (error) {
    throw new ArboraError(
      'NETWORK_ERROR',
      0,
      true,
      {},
      `Could not reach Arbora. ${(error as Error).message}`,
    );
  }

  // One forced-refresh retry on 401 (token may have been revoked/rotated).
  if (res.status === 401) {
    const refreshed = await getFreshAccessToken(true).catch(() => null);
    if (refreshed && refreshed !== token) {
      try {
        res = await post(op, params, refreshed, options);
      } catch (error) {
        throw new ArboraError('NETWORK_ERROR', 0, true, {}, `Could not reach Arbora. ${(error as Error).message}`);
      }
    }
  }

  let body: unknown = null;
  try {
    body = await res.json();
  } catch {
    body = null;
  }
  const envelope = body && typeof body === 'object' ? (body as Envelope) : null;

  if (envelope?.meta?.registry_digest) lastRegistryDigest = envelope.meta.registry_digest;
  if (envelope?.meta?.api_version) lastApiVersion = envelope.meta.api_version;

  if (envelope && envelope.ok === false) {
    const e = envelope.error ?? {};
    throw new ArboraError(
      e.code ?? 'UNKNOWN_REFUSAL',
      res.status,
      Boolean(e.retryable),
      e.details ?? {},
      e.message ?? `Arbora refused ${op}.`,
      e.request_id,
      e.source,
    );
  }
  if (!envelope) {
    throw new ArboraError(
      'BAD_RESPONSE',
      res.status,
      res.status >= 500,
      {},
      `Arbora returned HTTP ${res.status} without a JSON envelope.`,
    );
  }
  if (!res.ok) {
    throw new ArboraError('HTTP_ERROR', res.status, res.status >= 500, {}, `Arbora returned HTTP ${res.status}.`);
  }
  return envelope.result as T;
}
