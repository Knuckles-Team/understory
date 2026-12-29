/**
 * The planet link seam (UNDERSTORY-SURFACES-R030.1).
 *
 * A planet link opens one world at one place: `understory://planet` with
 * the parameters `world`, `body` and `at`. The app reads no other
 * parameter, so a token in a link is never used, stored or logged. The
 * parser is pure: a refused link carries only its code, never a part of
 * the link, and the app shows and logs no part of it.
 */

/** One place in game space: latitude and longitude in decimal degrees, height in metres. */
export interface PlanetPlace {
  latitude: number;
  longitude: number;
  height: number;
}

/** The three values a planet link holds. */
export interface PlanetLink {
  world: string;
  body: string;
  at: PlanetPlace;
}

/** The verdict of a link: the three values, or the refusal code and nothing else. */
export type PlanetLinkResult =
  | { ok: true; link: PlanetLink }
  | { ok: false; code: 'PLANET_LINK_INVALID' };

/** `world` and `body`: 1 to 64 letters, digits, `-` or `_`. */
const ID = /^[A-Za-z0-9_-]{1,64}$/;

/** A decimal number: degrees and metres, never an exponent or a word. */
const DECIMAL = /^[+-]?\d+(\.\d+)?$/;

/** The message the start screen shows for a refused link. */
export const PLANET_LINK_REFUSAL_MESSAGE = 'This link cannot be opened';

/** What the start screen shows for a refused link: the message and the code. */
export interface PlanetLinkRefusal {
  code: 'PLANET_LINK_INVALID';
  message: string;
}

let pendingRefusal: PlanetLinkRefusal | null = null;

/** A refused link leaves its code for the start screen; nothing else of the link stays. */
export function notePlanetLinkRefusal(): void {
  pendingRefusal = { code: 'PLANET_LINK_INVALID', message: PLANET_LINK_REFUSAL_MESSAGE };
}

/** The start screen takes the refusal once; after the taking it is gone. */
export function takePlanetLinkRefusal(): PlanetLinkRefusal | null {
  const refusal = pendingRefusal;
  pendingRefusal = null;
  return refusal;
}

/** The longest a waiting link stays: ten minutes from the moment it arrived. */
const PENDING_LINK_TTL_MS = 10 * 60 * 1000;

interface PendingPlanetLink {
  link: PlanetLink;
  notedAt: number;
}

let pendingLink: PendingPlanetLink | null = null;

/**
 * The link that arrived while the person had no session waits here, in
 * memory only, for the sign-in to go on: one value, a newer link replaces
 * the one that waits, and the end of the app drops it with the memory. The
 * device storage never holds a link.
 */
export function notePendingPlanetLink(link: PlanetLink): void {
  pendingLink = { link, notedAt: Date.now() };
}

/**
 * The session gate looks at the waiting link before the sign-in: the link
 * while it is at most ten minutes old, and nothing after that. The looking
 * does not end the wait; the planet screen takes the link when it opens.
 */
export function peekPendingPlanetLink(): PlanetLink | null {
  const pending = pendingLink;
  if (pending === null) return null;
  if (Date.now() - pending.notedAt > PENDING_LINK_TTL_MS) return null;
  return pending.link;
}

/**
 * The planet screen takes the waiting link once when it opens: the link
 * while it is at most ten minutes old, and nothing after that or after a
 * sign-out. The taking ends the wait, so a second taking finds nothing.
 */
export function takePendingPlanetLink(): PlanetLink | null {
  const pending = pendingLink;
  pendingLink = null;
  if (pending === null) return null;
  if (Date.now() - pending.notedAt > PENDING_LINK_TTL_MS) return null;
  return pending.link;
}

/** A sign-out drops the waiting link; the person presses the button again. */
export function clearPendingPlanetLink(): void {
  pendingLink = null;
}

function invalid(): PlanetLinkResult {
  return { ok: false, code: 'PLANET_LINK_INVALID' };
}

/** The three values, refused whole when one is unknown, repeated-looking or out of range. */
function readValues(world: string, body: string, at: string): PlanetLinkResult {
  if (!ID.test(world) || !ID.test(body)) return invalid();
  const parts = at.split(',');
  if (parts.length !== 3) return invalid();
  const latitudeText = parts[0] ?? '';
  const longitudeText = parts[1] ?? '';
  const heightText = parts[2] ?? '';
  if (!DECIMAL.test(latitudeText) || !DECIMAL.test(longitudeText) || !DECIMAL.test(heightText)) return invalid();
  const latitude = Number(latitudeText);
  const longitude = Number(longitudeText);
  const height = Number(heightText);
  if (Math.abs(latitude) > 90) return invalid();
  if (Math.abs(longitude) > 180) return invalid();
  if (height < -100_000 || height > 10_000_000) return invalid();
  return { ok: true, link: { world, body, at: { latitude, longitude, height } } };
}

/**
 * The pure parser of the link. A link is accepted only in its wire shape:
 * the `understory` scheme at the `planet` host with exactly the three
 * parameters `world`, `body` and `at`, each once. A further, a repeated, a
 * missing or an out-of-range value refuses the link whole.
 */
export function parsePlanetLink(url: string): PlanetLinkResult {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return invalid();
  }
  if (parsed.protocol !== 'understory:' || parsed.hostname !== 'planet') return invalid();
  if (parsed.port !== '' || parsed.username !== '' || parsed.password !== '') return invalid();
  if (parsed.pathname !== '' || parsed.hash !== '') return invalid();
  const params = parsed.searchParams;
  const keys = new Set(params.keys());
  if (keys.size !== 3) return invalid();
  for (const name of ['world', 'body', 'at']) {
    if (!keys.has(name)) return invalid();
    if (params.getAll(name).length !== 1) return invalid();
  }
  const world = params.get('world');
  const body = params.get('body');
  const at = params.get('at');
  if (world === null || body === null || at === null) return invalid();
  return readValues(world, body, at);
}

/** The values a route holds for the planet screen; they are refused whole like a link. */
export function planetLinkFromValues(world: string, body: string, at: string): PlanetLinkResult {
  return readValues(world, body, at);
}

/** The route path that opens the planet screen for exactly these three values. */
export function planetRoutePath(link: PlanetLink): string {
  const at = `${link.at.latitude},${link.at.longitude},${link.at.height}`;
  return `/planet?world=${encodeURIComponent(link.world)}&body=${encodeURIComponent(link.body)}&at=${encodeURIComponent(at)}`;
}
