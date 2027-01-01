import AsyncStorage from '@react-native-async-storage/async-storage';
import { getFreshAccessToken } from '../auth/tokens';
import { getArboraBase } from '../settings';
import { ArboraError, getLastRegistryInfo } from './client';

/** One input field of an operation, read from its published schema. */
export interface Field {
  name: string;
  kind: 'text' | 'number' | 'flag' | 'choice' | 'date' | 'list' | 'group' | 'json';
  required: boolean;
  secret: boolean;
  choices?: string[];
  fields?: Field[];
  itemNumber?: boolean;
  initial?: unknown;
  maxLength?: number;
  hint: string;
}

export interface Operation {
  id: string;
  title: string;
  area: string;
  fields: Field[];
}

type Schema = Record<string, unknown>;

const SECRET = /(^|_)(secret|password|passphrase|token|api_key|private_key|credential)s?$/i;

function resolve(schema: Schema, defs: Record<string, Schema>): Schema {
  if (typeof schema['$ref'] === 'string') {
    return resolve(defs[schema['$ref'].split('/').pop() ?? ''] ?? {}, defs);
  }
  const any = schema['anyOf'] as Schema[] | undefined;
  if (!any) return schema;
  const real = any.filter((one) => one['type'] !== 'null');
  // Several real shapes are written as JSON text.
  const [only] = real;
  return real.length === 1 && only ? { ...schema, anyOf: undefined, ...resolve(only, defs) } : { ...schema, type: undefined };
}

function limits(schema: Schema): string {
  const words: [string, string][] = [
    ['minimum', 'at least'],
    ['maximum', 'at most'],
    ['maxLength', 'letters at most'],
    ['default', 'by default'],
  ];
  return words
    .filter(([key]) => schema[key] !== undefined && schema[key] !== null && schema[key] !== '')
    .map(([key, word]) =>
      key === 'maxLength' ? `${String(schema[key])} ${word}` : `${word} ${JSON.stringify(schema[key])}`,
    )
    .join(', ');
}

function field(name: string, raw: Schema, required: boolean, defs: Record<string, Schema>, depth: number): Field {
  const schema = resolve(raw, defs);
  const type = schema['type'];
  const secret = (type === 'string' && SECRET.test(name)) || schema['format'] === 'password';
  const base = {
    name,
    required,
    secret,
    hint: [schema['description'], limits(schema)].filter(Boolean).join(' · '),
    maxLength: typeof schema['maxLength'] === 'number' ? schema['maxLength'] : undefined,
    initial: secret ? undefined : (schema['default'] ?? undefined),
  };
  if (Array.isArray(schema['enum'])) return { ...base, kind: 'choice', choices: schema['enum'].map(String) };
  if (type === 'boolean') return { ...base, kind: 'flag' };
  if (type === 'integer' || type === 'number') return { ...base, kind: 'number' };
  if (type === 'string') {
    const date = String(schema['format'] ?? '').startsWith('date');
    return { ...base, kind: date ? 'date' : 'text' };
  }
  if (type === 'array') {
    const item = resolve((schema['items'] ?? {}) as Schema, defs)['type'];
    if (item === 'string' || item === 'integer' || item === 'number') {
      return { ...base, kind: 'list', itemNumber: item !== 'string' };
    }
  }
  if (type === 'object' && schema['properties'] && depth === 0) {
    return { ...base, kind: 'group', fields: fieldsOf(schema, defs, 1) };
  }
  return { ...base, kind: 'json' };
}

function fieldsOf(schema: Schema, defs: Record<string, Schema>, depth: number): Field[] {
  const required = new Set((schema['required'] ?? []) as string[]);
  return Object.entries((schema['properties'] ?? {}) as Record<string, Schema>)
    .map(([name, one]) => field(name, one, required.has(name), defs, depth))
    .sort((a, b) => Number(b.required) - Number(a.required));
}

/** The operations of arbora's own description, by id. */
export function readDescription(document: unknown): Operation[] {
  const doc = document as {
    paths?: Record<string, { post?: Record<string, unknown> }>;
    components?: { schemas?: Record<string, Schema> };
  };
  const out: Operation[] = [];
  for (const [path, item] of Object.entries(doc?.paths ?? {})) {
    const id = path.split('/api/v1/ops/')[1];
    const post = item.post;
    if (!id || !post) continue;
    const body = post['requestBody'] as { content?: Record<string, { schema?: Schema }> } | undefined;
    const schema = body?.content?.['application/json']?.schema ?? {};
    const defs = { ...doc.components?.schemas, ...(schema['$defs'] as Record<string, Schema> | undefined) };
    out.push({
      id,
      title: typeof post['summary'] === 'string' ? post['summary'] : id,
      area: id.split('.')[0] ?? id,
      fields: fieldsOf(resolve(schema, defs), defs, 0),
    });
  }
  return out.sort((a, b) => a.id.localeCompare(b.id));
}

let cache: { key: string; operations: Operation[] } | null = null;

export function forgetCatalog(): void {
  cache = null;
}

/** The operations this person may use; read again when the registry changed. */
export async function loadCatalog(): Promise<Operation[]> {
  const token = await getFreshAccessToken();
  if (!token) throw new ArboraError('NO_CREDENTIAL', 0, false, {}, 'Not signed in to Arbora. Sign in first.');
  const base = await getArboraBase();
  // Per sign-in, address and registry: another person never sees this list.
  const key = `${base}|${token}|${getLastRegistryInfo().digest ?? ''}`;
  if (cache?.key === key) return cache.operations;
  let res: Response;
  try {
    res = await fetch(`${base}/api/v1/openapi.json`, {
      headers: { Accept: 'application/json', Authorization: `Bearer ${token}` },
    });
  } catch (error) {
    throw new ArboraError('NETWORK_ERROR', 0, true, {}, `Could not reach Arbora. ${(error as Error).message}`);
  }
  if (!res.ok) {
    throw new ArboraError('HTTP_ERROR', res.status, res.status >= 500, {}, `Arbora returned HTTP ${res.status}.`);
  }
  const operations = readDescription(await res.json());
  cache = { key, operations };
  return operations;
}

const RECENT = 'understory.recent-operations';

export async function recentOperations(): Promise<string[]> {
  try {
    const stored: unknown = JSON.parse((await AsyncStorage.getItem(RECENT)) ?? '[]');
    return Array.isArray(stored) ? stored.map(String) : [];
  } catch {
    return [];
  }
}

/** Only the id is kept, never a field of the call. */
export async function noteRecent(id: string): Promise<void> {
  const next = [id, ...(await recentOperations()).filter((one) => one !== id)].slice(0, 6);
  await AsyncStorage.setItem(RECENT, JSON.stringify(next));
}

/** An operation with a page of its own leads there. */
const PAGES: [RegExp, string][] = [
  [/^messaging\.links\./, '/telegram'],
  [/^agents\.autonomy\./, '/stop-agents'],
  [/^memories\.(list|correct|delete|keep|switch)$/, '/memories'],
  [/^schedules\.(pause|resume|delete|runs)$/, '/schedules'],
  [/^evolution\.schedules\.list$/, '/schedules'],
  [/^usage\.read$/, '/usage'],
  [/^models\.list$/, '/models'],
  [/^approvals\.(list|decide)$/, '/approvals'],
  [/^chats\./, '/chats'],
  [/^capacity\.agents\.running$/, '/runs'],
];

export function pageFor(id: string): string | null {
  return PAGES.find(([known]) => known.test(id))?.[1] ?? null;
}
