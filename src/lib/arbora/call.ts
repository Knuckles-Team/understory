import { logCall } from '@/src/lib/log';
import { ArboraError, invoke as callServedOp, type InvokeOptions } from './client';

/**
 * One served call through the door: the app log keeps its operation, its
 * code and its duration (UNDERSTORY-SURFACES-R030.7), and nothing else —
 * never a world, a place or an edit. The served call keeps the arity the
 * wrapper received; the log is the only thing the call gains.
 */
export async function invoke<T = unknown>(
  op: string,
  params?: Record<string, unknown>,
  options?: InvokeOptions,
): Promise<T> {
  const started = Date.now();
  try {
    const answer =
      params === undefined
        ? await callServedOp<T>(op)
        : options === undefined
          ? await callServedOp<T>(op, params)
          : await callServedOp<T>(op, params, options);
    logCall(op, 'OK', Date.now() - started);
    return answer;
  } catch (error) {
    logCall(op, error instanceof ArboraError ? error.code : 'ERROR', Date.now() - started);
    throw error;
  }
}

/**
 * One gated write through the door's autonomy gate (UNDERSTORY-DOOR-R003):
 * a first submit answers 428 CONFIRMATION_REQUIRED with a plan_ref
 * (resubmit_with_plan_ref). The person's act is the confirmation, so the
 * same request goes again under the same idempotency key with the
 * Arbora-Plan-Ref header. An uncalibrated instance confirms every gated
 * write; a calibrated one never reaches the second submit.
 */
export async function invokeConfirmed(
  op: string,
  params: Record<string, unknown>,
  idempotencyKey: string,
): Promise<unknown> {
  try {
    return await invoke(op, params, { idempotencyKey });
  } catch (error) {
    if (error instanceof ArboraError && error.code === 'CONFIRMATION_REQUIRED') {
      const planRef = error.details['plan_ref'];
      if (typeof planRef === 'string' && planRef.length > 0) {
        return await invoke(op, params, { idempotencyKey, planRef });
      }
    }
    throw error;
  }
}
