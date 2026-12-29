import { redirectSystemPath } from '@/src/app/+native-intent';
import {
  clearPendingPlanetLink,
  notePendingPlanetLink,
  parsePlanetLink,
  peekPendingPlanetLink,
  planetLinkFromValues,
  planetRoutePath,
  takePlanetLinkRefusal,
  takePendingPlanetLink,
  type PlanetLink,
} from '@/src/lib/planet/link';

const LINK = 'understory://planet?world=earth-1&body=moon-a&at=51.5,-0.12,30';
const ROUTE = '/planet?world=earth-1&body=moon-a&at=51.5%2C-0.12%2C30';
const REFUSAL = { code: 'PLANET_LINK_INVALID', message: 'This link cannot be opened' };
const LINK_VALUES: PlanetLink = {
  world: 'earth-1',
  body: 'moon-a',
  at: { latitude: 51.5, longitude: -0.12, height: 30 },
};

beforeEach(() => {
  // A refusal or a waiting link a previous test left never rides into the next one.
  takePlanetLinkRefusal();
  takePendingPlanetLink();
});

describe('planet link', () => {
  // spec: UNDERSTORY-SURFACES-R030.1
  test('accepts three values and refuses everything else', () => {
    // A valid link opens the planet screen for exactly these three values.
    const accepted = parsePlanetLink(LINK);
    expect(accepted).toEqual({
      ok: true,
      link: { world: 'earth-1', body: 'moon-a', at: { latitude: 51.5, longitude: -0.12, height: 30 } },
    });
    if (!accepted.ok) throw new Error('the valid link must be accepted');
    expect(planetRoutePath(accepted.link)).toBe(ROUTE);

    // The system's door opens the screen for the link.
    expect(redirectSystemPath({ path: LINK, initial: true })).toBe(ROUTE);
    expect(redirectSystemPath({ path: '/planet?world=w&body=b&at=1,2,3', initial: false })).toBe(
      '/planet?world=w&body=b&at=1%2C2%2C3',
    );

    // A link with a further parameter is refused whole: a token is never used.
    expect(parsePlanetLink('understory://planet?world=w&body=b&at=1,2,3&token=secret')).toEqual({
      ok: false,
      code: 'PLANET_LINK_INVALID',
    });

    // A repeated parameter refuses the link whole.
    expect(parsePlanetLink('understory://planet?world=w&world=v&body=b&at=1,2,3')).toEqual({
      ok: false,
      code: 'PLANET_LINK_INVALID',
    });

    // A latitude outside its range refuses the link.
    expect(parsePlanetLink('understory://planet?world=w&body=b&at=91,0,0')).toEqual({
      ok: false,
      code: 'PLANET_LINK_INVALID',
    });

    // A value of 65 characters refuses the link; the boundaries hold.
    expect(parsePlanetLink(`understory://planet?world=${'w'.repeat(65)}&body=b&at=1,2,3`)).toEqual({
      ok: false,
      code: 'PLANET_LINK_INVALID',
    });
    expect(parsePlanetLink(`understory://planet?world=${'w'.repeat(64)}&body=b&at=90,180,10000000`).ok).toBe(true);
    expect(parsePlanetLink('understory://planet?world=w&body=b&at=-90,-180,-100000').ok).toBe(true);

    // A missing value, a wrong scheme, a wrong host and a malformed link refuse the link.
    expect(parsePlanetLink('understory://planet?world=w&body=b')).toEqual({ ok: false, code: 'PLANET_LINK_INVALID' });
    expect(parsePlanetLink('https://planet?world=w&body=b&at=1,2,3')).toEqual({
      ok: false,
      code: 'PLANET_LINK_INVALID',
    });
    expect(parsePlanetLink('understory://world?world=w&body=b&at=1,2,3')).toEqual({
      ok: false,
      code: 'PLANET_LINK_INVALID',
    });
    expect(parsePlanetLink('not a link')).toEqual({ ok: false, code: 'PLANET_LINK_INVALID' });

    // Each refusal lands on the start screen with the message and the code.
    expect(redirectSystemPath({ path: 'understory://planet?world=w&body=b&at=91,0,0', initial: true })).toBe('/');
    expect(takePlanetLinkRefusal()).toEqual(REFUSAL);
    // The refusal is taken once; the start screen shows the code, never a part of the link.
    expect(takePlanetLinkRefusal()).toBeNull();

    // A link that is not a planet link is left alone.
    expect(redirectSystemPath({ path: 'understory://settings', initial: false })).toBeUndefined();
    expect(redirectSystemPath({ path: null, initial: true })).toBeUndefined();
  });

  // spec: UNDERSTORY-SURFACES-R030.1
  test('the screen refuses a route without valid values', () => {
    expect(planetLinkFromValues('', '', '')).toEqual({ ok: false, code: 'PLANET_LINK_INVALID' });
    const accepted = planetLinkFromValues('earth-1', 'moon-a', '51.5,-0.12,30');
    expect(accepted).toEqual({
      ok: true,
      link: { world: 'earth-1', body: 'moon-a', at: { latitude: 51.5, longitude: -0.12, height: 30 } },
    });
    expect(planetLinkFromValues('earth-1', 'moon-a', '91,0,0')).toEqual({ ok: false, code: 'PLANET_LINK_INVALID' });
  });

  // spec: UNDERSTORY-SURFACES-R030.2
  test('goes on after the sign-in', () => {
    jest.useFakeTimers();
    try {
      // The link arrives while the person has no session: the door keeps
      // the parsed link in memory — one value, never the device storage —
      // and the gate is on its way to sign-in.
      expect(redirectSystemPath({ path: LINK, initial: false })).toBe(ROUTE);

      // After the sign-in the gate looks at the waiting link and opens the
      // planet of the link instead of Runs.
      const waited = peekPendingPlanetLink();
      expect(waited).toEqual(LINK_VALUES);
      if (waited === null) throw new Error('the waiting link must be there');
      expect(planetRoutePath(waited)).toBe(ROUTE);

      // The planet screen takes the link once when it opens; the taking
      // ends the wait, so a later sign-in opens Runs.
      expect(takePendingPlanetLink()).toEqual(LINK_VALUES);
      expect(takePendingPlanetLink()).toBeNull();
      expect(peekPendingPlanetLink()).toBeNull();

      // A newer link replaces the one that waits.
      const newer: PlanetLink = { world: 'earth-2', body: 'moon-b', at: { latitude: 1, longitude: 2, height: 3 } };
      notePendingPlanetLink(newer);
      expect(peekPendingPlanetLink()).toEqual(newer);
      takePendingPlanetLink();

      // The link stays at most ten minutes: at ten minutes it is still
      // there, and after eleven minutes it is gone and the gate opens Runs.
      notePendingPlanetLink(LINK_VALUES);
      jest.advanceTimersByTime(10 * 60 * 1000);
      expect(takePendingPlanetLink()).toEqual(LINK_VALUES);
      notePendingPlanetLink(LINK_VALUES);
      jest.advanceTimersByTime(11 * 60 * 1000);
      expect(peekPendingPlanetLink()).toBeNull();
      expect(takePendingPlanetLink()).toBeNull();

      // A sign-out drops the link; the person presses the button again.
      notePendingPlanetLink(LINK_VALUES);
      clearPendingPlanetLink();
      expect(peekPendingPlanetLink()).toBeNull();
      expect(takePendingPlanetLink()).toBeNull();
    } finally {
      jest.useRealTimers();
    }
  });
});
