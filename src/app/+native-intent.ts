import {
  notePendingPlanetLink,
  notePlanetLinkRefusal,
  parsePlanetLink,
  planetRoutePath,
} from '@/src/lib/planet/link';

/**
 * The system's door to the app (UNDERSTORY-SURFACES-R030.1). Expo Router
 * hands every incoming link here before it navigates. A planet link opens
 * the planet screen for exactly its three values; a refused link opens the
 * start screen and leaves its code there to show, never an empty planet.
 * Any other link is left alone. The app shows and logs no part of a
 * refused link.
 *
 * A valid link also waits in memory for the sign-in (UNDERSTORY-SURFACES-
 * R030.2): when the person has no session the gate sends them to sign-in,
 * and after the sign-in the gate opens the planet the link named instead
 * of Runs. The link never chooses the door, the account or the provider.
 */

/** The link claims the planet host and nothing else: `understory://planet?…` or the route form. */
const PLANET_URL = /^understory:\/\/planet(?=[/?]|$)/i;
const PLANET_PATH = /^\/planet(?=[/?]|$)/;

function asPlanetLinkUrl(path: string): string | null {
  if (PLANET_URL.test(path)) return path;
  if (PLANET_PATH.test(path)) return `understory://planet${path.slice('/planet'.length)}`;
  return null;
}

export function redirectSystemPath({ path }: { path: string | null; initial: boolean }): string | null | undefined {
  if (!path) return undefined;
  const url = asPlanetLinkUrl(path);
  if (!url) return undefined;
  const parsed = parsePlanetLink(url);
  if (!parsed.ok) {
    notePlanetLinkRefusal();
    return '/';
  }
  notePendingPlanetLink(parsed.link);
  return planetRoutePath(parsed.link);
}
