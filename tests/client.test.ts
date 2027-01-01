import { ArboraError, getLastRegistryInfo, invoke } from '@/src/lib/arbora/client';
import { getFreshAccessToken } from '@/src/lib/auth/tokens';

let mockKept = false;

jest.mock('@/src/lib/auth/tokens', () => ({ getFreshAccessToken: jest.fn(), hasSession: jest.fn(async () => mockKept) }));

const freshToken = getFreshAccessToken as jest.MockedFunction<typeof getFreshAccessToken>;

interface Reply {
  status: number;
  body?: unknown;
}

function installFetch(replies: Reply[]): { calls: { url: string; init: RequestInit }[] } {
  const calls: { url: string; init: RequestInit }[] = [];
  jest.spyOn(globalThis, 'fetch').mockImplementation((async (url: string, init: RequestInit) => {
    calls.push({ url, init });
    const reply = replies.shift();
    if (!reply) throw new Error('offline');
    return {
      ok: reply.status >= 200 && reply.status < 300,
      status: reply.status,
      json: async () => {
        if (reply.body === undefined) throw new SyntaxError('not JSON');
        return reply.body;
      },
    };
  }) as unknown as typeof fetch);
  return { calls };
}

async function refusal(promise: Promise<unknown>): Promise<ArboraError> {
  try {
    await promise;
  } catch (error) {
    if (error instanceof ArboraError) return error;
    throw error;
  }
  throw new Error('invoke resolved');
}

beforeEach(() => {
  freshToken.mockReset();
  freshToken.mockResolvedValue('at-1');
});

afterEach(() => {
  jest.restoreAllMocks();
});

describe('served-operation request', () => {
  // spec: UNDERSTORY-DOOR-R001.1
  test('posts the params to the door with a bearer token and a request id', async () => {
    const { calls } = installFetch([{ status: 200, body: { ok: true, result: { n: 1 } } }]);
    await expect(invoke('agents.tasks.list', { limit: 2 }, { idempotencyKey: 'k-1', planRef: 'p-1' })).resolves.toEqual({ n: 1 });
    const call = calls[0] as { url: string; init: RequestInit };
    expect(call.url).toBe('https://door.example.org/api/v1/ops/agents.tasks.list');
    expect(call.init.method).toBe('POST');
    expect(JSON.parse(String(call.init.body))).toEqual({ limit: 2 });
    const headers = call.init.headers as Record<string, string>;
    expect(headers.Authorization).toBe('Bearer at-1');
    expect(headers['X-Request-ID']).toMatch(/^[0-9a-f-]{36}$/);
    expect(headers['Idempotency-Key']).toBe('k-1');
    expect(headers['Arbora-Plan-Ref']).toBe('p-1');
  });

  // spec: UNDERSTORY-DOOR-R001.1
  test('refuses a malformed operation id and a missing session before any call', async () => {
    const { calls } = installFetch([]);
    expect((await refusal(invoke('not an op'))).code).toBe('BAD_OP_ID');
    freshToken.mockResolvedValue(null);
    expect((await refusal(invoke('agents.tasks.list'))).code).toBe('NO_CREDENTIAL');
    expect(calls).toHaveLength(0);
  });
});

describe('served-operation envelope', () => {
  // spec: UNDERSTORY-DOOR-R002
  test('a kept session that cannot be renewed now is not a missing sign-in', async () => {
    freshToken.mockResolvedValue(null);
    mockKept = true;
    await expect(invoke('agents.tasks.list')).rejects.toMatchObject({ code: 'IDENTITY_UNREACHABLE', retryable: true });
    mockKept = false;
    await expect(invoke('agents.tasks.list')).rejects.toMatchObject({ code: 'NO_CREDENTIAL' });
  });

  // spec: UNDERSTORY-DOOR-R001.2
  test('turns a refusal envelope into a typed error with the request id', async () => {
    installFetch([
      {
        status: 500,
        body: { ok: false, error: { code: 'INTERNAL', message: 'Request refused', retryable: true, request_id: 'r-1' } },
      },
    ]);
    const error = await refusal(invoke('agents.tasks.list'));
    expect(error).toMatchObject({ code: 'INTERNAL', httpStatus: 500, retryable: true, requestId: 'r-1', message: 'Request refused' });
  });

  // spec: UNDERSTORY-DOOR-R001.2
  test('refuses a body without an envelope and an error status with a success envelope', async () => {
    installFetch([{ status: 502 }, { status: 503, body: { ok: true, result: 1 } }]);
    expect(await refusal(invoke('agents.tasks.list'))).toMatchObject({ code: 'BAD_RESPONSE', retryable: true });
    expect(await refusal(invoke('agents.tasks.list'))).toMatchObject({ code: 'HTTP_ERROR', httpStatus: 503 });
  });

  // spec: UNDERSTORY-DOOR-R001.2
  test('records the registry digest the door reports', async () => {
    installFetch([{ status: 200, body: { ok: true, result: null, meta: { registry_digest: 'd-1', api_version: 'v1' } } }]);
    await invoke('agents.tasks.list');
    expect(getLastRegistryInfo()).toEqual({ digest: 'd-1', apiVersion: 'v1' });
  });
});

describe('served-operation resilience', () => {
  // spec: UNDERSTORY-DOOR-R001.3
  test('retries once with a forced refresh after 401', async () => {
    const { calls } = installFetch([{ status: 401, body: { ok: false, error: { code: 'UNAUTHENTICATED' } } }, { status: 200, body: { ok: true, result: 2 } }]);
    freshToken.mockResolvedValueOnce('at-1').mockResolvedValueOnce('at-2');
    await expect(invoke('agents.tasks.list')).resolves.toBe(2);
    expect(freshToken).toHaveBeenLastCalledWith(true);
    expect((calls[1]?.init.headers as Record<string, string>).Authorization).toBe('Bearer at-2');
  });

  // spec: UNDERSTORY-DOOR-R001.3
  test('reports an unreachable door as a retryable NETWORK_ERROR', async () => {
    installFetch([]);
    expect(await refusal(invoke('agents.tasks.list'))).toMatchObject({ code: 'NETWORK_ERROR', retryable: true });
  });

  // spec: UNDERSTORY-DOOR-R001.3
  test('aborts a call after its timeout', async () => {
    jest.useFakeTimers();
    jest.spyOn(globalThis, 'fetch').mockImplementation(((_url: string, init: RequestInit) =>
      new Promise((_resolve, reject) => {
        init.signal?.addEventListener('abort', () => reject(new Error('aborted')));
      })) as unknown as typeof fetch);
    const pending = refusal(invoke('agents.tasks.list', {}, { timeoutMs: 25_000 }));
    await jest.advanceTimersByTimeAsync(25_000);
    expect(await pending).toMatchObject({ code: 'NETWORK_ERROR', retryable: true });
    jest.useRealTimers();
  });
});
