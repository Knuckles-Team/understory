// spec: UNDERSTORY-SURFACES-R030.4

import { createHash } from 'crypto';

import { invoke } from '@/src/lib/arbora/client';
import type {
  PlanetEditsPage,
  PlanetEntry,
  PlanetRef,
  PlanetSnapshotsPage,
} from '@/src/lib/arbora/ops';
import {
  MAX_PACKED_ENTRIES,
  MAX_PAYLOAD_BYTES,
  PACKED_ENTRY_BYTES,
  PlanetReadRefusal,
  PlanetReader,
} from '@/src/lib/planet/reader';
import { planetEntry, standIn } from './helpers/stand-ins';

// The calls are observed at the transport: the real planet wrappers carry
// the served answers to the reader, so a stand-in that does not fit the
// pinned schema turns this test red (UNDERSTORY-SURFACES-R021).
jest.mock('@/src/lib/arbora/client', () => ({
  ...jest.requireActual('@/src/lib/arbora/client'),
  invoke: jest.fn(),
}));

const invokeMock = invoke as jest.MockedFunction<typeof invoke>;

const WORLD = 'world-1';
const BODY = 'body-1';
const REF: PlanetRef = { world_id: WORLD, body_id: BODY, recipe_version: '1' };
const POLICY_OP = 'fleet.city.planet.policy';
const EDITS_OP = 'fleet.city.planet.edits';
const SNAPSHOTS_OP = 'fleet.city.planet.snapshots';

const KEY = (n: number): string => n.toString(16).padStart(32, '0');

function sha256Hex(bytes: Uint8Array): string {
  return createHash('sha256').update(bytes).digest('hex');
}

/** One served entry, checked against the pinned schema. */
function makeEntry(seq: number, overrides: Record<string, unknown> = {}): PlanetEntry {
  return standIn('planet-entry', planetEntry({ seq, ...overrides })) as unknown as PlanetEntry;
}

/** One entry that is meant to be unknown to the app; it never fits the schema. */
function makeRawEntry(seq: number, overrides: Record<string, unknown> = {}): PlanetEntry {
  return planetEntry({ seq, ...overrides }) as unknown as PlanetEntry;
}

function rangeEntries(from: number, to: number): PlanetEntry[] {
  const entries: PlanetEntry[] = [];
  for (let seq = from; seq <= to; seq++) entries.push(makeEntry(seq));
  return entries;
}

function policyAnswer(revision: number): Record<string, unknown> {
  return standIn('planet-policy', {
    world_id: WORLD,
    world_revision: revision,
    policy: 'claims',
    free_build: false,
    player_fire: false,
    bodies: [],
    recipe_version: '1',
    rights: { build: true, terraform: false },
    grant: null,
  });
}

function editsPage(
  entries: PlanetEntry[],
  nextAfter: number,
  endSeq: number,
  revision: number,
): PlanetEditsPage {
  return standIn('planet-edits', {
    entries,
    next_after_seq: nextAfter,
    end_seq: endSeq,
    world_revision: revision,
  });
}

/**
 * One page that is meant to carry an entry the app does not know. It stays
 * out of the pinned schemas on purpose: the reader must refuse it at run
 * time, and a stand-in that does not fit the schema turns red instead.
 */
function rawPage(
  entries: PlanetEntry[],
  nextAfter: number,
  endSeq: number,
  revision: number,
): PlanetEditsPage {
  return { entries, next_after_seq: nextAfter, end_seq: endSeq, world_revision: revision };
}

function emptySnapshots(revision: number): PlanetSnapshotsPage {
  return standIn('planet-snapshots', { records: [], next_cursor: null, world_revision: revision });
}

type Handler = (params: Record<string, unknown>) => unknown;

function routeOps(handlers: Record<string, Handler>): void {
  invokeMock.mockImplementation(async (op: string, params?: Record<string, unknown>) => {
    const handler = handlers[op];
    if (!handler) throw new Error(`The test did not expect ${op}.`);
    return handler(params ?? {});
  });
}

function callsFor(op: string): Record<string, unknown>[] {
  return invokeMock.mock.calls
    .filter((call) => call[0] === op)
    .map((call) => (call[1] ?? {}) as Record<string, unknown>);
}

beforeEach(() => {
  jest.useFakeTimers();
  invokeMock.mockReset();
});

afterEach(() => {
  jest.useRealTimers();
});

