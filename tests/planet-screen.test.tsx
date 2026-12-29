// spec: UNDERSTORY-SURFACES-R030.6
//
// The planet screen states what it knows: six states, each with its text
// and the way back to the City tab. The calls are observed at the
// transport, so the real planet wrappers carry the served answers to the
// reader and a stand-in that does not fit the pinned schema turns this
// test red.

import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { AppState, type AppStateStatus } from 'react-native';
import PlanetScreen from '@/src/app/planet';
import { ArboraError, invoke } from '@/src/lib/arbora/client';
import { clearLog, logCall, readLog } from '@/src/lib/log';
import type { PlanetEditsPage, PlanetEntry } from '@/src/lib/arbora/ops';
import { clearPendingPlanetLink } from '@/src/lib/planet/link';
import { planetEntry, standIn } from './helpers/stand-ins';

jest.mock('expo-router', () => ({
  router: { push: jest.fn(), back: jest.fn(), replace: jest.fn() },
  useLocalSearchParams: jest.fn(() => ({})),
}));
jest.mock('@/src/lib/arbora/client', () => ({
  ...jest.requireActual('@/src/lib/arbora/client'),
  invoke: jest.fn(),
}));

const invokeMock = invoke as jest.MockedFunction<typeof invoke>;
const replaceMock = router.replace as jest.Mock;

const WORLD = 'earth-1';
const BODY = 'moon-a';
const AT = '51.5,-0.12,30';
const POLICY_OP = 'fleet.city.planet.policy';
const EDITS_OP = 'fleet.city.planet.edits';

type Mode =
  | 'policy'
  | 'log'
  | 'healthy'
  | 'offline'
  | 'refused'
  | 'unknownop'
  | 'notfound'
  | 'unknown-entry';

let mode: Mode = 'healthy';

function policyAnswer(): Record<string, unknown> {
  return standIn('planet-policy', {
    world_id: WORLD,
    world_revision: 3,
    policy: 'claims',
    free_build: false,
    player_fire: false,
    bodies: [],
    recipe_version: '1',
    rights: { build: true, terraform: false },
    grant: null,
  });
}

function makeEntry(seq: number): PlanetEntry {
  return standIn('planet-entry', planetEntry({ seq })) as unknown as PlanetEntry;
}

/** One entry that is meant to be unknown to the app; it never fits the schema. */
function makeRawEntry(seq: number, overrides: Record<string, unknown> = {}): PlanetEntry {
  return planetEntry({ seq, ...overrides }) as unknown as PlanetEntry;
}

