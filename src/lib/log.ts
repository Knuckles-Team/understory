// spec: UNDERSTORY-SURFACES-R030.7
//
// The app log. One function over a ring of 200 entries in memory: an entry
// holds the operation, the code and the duration of one served call —
// never a world, a place or an edit. The log writes to the console in
// development builds only, and it sends and stores nothing.

/** One entry of the ring: the operation, the code and the duration. */
export interface LogEntry {
  op: string;
  code: string;
  ms: number;
}

/** The ring holds the last 200 entries; entry 201 replaces the first. */
const RING_SIZE = 200;

const ring: LogEntry[] = [];

/**
 * The one function of the app log: it keeps the call in the ring and
 * writes it to the console in development builds only. It holds no world,
 * no place and no edit, and it sends and stores nothing.
 */
export function logCall(op: string, code: string, ms: number): void {
  ring.push({ op, code, ms });
  if (ring.length > RING_SIZE) {
    ring.splice(0, ring.length - RING_SIZE);
  }
  if (__DEV__) {
    console.log(`[understory] ${op} ${code} ${ms} ms`);
  }
}

/** The ring as it holds the session's last calls: a read-only view. */
export function readLog(): readonly LogEntry[] {
  return [...ring];
}

/** Drops the ring: the log of one session ends with the session. */
export function clearLog(): void {
  ring.length = 0;
}
