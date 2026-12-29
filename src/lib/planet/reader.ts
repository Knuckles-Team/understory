// spec: UNDERSTORY-SURFACES-R030.4
//
// The planet reader (UNDERSTORY-SURFACES-R030.4). It reads the shared
// planet through the door — `fleet.city.planet.policy`,
// `fleet.city.planet.edits` and `fleet.city.planet.snapshots`, and no
// write — and holds what the screen draws in native memory only. Nothing
// of the planet is written to the device storage; when the reader closes,
// its copy is dropped.
//
// The shapes are pinned in contracts/city-planet.md and in
// tests/schemas/planet.json. The city engine owns the entry names, types
// and limits (arbora-city CITY-PLANET-R019.5): the kind is `edit`, the
// operation is a name of EDIT_OPS and the bounds are the two corner
// brick keys of 32 lowercase hexadecimal digits. The app keeps neither
// the actor nor the grant of an entry.
//
// The packed form of one entry is a fixed-size struct of 96 bytes in a
// little-endian arena, so a full log of 250000 entries needs at most
// 24 MB. A path or a grid does not fit in the struct; the variable part
// of an entry (its params, its client id and its approval id) lies in a
// second buffer of at most 64 MiB. When that buffer is full, the reader
// drops the data of bricks out of view and reads those entries again by
// their sequence.

import * as Crypto from 'expo-crypto';

import { ArboraError } from '@/src/lib/arbora/client';
import {
  readPlanetEdits,
  readPlanetPolicy,
  readPlanetSnapshots,
  type PlanetEditsPage,
  type PlanetEntry,
  type PlanetPolicy,
  type PlanetRef,
  type PlanetSnapshotRecord,
  type PlanetSnapshotsPage,
} from '@/src/lib/arbora/ops';

/** One packed entry: the fixed size of the struct below. */
export const PACKED_ENTRY_BYTES = 96;
/** The packed arena holds a full log of at most this many entries. */
export const MAX_PACKED_ENTRIES = 250_000;
/** The second buffer holds the variable part of the entries. */
export const MAX_PAYLOAD_BYTES = 64 * 1024 * 1024;
/** Entries are read in pages of 1000 from the last sequence. */
export const EDIT_PAGE_LIMIT = 1000;
/** New entries are read every 5 s while the screen is in front. */
export const POLL_INTERVAL_MS = 5_000;
/** After a failed read the next read waits 5 s, 10 s, 20 s and then every 30 s. */
export const PLANET_RETRY_DELAYS_MS: readonly number[] = [5_000, 10_000, 20_000, 30_000];
/** A snapshots call holds at most 64 brick keys. */
export const BRICK_KEYS_PER_CALL = 64;
/** At most 4 snapshots calls run at once. */
export const MAX_SNAPSHOT_CALLS = 4;

// The entry vocabulary of the city engine (CITY-PLANET-R019.5). An entry
// with an unknown kind, operation or schema stops the reading at its
// sequence; the app never skips it, because later edits build on it.
const ENTRY_KINDS = ['edit'];
const EDIT_OPS = [
  'dig',
  'tunnel',
  'fill',
  'deposit',
  'flatten',
  'grade',
  'crater',
  'smooth',
  'paint',
];
const BRICK_KEY_PATTERN = /^[0-9a-f]{32}$/;
const DIGEST_PATTERN = /^[0-9a-f]{64}$/;

// The layout of the packed struct (all numbers little-endian):
//
//    0   seq               float64
//    8   tick              float64
//    16  kind              uint8, the index in ENTRY_KINDS
//    17  op                uint8, the index in EDIT_OPS
//    18  edit_level        uint8, 0 to 39
//    19  flags             uint8, bit 0: an approval id stands beside it
//    20  bounds_lo         16 bytes, the lower corner brick key
//    36  bounds_hi         16 bytes, the upper corner brick key
//    52  payload_offset    uint32, the params JSON in the payload buffer
//    56  payload_length    uint32
//    60  client_offset     uint32, the client id in the payload buffer
//    64  client_length     uint32
//    68  approval_offset   uint32, the approval id in the payload buffer
//    72  approval_length   uint32
//    76  reserved          20 bytes, zero
const OFF_SEQ = 0;
const OFF_TICK = 8;
const OFF_KIND = 16;
const OFF_OP = 17;
const OFF_LEVEL = 18;
const OFF_FLAGS = 19;
const OFF_BOUNDS_LO = 20;
const OFF_BOUNDS_HI = 36;
const OFF_PAYLOAD = 52;
const OFF_CLIENT = 60;
const OFF_APPROVAL = 68;
const FLAG_APPROVAL = 1;

