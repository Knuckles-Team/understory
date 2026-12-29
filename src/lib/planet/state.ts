// spec: UNDERSTORY-SURFACES-R030.6
//
// The states of the planet screen. One pure function from what the reader
// knows and what the screen holds to the one state the screen shows:
// loading, live, stale, refused, unsupported or gone. The screen shows the
// true state and one next step; no state shows an empty planet for a
// refusal. The door's codes decide: `NOT_FOUND` is a world that is gone,
// `UNKNOWN_OP` says the deployment does not serve planets, a lost
// connection is neither gone nor refused, and every other refusal shows
// its banner and never tries again on its own. The function holds no
// timer and no call: it only states.

import { EDIT_PAGE_LIMIT, PLANET_RETRY_DELAYS_MS, type PlanetReaderState } from './reader';

export type PlanetScreenState = 'loading' | 'live' | 'stale' | 'refused' | 'unsupported' | 'gone';

/** A refusal of the screen: the code, the message and the request id of the door. */
export interface PlanetScreenError {
  code: string;
  message: string;
  requestId?: string;
}

export interface PlanetScreenStateInput {
  /** The first read has settled: `open()` resolved, or it has not. */
  opened: boolean;
  /** The refusal of the first read, kept by the screen until the read goes on. */
  firstLoadError: PlanetScreenError | null;
  /** The consecutive failed tries of the first read. */
  retryAttempt: number;
  /** What the reader knows; nothing before the reader has read. */
  reader: PlanetReaderState | null;
  /** The screen holds a last picture of the planet. */
  hasPicture: boolean;
  /** The age of that picture, in milliseconds. */
  pictureAgeMs: number;
}

export interface PlanetScreenStateOutput {
  state: PlanetScreenState;
  /** The text of the state; the screen shows it as it is. */
  label: string;
  /** The detail of the state: the count of pages, the age, or nothing. */
  detail: string;
  /** When the screen tries the first read again; null when it never tries again. */
  retryAfterMs: number | null;
  /** The error the banner shows; null when the state holds no banner. */
  banner: PlanetScreenError | null;
}

const NETWORK_ERROR = 'NETWORK_ERROR';
const NOT_FOUND = 'NOT_FOUND';
const UNKNOWN_OP = 'UNKNOWN_OP';

function ageText(milliseconds: number): string {
  const seconds = Math.max(0, Math.round(milliseconds / 1000));
  if (seconds < 60) return `${seconds} s`;
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${minutes} min`;
  return `${Math.round(minutes / 60)} h`;
}

function held(count: number, one: string, many: string): string {
  return `${count} ${count === 1 ? one : many}`;
}

function pictureDetail(input: PlanetScreenStateInput): string {
  return input.hasPicture
    ? `The last picture is ${ageText(input.pictureAgeMs)} old.`
    : 'No picture is drawn yet.';
}

/** The states that never try again: gone, unsupported and refused. */
function terminal(error: PlanetScreenError): PlanetScreenStateOutput {
  if (error.code === NOT_FOUND) {
    // Every NOT_FOUND gives gone, at the first read or later, so also when
    // the access ends while the screen is open: one text, no banner and no
    // new try, and the picture goes away.
    return { state: 'gone', label: 'This world is gone.', detail: '', retryAfterMs: null, banner: null };
  }
  if (error.code === UNKNOWN_OP) {
    // A missing operation says that this deployment does not serve planets.
    return {
      state: 'unsupported',
      label: 'This deployment does not serve planets.',
      detail: '',
      retryAfterMs: null,
      banner: { code: UNKNOWN_OP, message: 'This deployment does not serve planets.', requestId: error.requestId },
    };
  }
  // Every other refusal gives refused: the banner with its code and its
  // request id, and no automatic new try.
  return { state: 'refused', label: 'Refused.', detail: '', retryAfterMs: null, banner: error };
}

/** The one state of the planet screen, from what the reader and the screen hold. */
export function planetScreenState(input: PlanetScreenStateInput): PlanetScreenStateOutput {
  const reader = input.reader;

  // The first read has not settled: the screen is in loading, or it holds
  // the refusal of the first read.
  if (!input.opened) {
    const error = input.firstLoadError;
    if (error === null) {
      // Loading names the step and shows the count of pages.
      const step = reader !== null && reader.policy !== null ? 'log' : 'policy';
      const pages = reader !== null ? Math.ceil(reader.lastSeq / EDIT_PAGE_LIMIT) : 0;
      return {
        state: 'loading',
        label: step === 'policy' ? 'Reading the policy…' : 'Reading the log…',
        detail: `Pages read: ${pages}.`,
        retryAfterMs: null,
        banner: null,
      };
    }
    if (error.code === NETWORK_ERROR) {
      // A first load without a connection stays in loading and shows "No
      // connection, trying again" from the first failure on; it tries again
      // after 5 s, 10 s, 20 s and then every 30 s.
      return {
        state: 'loading',
        label: 'No connection, trying again',
        detail: '',
        retryAfterMs: PLANET_RETRY_DELAYS_MS[Math.min(input.retryAttempt, PLANET_RETRY_DELAYS_MS.length - 1)],
        banner: null,
      };
    }
    return terminal(error);
  }

  // The first read has settled; the reader states what it knows now.
  if (reader === null) {
    return {
      state: 'loading',
      label: 'Reading the policy…',
      detail: 'Pages read: 0.',
      retryAfterMs: null,
      banner: null,
    };
  }
  if (reader.unknownAtSeq !== null) {
    // An entry that the app does not know stops the reading at its sequence:
    // stale with the text of the update, and the reading never skips it.
    return {
      state: 'stale',
      label: 'Update the app to see newer changes',
      detail: pictureDetail(input),
      retryAfterMs: null,
      banner: null,
    };
  }
  const error = reader.lastError;
  if (error !== null) {
    if (error.code === NETWORK_ERROR) {
      // A lost connection is neither gone nor refused: stale keeps the last
      // picture and shows its age, and the reader tries again on its own
      // after 5 s, 10 s, 20 s and then every 30 s.
      return {
        state: input.hasPicture ? 'stale' : 'loading',
        label: 'No connection, trying again',
        detail: input.hasPicture ? pictureDetail(input) : '',
        retryAfterMs: null,
        banner: null,
      };
    }
    return terminal(error);
  }
  return {
    state: 'live',
    label: 'Live.',
    detail: `The screen holds ${held(reader.entryCount, 'entry', 'entries')} and ${held(reader.brickCount, 'brick', 'bricks')}.`,
    retryAfterMs: null,
    banner: null,
  };
}