describe('planet reader', () => {
  // spec: UNDERSTORY-SURFACES-R030.4
  test('reads pages, bricks and a restored world', async () => {
    let revision = 3;
    let mode: 'pages' | 'repeat' | 'restore' = 'pages';
    let editPage = 0;
    const pages: PlanetEditsPage[] = [
      editsPage(rangeEntries(1, 1000), 1000, 2500, 3),
      editsPage(rangeEntries(1001, 2000), 2000, 2500, 3),
      editsPage(rangeEntries(2001, 2500), 2500, 2500, 3),
    ];
    const snapshotCalls = new Map<string, number>();
    const wrongFirst = new Set<string>([KEY(7)]);
    const alwaysWrong = new Set<string>([KEY(9)]);

    routeOps({
      [POLICY_OP]: () => policyAnswer(revision),
      [EDITS_OP]: (params) => {
        const afterSeq = params.after_seq as number;
        if (mode === 'pages') {
          const page = pages[editPage];
          editPage += 1;
          return page ?? editsPage([], afterSeq, 2500, 3);
        }
        if (mode === 'repeat') {
          return editsPage(
            [...rangeEntries(2499, 2500), ...rangeEntries(2501, 2510)],
            2510,
            2510,
            3,
          );
        }
        return editsPage(rangeEntries(1, 2), 2, 2, 4);
      },
      [SNAPSHOTS_OP]: (params) => {
        const keys = params.brick_keys as string[];
        const records = keys.map((key) => {
          const calls = (snapshotCalls.get(key) ?? 0) + 1;
          snapshotCalls.set(key, calls);
          const bytes = Buffer.from(key, 'hex');
          const wrong = alwaysWrong.has(key) || (wrongFirst.has(key) && calls === 1);
          return {
            brick_key: key,
            last_seq: 2500,
            digest: wrong ? 'f'.repeat(64) : sha256Hex(bytes),
            bytes_b64: bytes.toString('base64'),
          };
        });
        return standIn('planet-snapshots', { records, next_cursor: null, world_revision: revision });
      },
    });

    const reader = new PlanetReader(WORLD, BODY);
    await reader.open();

    // 2500 entries come in three pages without a gap.
    const editParams = callsFor(EDITS_OP);
    expect(editParams).toHaveLength(3);
    expect(editParams[0]).toEqual({ ref: REF, after_seq: 0, limit: 1000 });
    expect(editParams[1]).toEqual({ ref: REF, after_seq: 1000, limit: 1000 });
    expect(editParams[2]).toEqual({ ref: REF, after_seq: 2000, limit: 1000 });
    expect(reader.snapshot().entryCount).toBe(2500);
    expect(reader.snapshot().lastSeq).toBe(2500);
    expect(reader.snapshot().worldRevision).toBe(3);

    // A poll reads from the last sequence; a repeated entry counts once.
    mode = 'repeat';
    await jest.advanceTimersByTimeAsync(5_000);
    expect(reader.snapshot().entryCount).toBe(2510);
    expect(reader.snapshot().lastSeq).toBe(2510);
    expect(callsFor(EDITS_OP)[3]).toMatchObject({ after_seq: 2500 });

    // The reading pauses behind the screen and runs again in front.
    reader.setForeground(false);
    const quiet = callsFor(EDITS_OP).length;
    await jest.advanceTimersByTimeAsync(10_000);
    expect(callsFor(EDITS_OP).length).toBe(quiet);
    reader.setForeground(true);
    await jest.advanceTimersByTimeAsync(5_000);
    expect(callsFor(EDITS_OP).length).toBe(quiet + 1);
    expect(reader.snapshot().entryCount).toBe(2510);

    // A wrong digest gives PLANET_DIGEST_MISMATCH and the brick is read once more.
    await reader.readBricks([KEY(7)]);
    expect(snapshotCalls.get(KEY(7))).toBe(2);
    expect(reader.getBrick(KEY(7))?.bytes.length).toBe(16);
    let refusal: unknown = null;
    try {
      await reader.readBricks([KEY(9)]);
    } catch (error) {
      refusal = error;
    }
    expect(refusal).toBeInstanceOf(PlanetReadRefusal);
    expect((refusal as PlanetReadRefusal).code).toBe('PLANET_DIGEST_MISMATCH');

    // A new world_revision drops the copy and the read starts again at 0.
    revision = 4;
    mode = 'restore';
    await jest.advanceTimersByTimeAsync(5_000);
    expect(reader.snapshot().worldRevision).toBe(4);
    expect(reader.snapshot().entryCount).toBe(2);
    expect(reader.snapshot().lastSeq).toBe(2);
    expect(reader.snapshot().policy?.recipe_version).toBe('1');
    expect(callsFor(EDITS_OP).at(-1)).toMatchObject({ after_seq: 0, limit: 1000 });

    // The packed form is a struct of at most 96 bytes; a full log of 250000
    // entries needs at most 24 MiB and the second buffer at most 64 MiB.
    expect(PACKED_ENTRY_BYTES).toBeLessThanOrEqual(96);
    expect(MAX_PACKED_ENTRIES * PACKED_ENTRY_BYTES).toBeLessThanOrEqual(24 * 1024 * 1024);
    expect(MAX_PAYLOAD_BYTES).toBeLessThanOrEqual(64 * 1024 * 1024);

    // Nothing of the planet stays when the reader closes.
    reader.close();
    expect(reader.snapshot().entryCount).toBe(0);
    expect(reader.snapshot().brickCount).toBe(0);

    // An entry of an unknown kind stops at its sequence, and no later entry applies.
    const stopped = new PlanetReader(WORLD, BODY);
    let stoppedMode: 'unknown' | 'later' = 'unknown';
    routeOps({
      [POLICY_OP]: () => policyAnswer(3),
      [EDITS_OP]: () =>
        stoppedMode === 'unknown'
          ? rawPage([makeEntry(1), makeRawEntry(2, { kind: 'grow' })], 2, 2, 3)
          : rawPage(rangeEntries(3, 5), 5, 5, 3),
      [SNAPSHOTS_OP]: () => emptySnapshots(3),
    });
    await stopped.open();
    expect(stopped.snapshot().unknownAtSeq).toBe(2);
    expect(stopped.snapshot().entryCount).toBe(1);
    expect(stopped.snapshot().lastSeq).toBe(1);
    expect(stopped.snapshot().lastError?.code).toBe('PLANET_ENTRY_UNKNOWN');
    stoppedMode = 'later';
    const stoppedCalls = callsFor(EDITS_OP).length;
    await jest.advanceTimersByTimeAsync(5_000);
    expect(callsFor(EDITS_OP).length).toBe(stoppedCalls);
    expect(stopped.snapshot().entryCount).toBe(1);
    stopped.close();

    // No write operation is called.
    const servedOps = new Set(invokeMock.mock.calls.map((call) => call[0]));
    for (const op of servedOps) {
      expect([POLICY_OP, EDITS_OP, SNAPSHOTS_OP]).toContain(op);
    }
  });

  // spec: UNDERSTORY-SURFACES-R030.4
  test('the packed form keeps no actor and no grant', async () => {
    routeOps({
      [POLICY_OP]: () => policyAnswer(3),
      [EDITS_OP]: () => editsPage([makeEntry(1, { approval_id: 'approval-9' })], 1, 1, 3),
      [SNAPSHOTS_OP]: () => emptySnapshots(3),
    });
    const reader = new PlanetReader(WORLD, BODY);
    await reader.open();
    const entry = reader.entryAt(0);
    expect(entry?.seq).toBe(1);
    expect(entry?.kind).toBe('edit');
    expect(entry?.op).toBe('dig');
    expect(entry?.client_id).toBe('client-1');
    expect(entry?.approval_id).toBe('approval-9');
    expect(entry?.params).toEqual({ shape: 'sphere' });
    expect(entry?.bounds).toEqual([KEY(0), KEY(1)]);
    expect(entry).not.toHaveProperty('actor');
    expect(entry).not.toHaveProperty('grant_id');
    reader.close();
    expect(reader.snapshot().entryCount).toBe(0);
    expect(reader.snapshot().worldRevision).toBeNull();
    expect(reader.snapshot().policy).toBeNull();
  });

  // spec: UNDERSTORY-SURFACES-R030.4
  test('stops at an unknown operation or schema the same way', async () => {
    const cases: { seq: number; overrides: Record<string, unknown>; at: number | null }[] = [
      { seq: 1, overrides: { op: 'fly' }, at: 1 },
      { seq: 1, overrides: { bounds: ['nope', KEY(1)] }, at: 1 },
      { seq: 1, overrides: { edit_level: 40 }, at: 1 },
      { seq: 0, overrides: {}, at: null },
    ];
    for (const testCase of cases) {
      routeOps({
        [POLICY_OP]: () => policyAnswer(3),
        [EDITS_OP]: () => rawPage([makeRawEntry(testCase.seq, testCase.overrides)], 1, 1, 3),
        [SNAPSHOTS_OP]: () => emptySnapshots(3),
      });
      const reader = new PlanetReader(WORLD, BODY);
      await reader.open();
      expect(reader.snapshot().unknownAtSeq).toBe(testCase.at);
      expect(reader.snapshot().entryCount).toBe(0);
      reader.close();
    }
  });

  // spec: UNDERSTORY-SURFACES-R030.4
  test('reads bricks in calls of 64 keys and at most four at once', async () => {
    let active = 0;
    let peak = 0;
    routeOps({
      [POLICY_OP]: () => policyAnswer(3),
      [EDITS_OP]: () => editsPage([], 0, 0, 3),
      [SNAPSHOTS_OP]: async () => {
        active += 1;
        peak = Math.max(peak, active);
        await Promise.resolve();
        await Promise.resolve();
        active -= 1;
        return emptySnapshots(3);
      },
    });
    const reader = new PlanetReader(WORLD, BODY);
    await reader.open();
    const keys: string[] = [];
    for (let i = 0; i < 300; i++) keys.push(KEY(i));
    await reader.readBricks(keys);
    reader.close();
    expect(peak).toBeGreaterThan(1);
    expect(peak).toBeLessThanOrEqual(4);
    const calls = callsFor(SNAPSHOTS_OP);
    expect(calls).toHaveLength(5);
    for (const call of calls) {
      expect((call.brick_keys as string[]).length).toBeLessThanOrEqual(64);
    }
  });
});