export type PlanetReadCode = 'PLANET_DIGEST_MISMATCH' | 'PLANET_ENTRY_UNKNOWN';

/** The two refusals the reader raises itself; the door's codes pass through. */
export class PlanetReadRefusal extends Error {
  readonly code: PlanetReadCode;
  readonly seq: number | null;

  constructor(code: PlanetReadCode, message: string, seq: number | null = null) {
    super(message);
    this.name = 'PlanetReadRefusal';
    this.code = code;
    this.seq = seq;
  }
}

/** What the screen states about what the reader knows. */
export interface PlanetReaderState {
  worldRevision: number | null;
  policy: PlanetPolicy | null;
  lastSeq: number;
  entryCount: number;
  payloadBytes: number;
  payloadFull: boolean;
  recordsFull: boolean;
  unknownAtSeq: number | null;
  brickCount: number;
  lastError: { code: string; message: string; requestId?: string } | null;
}

/** One verified brick of the world. */
export interface PlanetBrick {
  last_seq: number;
  digest: string;
  bytes: Uint8Array;
}

/** One packed entry, decoded. The packed form holds no actor and no grant. */
export interface PackedPlanetEntry {
  seq: number;
  kind: string;
  op: string;
  edit_level: number;
  tick: number;
  bounds: [string, string];
  params: Record<string, unknown>;
  client_id: string;
  approval_id: string | null;
}

/** The bricks in view; their data is the last to be dropped. */
export interface PlanetView {
  lo: string;
  hi: string;
}

function toHex(bytes: Uint8Array): string {
  let text = '';
  for (const byte of bytes) text += byte.toString(16).padStart(2, '0');
  return text;
}

