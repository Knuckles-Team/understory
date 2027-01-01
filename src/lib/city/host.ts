import Constants from 'expo-constants';
import listed from '@knuckles-team/arbora-city/source/operations.json';
import { invoke } from '@/src/lib/arbora/call';
import { ArboraError } from '@/src/lib/arbora/client';

/**
 * The app as the host of the bundled city page (UNDERSTORY-SURFACES-R008.2).
 *
 * The page asks for operations by name and never holds a token. Only the operations
 * that the package itself lists are called, and a write that arbora holds back is put to
 * the person first.
 */

/** The checked models, beside the page; `plugins/with-city.js` puts both into the app. */
const KIT = '../kit/';
const OPERATIONS = new Set(listed.map((entry) => entry.op));
/** Decided only on the approvals page, which shows what runs. */
const DECIDED_ELSEWHERE = 'approvals.decide';

/** What the page finds before its own code runs. */
export const HOST_SCRIPT = `(function () {
  var open = {}, next = 0;
  window.__cityAnswer = function (id, answer) {
    var call = open[id];
    delete open[id];
    if (!call) return;
    if (answer.error) call.reject(answer.error); else call.resolve(answer.result);
  };
  window.arboraCityHost = {
    transport: {
      invoke: function (op, params) {
        return new Promise(function (resolve, reject) {
          var id = ++next;
          open[id] = { resolve: resolve, reject: reject };
          window.understoryCity.postMessage(JSON.stringify({ id: id, op: op, params: params || {} }));
        });
      }
    },
    kitBaseUrl: ${JSON.stringify(KIT)},
    capabilities: { heartbeat: true, edits: true, dispatch: true }
  };
  window.dispatchEvent(new Event('arbora-city:host'));
})();
true;`;

export type Offer = 'unknown' | 'on' | 'off';

/** Whether this build carries the city page (UNDERSTORY-SURFACES-R008.1). */
export const cityBundled = (): boolean => Constants.expoConfig?.extra?.city === true;

/** Whether this arbora has a city for this person. A lost connection says nothing about it. */
export async function readCityOffer(): Promise<Offer> {
  if (!cityBundled()) return 'off';
  try {
    await invoke('fleet.city.rules', {});
    return 'on';
  } catch (error) {
    const status = error instanceof ArboraError ? error.httpStatus : 0;
    return status === 404 || status === 403 ? 'off' : 'unknown';
  }
}

interface Asked {
  id: number;
  op: string;
  params: Record<string, unknown>;
}

function read(message: string): Asked | null {
  try {
    const asked = JSON.parse(message) as Partial<Asked>;
    const fits = typeof asked.id === 'number' && typeof asked.op === 'string' && typeof asked.params === 'object' && asked.params !== null;
    return fits ? (asked as Asked) : null;
  } catch {
    return null;
  }
}

/** Ask the person about a held write; true only for a yes. */
export type Confirm = (op: string, params: Record<string, unknown>) => Promise<boolean>;

async function call({ op, params }: Asked, confirm: Confirm): Promise<unknown> {
  const idempotencyKey = `city-${Date.now()}-${Math.random().toString(36).slice(2)}`;
  try {
    return await invoke(op, params, { idempotencyKey });
  } catch (error) {
    const planRef = error instanceof ArboraError && error.code === 'CONFIRMATION_REQUIRED' ? error.details['plan_ref'] : null;
    if (typeof planRef !== 'string') throw error;
    if (!(await confirm(op, params))) throw new ArboraError('CANCELLED', 0, false, {}, 'Not confirmed. Nothing was changed.');
    return invoke(op, params, { idempotencyKey, planRef });
  }
}

/** The code the page knows for a refusal, as the other hosts of the page give it. */
function refusalOf(error: unknown): { code: string; detail?: string } {
  if (!(error instanceof ArboraError)) return { code: 'UNAVAILABLE' };
  if (error.code === 'TIMEOUT') return { code: 'TIMEOUT' };
  const away = error.httpStatus >= 500 || (error.httpStatus === 0 && error.code !== 'CANCELLED' && error.code !== 'NO_CREDENTIAL');
  return away ? { code: 'UNAVAILABLE' } : { code: 'REFUSED', detail: error.code };
}

const script = (id: number, answer: object) => `window.__cityAnswer(${id}, ${JSON.stringify(answer).replace(/[\u2028\u2029]/g, '')}); true;`;

/** Answer one message of the page with a script to run in it; null for what is no call. */
export async function answerCity(message: string, confirm: Confirm): Promise<string | null> {
  const asked = read(message);
  if (!asked) return null;
  if (!OPERATIONS.has(asked.op)) return script(asked.id, { error: { code: 'REFUSED' } });
  if (asked.op === DECIDED_ELSEWHERE) return script(asked.id, { error: { code: 'REFUSED', detail: 'DECIDE_UNDER_APPROVALS' } });
  try {
    return script(asked.id, { result: (await call(asked, confirm)) ?? null });
  } catch (error) {
    return script(asked.id, { error: refusalOf(error) });
  }
}
