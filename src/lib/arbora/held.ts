import { invoke } from './call';
import { ArboraError } from './client';

/** A change that arbora holds back: what it plans, and the one way to send it. */
export interface Held {
  plan: unknown;
  confirm: () => Promise<unknown>;
}

export type Outcome = { held: Held } | { result: unknown };

/**
 * One intent of the person (UNDERSTORY-SURFACES-R045): sent once. When arbora
 * holds it (428) the plan comes back and nothing is repeated until the person
 * says yes; then the same fields go again with the plan reference and the same
 * idempotency key.
 */
export async function submit(op: string, params: Record<string, unknown>, key: string): Promise<Outcome> {
  try {
    return { result: await invoke(op, params, { idempotencyKey: key }) };
  } catch (error) {
    if (!(error instanceof ArboraError) || error.code !== 'CONFIRMATION_REQUIRED') throw error;
    const planRef = error.details['plan_ref'];
    if (typeof planRef !== 'string' || !planRef) throw error;
    return {
      held: {
        plan: error.details['plan'] ?? error.message,
        confirm: () => invoke(op, params, { idempotencyKey: key, planRef }),
      },
    };
  }
}

/** The model of an answer: arbora wraps many results in `{value: …}`. */
export function unwrap(answer: unknown): unknown {
  if (answer && typeof answer === 'object' && !Array.isArray(answer)) {
    const keys = Object.keys(answer);
    if (keys.length === 1 && keys[0] === 'value') return (answer as { value: unknown }).value;
  }
  return answer;
}

export type Row = Record<string, unknown>;

export function isRecord(value: unknown): value is Row {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

/** The rows of a list answer, whatever arbora calls the list. */
export function rowsOf(answer: unknown): Row[] {
  const value = unwrap(answer);
  if (Array.isArray(value)) return value.filter(isRecord);
  if (!isRecord(value)) return [];
  const list = Object.values(value).find(Array.isArray);
  return (list ?? []).filter(isRecord);
}

export function cursorOf(answer: unknown): string | null {
  const value = unwrap(answer);
  const next = isRecord(value) ? value['next_cursor'] : null;
  return typeof next === 'string' && next ? next : null;
}