function hexToBytes(hex: string): Uint8Array {
  const bytes = new Uint8Array(hex.length / 2);
  for (let i = 0; i < bytes.length; i++) {
    bytes[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return bytes;
}

const BASE64_CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

/** The strict base64 decoder of the snapshot bytes. */
function base64ToBytes(text: string): Uint8Array {
  const refuse = () => {
    throw new ArboraError('BAD_ANSWER', 0, false, {}, 'A snapshot does not carry base64 bytes.');
  };
  if (text.length % 4 !== 0 || !/^[A-Za-z0-9+/]*={0,2}$/.test(text)) refuse();
  const body = text.replace(/=+$/, '');
  const bytes: number[] = [];
  let buffer = 0;
  let bits = 0;
  for (const char of body) {
    const value = BASE64_CHARS.indexOf(char);
    if (value < 0) refuse();
    buffer = (buffer << 6) | value;
    bits += 6;
    if (bits >= 8) {
      bits -= 8;
      bytes.push((buffer >> bits) & 0xff);
    }
  }
  if (bits > 4) refuse();
  return new Uint8Array(bytes);
}

/** UTF-8 without the environment: the ids are text and the arena holds bytes. */
function utf8Bytes(text: string): Uint8Array {
  const bytes: number[] = [];
  for (let i = 0; i < text.length; i++) {
    const code = text.codePointAt(i) ?? 0;
    if (code > 0xffff) i++;
    if (code < 0x80) bytes.push(code);
    else if (code < 0x800) bytes.push(0xc0 | (code >> 6), 0x80 | (code & 0x3f));
    else if (code < 0x10000) {
      bytes.push(0xe0 | (code >> 12), 0x80 | ((code >> 6) & 0x3f), 0x80 | (code & 0x3f));
    } else {
      bytes.push(
        0xf0 | (code >> 18),
        0x80 | ((code >> 12) & 0x3f),
        0x80 | ((code >> 6) & 0x3f),
        0x80 | (code & 0x3f),
      );
    }
  }
  return new Uint8Array(bytes);
}

function utf8Text(bytes: Uint8Array): string {
  let text = '';
  let i = 0;
  while (i < bytes.length) {
    const byte = bytes[i] ?? 0;
    let code: number;
    let width: number;
    if (byte < 0x80) {
      code = byte;
      width = 1;
    } else if ((byte & 0xe0) === 0xc0) {
      code = byte & 0x1f;
      width = 2;
    } else if ((byte & 0xf0) === 0xe0) {
      code = byte & 0x0f;
      width = 3;
    } else {
      code = byte & 0x07;
      width = 4;
    }
    for (let k = 1; k < width && i + k < bytes.length; k++) {
      code = (code << 6) | ((bytes[i + k] ?? 0) & 0x3f);
    }
    i += width;
    text += String.fromCodePoint(code);
  }
  return text;
}

/** The SHA-256 of the brick bytes, in lower-case hexadecimal (R160.3). */
async function digestOf(bytes: Uint8Array): Promise<string> {
  const digest = await Crypto.digest(Crypto.CryptoDigestAlgorithm.SHA256, new Uint8Array(bytes));
  return toHex(new Uint8Array(digest));
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** The reason one entry is unknown to the app, or null when it is known. */
function unknownEntryReason(entry: PlanetEntry): string | null {
  if (!Number.isInteger(entry.seq) || entry.seq < 1) {
    return 'the sequence is not a whole number from 1';
  }
  if (entry.kind !== 'edit') return 'the kind of the entry is unknown';
  if (!(EDIT_OPS as readonly string[]).includes(entry.op)) {
    return 'the operation of the entry is unknown';
  }
  if (
    !Array.isArray(entry.bounds) ||
    entry.bounds.length !== 2 ||
    !entry.bounds.every((key) => BRICK_KEY_PATTERN.test(key))
  ) {
    return 'the bounds are not two brick keys';
  }
  if (!Number.isInteger(entry.edit_level) || entry.edit_level < 0 || entry.edit_level > 39) {
    return 'the edit level is outside 0 to 39';
  }
  if (!isPlainObject(entry.params)) return 'the params are not an object';
  if (typeof entry.client_id !== 'string' || entry.client_id.length > 36) {
    return 'the client id is not text of at most 36 characters';
  }
  if (typeof entry.actor !== 'string' || entry.actor.length > 64) {
    return 'the actor is not text of at most 64 characters';
  }
  if (!Number.isInteger(entry.tick)) return 'the tick is not a whole number';
  if (entry.grant_id !== null && entry.grant_id !== undefined && typeof entry.grant_id !== 'string') {
    return 'the grant is not text';
  }
  if (
    entry.approval_id !== null &&
    entry.approval_id !== undefined &&
    (typeof entry.approval_id !== 'string' || entry.approval_id.length > 64)
  ) {
    return 'the approval is not text of at most 64 characters';
  }
  return null;
}

/** The two corner keys in order; equal-length hex compares as a number. */
function orderedBounds(bounds: string[]): [string, string] {
  const lo = bounds[0] ?? '';
  const hi = bounds[1] ?? '';
  return lo <= hi ? [lo, hi] : [hi, lo];
}

function inView(lo: string, hi: string, view: PlanetView): boolean {
  const loValue = BigInt(`0x${lo}`);
  const hiValue = BigInt(`0x${hi}`);
  const viewLo = BigInt(`0x${view.lo}`);
  const viewHi = BigInt(`0x${view.hi}`);
  return !(hiValue < viewLo || loValue > viewHi);
}

function toErrorInfo(error: unknown): { code: string; message: string; requestId?: string } {
  if (error instanceof PlanetReadRefusal) {
    return { code: error.code, message: error.message };
  }
  if (error instanceof ArboraError) {
    // The refusal banner of the screen shows the request id of the door, so
    // the error keeps it (UNDERSTORY-SURFACES-R030.6).
    return error.requestId === undefined
      ? { code: error.code, message: error.message }
      : { code: error.code, message: error.message, requestId: error.requestId };
  }
  return { code: 'ERROR', message: error instanceof Error ? error.message : 'The planet read failed.' };
}

function seqAt(packed: Uint8Array, index: number): number {
  const view = new DataView(packed.buffer, index * PACKED_ENTRY_BYTES + OFF_SEQ, 8);
  return view.getFloat64(0, true);
}

export class PlanetReader {
  private readonly worldId: string;
  private readonly bodyId: string;
  private ref: PlanetRef | null = null;
  private packed: Uint8Array | null = null;
  private payload: Uint8Array | null = null;
  private payloadUsed = 0;
  private entryCount = 0;
  private lastSeq = 0;
  private worldRevision: number | null = null;
  private policy: PlanetPolicy | null = null;
  private readonly bricks = new Map<string, PlanetBrick>();
  private unknownAtSeq: number | null = null;
  private payloadFull = false;
  private recordsFull = false;
  private lastError: { code: string; message: string; requestId?: string } | null = null;
  private view: PlanetView | null = null;
  private refillFromSeq = 0;
  private timer: ReturnType<typeof setTimeout> | null = null;
  private failedTicks = 0;
  private busy = false;
  private closed = true;
  private foreground = true;

  constructor(worldId: string, bodyId: string) {
    this.worldId = worldId;
    this.bodyId = bodyId;
  }

  /** Reads the policy and the log, then reads new entries every 5 s. */
  async open(): Promise<void> {
    this.closed = false;
    await this.readPolicy();
    await this.readLoop();
    this.startPolling();
  }

  /** Stops the reading and drops the copy: nothing of the planet stays. */
  close(): void {
    this.closed = true;
    if (this.timer !== null) {
      clearTimeout(this.timer);
      this.timer = null;
    }
    this.ref = null;
    this.packed = null;
    this.payload = null;
    this.payloadUsed = 0;
    this.entryCount = 0;
    this.lastSeq = 0;
    this.worldRevision = null;
    this.policy = null;
    this.bricks.clear();
    this.unknownAtSeq = null;
    this.payloadFull = false;
    this.recordsFull = false;
    this.lastError = null;
    this.view = null;
    this.refillFromSeq = 0;
    this.busy = false;
    this.foreground = true;
    this.failedTicks = 0;
  }

  /** The reading runs while the screen is in front and pauses behind it. */
  setForeground(front: boolean): void {
    this.foreground = front;
    if (!front) {
      if (this.timer !== null) {
        clearTimeout(this.timer);
        this.timer = null;
      }
      return;
    }
    this.startPolling();
  }

  /** The bricks in view; their data is the last to be dropped. */
  setView(view: PlanetView | null): void {
    this.view = view;
  }

  snapshot(): PlanetReaderState {
    return {
      worldRevision: this.worldRevision,
      policy: this.policy,
      lastSeq: this.lastSeq,
      entryCount: this.entryCount,
      payloadBytes: this.payloadUsed,
      payloadFull: this.payloadFull,
      recordsFull: this.recordsFull,
      unknownAtSeq: this.unknownAtSeq,
      brickCount: this.bricks.size,
      lastError: this.lastError,
    };
  }

  getBrick(brickKey: string): PlanetBrick | undefined {
    return this.bricks.get(brickKey);
  }

  /** One packed entry, decoded; the packed form holds no actor and no grant. */
  entryAt(index: number): PackedPlanetEntry | null {
    const packed = this.packed;
    const payload = this.payload;
    if (packed === null || payload === null || index < 0 || index >= this.entryCount) return null;
    const base = index * PACKED_ENTRY_BYTES;
    const record = new DataView(packed.buffer, base, PACKED_ENTRY_BYTES);
    const payloadOffset = record.getUint32(OFF_PAYLOAD, true);
    const payloadLength = record.getUint32(OFF_PAYLOAD + 4, true);
    const clientOffset = record.getUint32(OFF_CLIENT, true);
    const clientLength = record.getUint32(OFF_CLIENT + 4, true);
    const approvalOffset = record.getUint32(OFF_APPROVAL, true);
    const approvalLength = record.getUint32(OFF_APPROVAL + 4, true);
    const hasApproval = (record.getUint8(OFF_FLAGS) & FLAG_APPROVAL) !== 0;
    return {
      seq: record.getFloat64(OFF_SEQ, true),
      kind: ENTRY_KINDS[record.getUint8(OFF_KIND)] ?? 'edit',
      op: EDIT_OPS[record.getUint8(OFF_OP)] ?? '',
      edit_level: record.getUint8(OFF_LEVEL),
      tick: record.getFloat64(OFF_TICK, true),
      bounds: [
        toHex(packed.subarray(base + OFF_BOUNDS_LO, base + OFF_BOUNDS_HI)),
        toHex(packed.subarray(base + OFF_BOUNDS_HI, base + OFF_BOUNDS_HI + 16)),
      ],
      params: JSON.parse(utf8Text(payload.subarray(payloadOffset, payloadOffset + payloadLength))) as Record<string, unknown>,
      client_id: utf8Text(payload.subarray(clientOffset, clientOffset + clientLength)),
      approval_id: hasApproval
        ? utf8Text(payload.subarray(approvalOffset, approvalOffset + approvalLength))
        : null,
    };
  }

  /** Reads the snapshots of the visible bricks: at most 64 keys per call. */
  async readBricks(brickKeys: string[]): Promise<void> {
    if (this.ref === null) throw new Error('The planet reader is not open.');
    for (const key of brickKeys) {
      if (!BRICK_KEY_PATTERN.test(key)) {
        throw new ArboraError(
          'INVALID_ARGUMENT',
          0,
          false,
          {},
          'A brick key is not 32 lowercase hexadecimal digits.',
        );
      }
    }
    const tasks: (() => Promise<void>)[] = [];
    for (let i = 0; i < brickKeys.length; i += BRICK_KEYS_PER_CALL) {
      const chunk = brickKeys.slice(i, i + BRICK_KEYS_PER_CALL);
      tasks.push(() => this.readBrickChunk(chunk));
    }
    await this.runLimited(tasks, MAX_SNAPSHOT_CALLS);
  }

  private async readBrickChunk(brickKeys: string[]): Promise<void> {
    const ref = this.ref;
    if (ref === null) return;
    let cursor: string | undefined;
    const mismatched: string[] = [];
    for (;;) {
      const answer: PlanetSnapshotsPage = await readPlanetSnapshots(ref, brickKeys, cursor);
      this.adoptRevision(answer.world_revision);
      for (const record of answer.records) {
        if ((await this.verifyRecord(record)) === null) mismatched.push(record.brick_key);
      }
      if (typeof answer.next_cursor === 'string' && answer.next_cursor.length > 0) {
        cursor = answer.next_cursor;
        continue;
      }
      break;
    }
    if (mismatched.length === 0) return;
    // The brick is read once more; a brick that does not match its digest
    // twice refuses the read.
    const retryKeys = [...new Set(mismatched)];
    let stillMismatched = false;
    let retryCursor: string | undefined;
    for (;;) {
      const answer = await readPlanetSnapshots(ref, retryKeys, retryCursor);
      this.adoptRevision(answer.world_revision);
      for (const record of answer.records) {
        if ((await this.verifyRecord(record)) === null) stillMismatched = true;
      }
      if (typeof answer.next_cursor === 'string' && answer.next_cursor.length > 0) {
        retryCursor = answer.next_cursor;
        continue;
      }
      break;
    }
    if (stillMismatched) {
      throw new PlanetReadRefusal('PLANET_DIGEST_MISMATCH', 'A brick does not match its digest.');
    }
  }

  private async verifyRecord(record: PlanetSnapshotRecord): Promise<PlanetBrick | null> {
    const bytes = base64ToBytes(record.bytes_b64);
    const digest = await digestOf(bytes);
    if (!DIGEST_PATTERN.test(record.digest) || digest !== record.digest) return null;
    const brick: PlanetBrick = { last_seq: record.last_seq, digest: record.digest, bytes };
    this.bricks.set(record.brick_key, brick);
    return brick;
  }

  private async runLimited(tasks: (() => Promise<void>)[], limit: number): Promise<void> {
    let next = 0;
    const workers = Array.from({ length: Math.min(limit, tasks.length) }, async () => {
      while (next < tasks.length) {
        const index = next;
        next += 1;
        await tasks[index]();
      }
    });
    await Promise.all(workers);
  }

  private async readPolicy(): Promise<void> {
    const answer = await readPlanetPolicy(this.worldId);
    this.adoptRevision(answer.world_revision);
    this.policy = answer;
    this.ref = {
      world_id: this.worldId,
      body_id: this.bodyId,
      recipe_version: answer.recipe_version,
    };
  }

  private async readLoop(): Promise<void> {
    for (;;) {
      const changed = await this.readPass();
      if (!changed || this.closed) return;
      // A change of the world revision means a reset, a restore or a new
      // policy: the copy is dropped and the read starts again.
      await this.readPolicy();
    }
  }

  /** One pass over the log; true when the revision changed and the read starts again. */
  private async readPass(): Promise<boolean> {
    for (;;) {
      let refillFloor: number | null = null;
      if (this.refillFromSeq > 0) {
        // The dropped entries are read again by their sequence: the range
        // is rebuilt from the wire, so no entry is held twice.
        const floor = this.refillFromSeq;
        this.rebuild((seq) => seq < floor);
        this.refillFromSeq = 0;
        refillFloor = floor;
      }
      let cursor = refillFloor !== null ? refillFloor - 1 : this.lastSeq;
      let changed = false;
      let stopped = false;
      for (;;) {
        if (this.closed || this.unknownAtSeq !== null) {
          stopped = true;
          break;
        }
        let page: PlanetEditsPage;
        try {
          page = await readPlanetEdits(this.requireRef(), cursor, EDIT_PAGE_LIMIT);
        } catch (error) {
          if (refillFloor !== null) this.refillFromSeq = refillFloor;
          throw error;
        }
        if (this.adoptRevision(page.world_revision)) {
          changed = true;
          break;
        }
        try {
          this.applyEntries(page.entries, refillFloor !== null ? refillFloor - 1 : this.lastSeq);
        } catch (error) {
          if (error instanceof PlanetReadRefusal && error.code === 'PLANET_ENTRY_UNKNOWN') {
            this.unknownAtSeq = error.seq;
            this.lastError = { code: error.code, message: error.message };
            stopped = true;
            break;
          }
          throw error;
        }
        if (page.entries.length === 0 || page.next_after_seq >= page.end_seq || page.next_after_seq <= cursor) {
          break;
        }
        cursor = page.next_after_seq;
      }
      if (changed) return true;
      if (stopped) return false;
      if (this.refillFromSeq > 0) continue;
      return false;
    }
  }

  private async tick(): Promise<void> {
    if (this.busy || this.closed || !this.foreground) return;
    this.busy = true;
    try {
      await this.readLoop();
      // A good read ends the wait: the last error is gone and the next read
      // follows every 5 s again.
      this.failedTicks = 0;
      this.lastError = null;
    } catch (error) {
      // The read waits and tries again; the screen states the last error
      // while the waiting goes on (UNDERSTORY-SURFACES-R030.6).
      this.failedTicks += 1;
      this.lastError = toErrorInfo(error);
    } finally {
      this.busy = false;
    }
    this.scheduleTick();
  }

  /**
   * The next read: 5 s after a good read. After a failed read the reader
   * waits 5 s, 10 s, 20 s and then every 30 s (UNDERSTORY-SURFACES-R030.6),
   * so a lost connection does not knock on the door every 5 s for ever.
   */
  private scheduleTick(): void {
    if (this.timer !== null || this.closed || !this.foreground) return;
    const delay =
      this.failedTicks === 0
        ? POLL_INTERVAL_MS
        : PLANET_RETRY_DELAYS_MS[Math.min(this.failedTicks - 1, PLANET_RETRY_DELAYS_MS.length - 1)];
    this.timer = setTimeout(() => {
      this.timer = null;
      void this.tick();
    }, delay);
  }

  private startPolling(): void {
    this.scheduleTick();
  }

  private requireRef(): PlanetRef {
    if (this.ref === null) throw new Error('The planet reader is not open.');
    return this.ref;
  }

  private adoptRevision(revision: number): boolean {
    if (this.worldRevision === null) {
      this.worldRevision = revision;
      return false;
    }
    if (revision === this.worldRevision) return false;
    this.reset(revision);
    return true;
  }

  private reset(revision: number): void {
    this.worldRevision = revision;
    this.policy = null;
    this.lastSeq = 0;
    this.entryCount = 0;
    this.packed = null;
    this.payload = null;
    this.payloadUsed = 0;
    this.bricks.clear();
    this.unknownAtSeq = null;
    this.payloadFull = false;
    this.recordsFull = false;
    this.refillFromSeq = 0;
  }

  private applyEntries(entries: PlanetEntry[], floor: number): void {
    let highest = floor;
    for (const entry of entries) {
      if (!Number.isInteger(entry.seq) || entry.seq < 1) {
        throw new PlanetReadRefusal('PLANET_ENTRY_UNKNOWN', 'An entry of the log carries no sequence.');
      }
      // A repeated sequence counts once.
      if (entry.seq <= highest) continue;
      const reason = unknownEntryReason(entry);
      if (reason !== null) {
        throw new PlanetReadRefusal(
          'PLANET_ENTRY_UNKNOWN',
          `An entry of the log is unknown: ${reason}.`,
          entry.seq,
        );
      }
      if (!this.storeEntry(entry)) break;
      highest = entry.seq;
      this.lastSeq = Math.max(this.lastSeq, highest);
    }
  }

  private storeEntry(entry: PlanetEntry): boolean {
    if (this.entryCount >= MAX_PACKED_ENTRIES) {
      this.recordsFull = true;
      return false;
    }
    const paramsBytes = utf8Bytes(JSON.stringify(entry.params));
    const clientBytes = utf8Bytes(entry.client_id);
    const approvalBytes = typeof entry.approval_id === 'string' ? utf8Bytes(entry.approval_id) : null;
    const needed = paramsBytes.length + clientBytes.length + (approvalBytes?.length ?? 0);
    if (!this.reservePayload(needed)) return false;
    if (this.packed === null) this.packed = new Uint8Array(MAX_PACKED_ENTRIES * PACKED_ENTRY_BYTES);
    const packed = this.packed;
    const payload = this.payload;
    if (packed === null || payload === null) return false;
    if (this.entryCount >= MAX_PACKED_ENTRIES) {
      this.recordsFull = true;
      return false;
    }
    const base = this.entryCount * PACKED_ENTRY_BYTES;
    const record = new DataView(packed.buffer, base, PACKED_ENTRY_BYTES);
    record.setFloat64(OFF_SEQ, entry.seq, true);
    record.setFloat64(OFF_TICK, entry.tick, true);
    record.setUint8(OFF_KIND, ENTRY_KINDS.indexOf(entry.kind));
    record.setUint8(OFF_OP, EDIT_OPS.indexOf(entry.op));
    record.setUint8(OFF_LEVEL, entry.edit_level);
    record.setUint8(OFF_FLAGS, typeof entry.approval_id === 'string' ? FLAG_APPROVAL : 0);
    const [lo, hi] = orderedBounds(entry.bounds);
    packed.set(hexToBytes(lo), base + OFF_BOUNDS_LO);
    packed.set(hexToBytes(hi), base + OFF_BOUNDS_HI);
    const payloadOffset = this.payloadUsed;
    payload.set(paramsBytes, payloadOffset);
    payload.set(clientBytes, payloadOffset + paramsBytes.length);
    if (approvalBytes !== null) {
      payload.set(approvalBytes, payloadOffset + paramsBytes.length + clientBytes.length);
    }
    this.payloadUsed = payloadOffset + needed;
    record.setUint32(OFF_PAYLOAD, payloadOffset, true);
    record.setUint32(OFF_PAYLOAD + 4, paramsBytes.length, true);
    record.setUint32(OFF_CLIENT, payloadOffset + paramsBytes.length, true);
    record.setUint32(OFF_CLIENT + 4, clientBytes.length, true);
    record.setUint32(OFF_APPROVAL, payloadOffset + paramsBytes.length + clientBytes.length, true);
    record.setUint32(OFF_APPROVAL + 4, approvalBytes?.length ?? 0, true);
    this.entryCount += 1;
    return true;
  }

  private reservePayload(needed: number): boolean {
    if (this.payload === null) this.payload = new Uint8Array(MAX_PAYLOAD_BYTES);
    if (this.payloadUsed + needed <= MAX_PAYLOAD_BYTES) {
      this.payloadFull = false;
      return true;
    }
    // The buffer is full: the data of bricks out of view is dropped and
    // those entries are read again by their sequence.
    this.evictOutOfView();
    if (this.payloadUsed + needed <= MAX_PAYLOAD_BYTES) {
      this.payloadFull = false;
      return true;
    }
    this.payloadFull = true;
    return false;
  }

  private evictOutOfView(): void {
    const view = this.view;
    if (view === null || this.entryCount === 0) return;
    const dropped = this.rebuild((seq, index) => {
      const packed = this.packed;
      if (packed === null) return true;
      const base = index * PACKED_ENTRY_BYTES;
      const lo = toHex(packed.subarray(base + OFF_BOUNDS_LO, base + OFF_BOUNDS_HI));
      const hi = toHex(packed.subarray(base + OFF_BOUNDS_HI, base + OFF_BOUNDS_HI + 16));
      return inView(lo, hi, view);
    });
    if (dropped > 0) {
      this.refillFromSeq = this.refillFromSeq > 0 ? Math.min(this.refillFromSeq, dropped) : dropped;
    }
  }

  /**
   * Rebuilds both buffers with the entries the keep rule holds, in
   * sequence order, and answers the lowest sequence it dropped (0 for
   * none). The rebased offsets keep every entry whole.
   */
  private rebuild(keep: (seq: number, index: number) => boolean): number {
    const packed = this.packed;
    const payload = this.payload;
    if (packed === null || payload === null || this.entryCount === 0) return 0;
    const kept: number[] = [];
    let dropped = 0;
    for (let index = 0; index < this.entryCount; index++) {
      if (keep(seqAt(packed, index), index)) kept.push(index);
      else {
        const seq = seqAt(packed, index);
        if (dropped === 0 || seq < dropped) dropped = seq;
      }
    }
    if (kept.length === this.entryCount) return 0;
    kept.sort((a, b) => seqAt(packed, a) - seqAt(packed, b));
    const nextPacked = new Uint8Array(MAX_PACKED_ENTRIES * PACKED_ENTRY_BYTES);
    const nextPayload = new Uint8Array(MAX_PAYLOAD_BYTES);
    let payloadAt = 0;
    for (let position = 0; position < kept.length; position++) {
      const from = kept[position] ?? 0;
      const source = from * PACKED_ENTRY_BYTES;
      const target = position * PACKED_ENTRY_BYTES;
      nextPacked.set(packed.subarray(source, source + PACKED_ENTRY_BYTES), target);
      const record = new DataView(nextPacked.buffer, target, PACKED_ENTRY_BYTES);
      const payloadOffset = record.getUint32(OFF_PAYLOAD, true);
      const payloadLength = record.getUint32(OFF_PAYLOAD + 4, true);
      const clientLength = record.getUint32(OFF_CLIENT + 4, true);
      const approvalLength = record.getUint32(OFF_APPROVAL + 4, true);
      const segment = payloadLength + clientLength + approvalLength;
      nextPayload.set(payload.subarray(payloadOffset, payloadOffset + segment), payloadAt);
      record.setUint32(OFF_PAYLOAD, payloadAt, true);
      record.setUint32(OFF_CLIENT, payloadAt + payloadLength, true);
      record.setUint32(OFF_APPROVAL, payloadAt + payloadLength + clientLength, true);
      payloadAt += segment;
    }
    this.packed = nextPacked;
    this.payload = nextPayload;
    this.payloadUsed = payloadAt;
    this.entryCount = kept.length;
    this.payloadFull = false;
    this.recordsFull = false;
    return dropped;
  }
}