function editsPage(entries: PlanetEntry[], nextAfter: number, endSeq: number, revision: number): PlanetEditsPage {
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
function rawPage(entries: PlanetEntry[], nextAfter: number, endSeq: number, revision: number): PlanetEditsPage {
  return { entries, next_after_seq: nextAfter, end_seq: endSeq, world_revision: revision };
}

type Handler = () => unknown;

function routeOps(handlers: Record<string, Handler>): void {
  invokeMock.mockImplementation(async (op: string) => {
    const handler = handlers[op];
    if (!handler) throw new Error(`The test did not expect ${op}.`);
    return handler();
  });
}

function callsFor(op: string): unknown[][] {
  return invokeMock.mock.calls.filter((call) => call[0] === op);
}

const handlers: Record<string, Handler> = {
  [POLICY_OP]: () => {
    if (mode === 'policy') return new Promise<never>(() => {});
    if (mode === 'offline') throw new ArboraError('NETWORK_ERROR', 0, true, {}, 'No connection.');
    if (mode === 'refused') throw new ArboraError('INVALID_REF', 400, false, {}, 'The reference is not accepted.', 'req-ref');
    if (mode === 'unknownop') throw new ArboraError('UNKNOWN_OP', 404, false, {}, 'Unknown operation.', 'req-op');
    if (mode === 'notfound') throw new ArboraError('NOT_FOUND', 404, false, {}, 'World not found.', 'req-gone');
    return policyAnswer();
  },
  [EDITS_OP]: () => {
    if (mode === 'log') return new Promise<never>(() => {});
    if (mode === 'offline') throw new ArboraError('NETWORK_ERROR', 0, true, {}, 'No connection.');
    if (mode === 'notfound') throw new ArboraError('NOT_FOUND', 404, false, {}, 'World not found.', 'req-gone');
    if (mode === 'unknown-entry') return rawPage([makeEntry(1), makeRawEntry(2, { kind: 'grow' })], 2, 2, 3);
    return editsPage([makeEntry(1)], 1, 1, 3);
  },
};

type ScreenView = Awaited<ReturnType<typeof render>>;

async function show(): Promise<ScreenView> {
  (useLocalSearchParams as jest.Mock).mockReturnValue({ world: WORLD, body: BODY, at: AT });
  const view = await render(<PlanetScreen />);
  await act(async () => {
    await jest.advanceTimersByTimeAsync(0);
  });
  return view;
}

/** One second of the screen's own clock: it reads the reader again. */
async function settle(): Promise<void> {
  await act(async () => {
    await jest.advanceTimersByTimeAsync(1_000);
  });
}

beforeEach(() => {
  jest.useFakeTimers();
  invokeMock.mockReset();
  routeOps(handlers);
  replaceMock.mockClear();
  clearPendingPlanetLink();
  clearLog();
  mode = 'healthy';
});

afterEach(() => {
  jest.useRealTimers();
});

describe('planet screen', () => {
  // spec: UNDERSTORY-SURFACES-R030.6
  test('shows six true states', async () => {
    let view: ScreenView;
    // Loading names the step and shows the count of pages: the policy
    // first, then the log.
    mode = 'policy';
    view = await show();
    expect(screen.getByText('Reading the policy…')).toBeOnTheScreen();
    expect(screen.getByText('Pages read: 0.')).toBeOnTheScreen();
    expect(screen.getByLabelText('Back')).toBeOnTheScreen();
    await view.unmount();

    mode = 'log';
    view = await show();
    await settle();
    expect(screen.getByText('Reading the log…')).toBeOnTheScreen();
    expect(screen.getByText('Pages read: 0.')).toBeOnTheScreen();
    await view.unmount();

    // Live: the reading settled and the screen holds the entries.
    mode = 'healthy';
    view = await show();
    await settle();
    expect(screen.getByText('Live.')).toBeOnTheScreen();
    expect(screen.getByText('The screen holds 1 entry and 0 bricks.')).toBeOnTheScreen();
    // A screen reader gets the state, the place and the way back as text.
    expect(screen.getByLabelText(/way back is the City tab/i)).toBeOnTheScreen();
    expect(screen.getByLabelText('Back')).toBeOnTheScreen();

    // Stale: a lost connection keeps the last picture and shows its age,
    // and the way back is in every state.
    mode = 'offline';
    await act(async () => {
      await jest.advanceTimersByTimeAsync(5_000);
    });
    await settle();
    expect(screen.getByText('No connection, trying again')).toBeOnTheScreen();
    expect(screen.getByText(/The last picture is \d+ s old\./)).toBeOnTheScreen();
    expect(screen.getByText(/Entries held: 1\./)).toBeOnTheScreen();
    await fireEvent.press(screen.getByLabelText('Back'));
    expect(replaceMock).toHaveBeenCalledWith('/(tabs)/city');

    // An entry that the app does not know stops the reading at its
    // sequence: stale with the text of the update, and no new try.
    mode = 'unknown-entry';
    await act(async () => {
      await jest.advanceTimersByTimeAsync(5_000);
    });
    await settle();
    expect(screen.getByText('Update the app to see newer changes')).toBeOnTheScreen();
    const editsBefore = callsFor(EDITS_OP).length;
    await act(async () => {
      await jest.advanceTimersByTimeAsync(10_000);
    });
    expect(callsFor(EDITS_OP).length).toBe(editsBefore);
    await view.unmount();

    // Refused: every other refusal gives its banner with the code and the
    // request id, and no automatic new try.
    mode = 'refused';
    view = await show();
    expect(screen.getByText('Error.')).toBeOnTheScreen();
    expect(screen.getByText('INVALID_REF')).toBeOnTheScreen();
    expect(screen.getByText('The reference is not accepted.')).toBeOnTheScreen();
    expect(screen.getByText(/request_id: req-ref/)).toBeOnTheScreen();
    const refusedBefore = invokeMock.mock.calls.length;
    await act(async () => {
      await jest.advanceTimersByTimeAsync(30_000);
    });
    expect(invokeMock.mock.calls.length).toBe(refusedBefore);
    await fireEvent.press(screen.getByLabelText('Back'));
    expect(replaceMock).toHaveBeenCalledWith('/(tabs)/city');
    await view.unmount();

    // Unsupported: a missing operation says that this deployment does not
    // serve planets, and no new try follows.
    mode = 'unknownop';
    view = await show();
    expect(screen.getByText('This deployment does not serve planets.')).toBeOnTheScreen();
    expect(screen.getByText('UNKNOWN_OP')).toBeOnTheScreen();
    expect(screen.getByText(/request_id: req-op/)).toBeOnTheScreen();
    const unsupportedBefore = invokeMock.mock.calls.length;
    await act(async () => {
      await jest.advanceTimersByTimeAsync(30_000);
    });
    expect(invokeMock.mock.calls.length).toBe(unsupportedBefore);
    await view.unmount();

    // Gone: every NOT_FOUND gives one text, no banner and no new try, and
    // the picture goes away — also at the first read.
    mode = 'notfound';
    view = await show();
    expect(screen.getByText('This world is gone.')).toBeOnTheScreen();
    expect(screen.queryByText('Error.')).toBeNull();
    expect(screen.queryByText(/request_id/)).toBeNull();
    const goneBefore = invokeMock.mock.calls.length;
    await act(async () => {
      await jest.advanceTimersByTimeAsync(30_000);
    });
    expect(invokeMock.mock.calls.length).toBe(goneBefore);
    await fireEvent.press(screen.getByLabelText('Back'));
    expect(replaceMock).toHaveBeenCalledWith('/(tabs)/city');
    await view.unmount();

    // Gone also after a live picture: the access ends while the screen is
    // open, the one text stays and the picture goes away.
    mode = 'healthy';
    view = await show();
    await settle();
    expect(screen.getByText('Live.')).toBeOnTheScreen();
    mode = 'notfound';
    await act(async () => {
      await jest.advanceTimersByTimeAsync(5_000);
    });
    await settle();
    expect(screen.getByText('This world is gone.')).toBeOnTheScreen();
    expect(screen.queryByText(/Entries held: 1\./)).toBeNull();
    expect(screen.queryByText(/The last picture/)).toBeNull();
    await view.unmount();

    // A first load without a connection stays in loading and shows "No
    // connection, trying again" from the first failure on.
    mode = 'offline';
    view = await show();
    expect(screen.getByText('No connection, trying again')).toBeOnTheScreen();
    expect(screen.queryByText('Live.')).toBeNull();
    expect(screen.queryByText(/The last picture/)).toBeNull();
    await view.unmount();
  });

  // spec: UNDERSTORY-SURFACES-R030.6
  test('a first load without a connection tries again after 5 s, 10 s, 20 s and then every 30 s', async () => {
    mode = 'offline';
    await show();
    const policyCalls = () => callsFor(POLICY_OP).length;
    expect(policyCalls()).toBe(1);
    await act(async () => {
      await jest.advanceTimersByTimeAsync(5_000);
    });
    expect(policyCalls()).toBe(2);
    await act(async () => {
      await jest.advanceTimersByTimeAsync(5_000);
    });
    expect(policyCalls()).toBe(2);
    await act(async () => {
      await jest.advanceTimersByTimeAsync(5_000);
    });
    expect(policyCalls()).toBe(3);
    await act(async () => {
      await jest.advanceTimersByTimeAsync(15_000);
    });
    expect(policyCalls()).toBe(3);
    await act(async () => {
      await jest.advanceTimersByTimeAsync(5_000);
    });
    expect(policyCalls()).toBe(4);
    await act(async () => {
      await jest.advanceTimersByTimeAsync(30_000);
    });
    expect(policyCalls()).toBe(5);
    expect(screen.getByText('No connection, trying again')).toBeOnTheScreen();
  });

  // spec: UNDERSTORY-SURFACES-R030.6
  test('a first load that finds a connection opens the planet', async () => {
    mode = 'offline';
    await show();
    expect(screen.getByText('No connection, trying again')).toBeOnTheScreen();
    mode = 'healthy';
    await act(async () => {
      await jest.advanceTimersByTimeAsync(5_000);
    });
    await settle();
    expect(screen.getByText('Live.')).toBeOnTheScreen();
    expect(screen.getByText('The screen holds 1 entry and 0 bricks.')).toBeOnTheScreen();
  });

  // spec: UNDERSTORY-SURFACES-R030.6
  test('a lost connection keeps the picture and the reading goes on when the connection returns', async () => {
    mode = 'healthy';
    await show();
    await settle();
    expect(screen.getByText('Live.')).toBeOnTheScreen();
    mode = 'offline';
    await act(async () => {
      await jest.advanceTimersByTimeAsync(5_000);
    });
    await settle();
    expect(screen.getByText('No connection, trying again')).toBeOnTheScreen();
    expect(screen.getByText(/The last picture is \d+ s old\./)).toBeOnTheScreen();
    expect(screen.getByText(/Entries held: 1\./)).toBeOnTheScreen();
    mode = 'healthy';
    await act(async () => {
      await jest.advanceTimersByTimeAsync(5_000);
    });
    await settle();
    expect(screen.getByText('Live.')).toBeOnTheScreen();
    expect(screen.queryByText('No connection, trying again')).toBeNull();
  });

  // spec: UNDERSTORY-SURFACES-R030.7
  test('stops in the background and frees the view', async () => {
    // The dev console writes of this test stay out of the test log: the
    // bound outcome is the ring, the calls and the freed view.
    const consoleSpy = jest.spyOn(console, 'log').mockImplementation(() => {});
    const listeners: ((state: AppStateStatus) => void)[] = [];
    const addSpy = jest.spyOn(AppState, 'addEventListener');
    addSpy.mockImplementation(((type: 'change', handler: (state: AppStateStatus) => void) => {
      listeners.push(handler);
      return {
        remove: () => {
          const at = listeners.indexOf(handler);
          if (at >= 0) listeners.splice(at, 1);
        },
      };
    }) as unknown as typeof AppState.addEventListener);
    const fireAppState = (state: AppStateStatus): void => {
      for (const handler of [...listeners]) handler(state);
    };

    const view = await show();
    await settle();
    expect(screen.getByText('Live.')).toBeOnTheScreen();
    const callsBefore = invokeMock.mock.calls.length;

    // The app leaves the front: no call and no frame comes 1 s after.
    await act(async () => {
      fireAppState('background');
    });
    await act(async () => {
      await jest.advanceTimersByTimeAsync(30_000);
    });
    expect(invokeMock.mock.calls.length).toBe(callsBefore);

    // The app comes back and the reading goes on.
    await act(async () => {
      fireAppState('active');
    });
    await act(async () => {
      await jest.advanceTimersByTimeAsync(5_000);
    });
    await settle();
    expect(invokeMock.mock.calls.length).toBeGreaterThan(callsBefore);
    expect(screen.getByText('Live.')).toBeOnTheScreen();

    // Closing the screen frees the view: the reader closes and nothing is
    // read again.
    await view.unmount();
    const callsAfterClose = invokeMock.mock.calls.length;
    await act(async () => {
      await jest.advanceTimersByTimeAsync(30_000);
    });
    expect(invokeMock.mock.calls.length).toBe(callsAfterClose);
    expect(listeners).toHaveLength(0);

    // The ring of the session holds no world and no place: an entry holds
    // the operation, the code and the duration, and nothing else.
    const entries = readLog();
    expect(entries.length).toBeGreaterThan(0);
    for (const entry of entries) {
      expect(Object.keys(entry).sort()).toEqual(['code', 'ms', 'op']);
    }
    const ringText = JSON.stringify(entries);
    expect(ringText).not.toMatch(/earth-1|moon-a|51\.5|-0\.12/);

    // Entry 201 replaces the first.
    clearLog();
    for (let index = 1; index <= 201; index++) logCall(`op-${index}`, 'OK', index);
    const ring = readLog();
    expect(ring).toHaveLength(200);
    expect(ring[0]?.op).toBe('op-2');
    expect(ring[ring.length - 1]?.op).toBe('op-201');

    addSpy.mockRestore();
    consoleSpy.mockRestore();
  });
});
