import { router } from 'expo-router';
import {
  notePendingPlanetLink,
  notePlanetLinkRefusal,
  parsePlanetLink,
  planetRoutePath,
} from './link';

/** A planet link claims the planet host and nothing else. */
const PLANET_URL = /^understory:\/\/planet(?=[/?]|$)/i;
const PLANET_SCHEME = /^understory:\/\//i;

/**
 * The City page hands a planet link to the app (UNDERSTORY-SURFACES-R030.7):
 * the page's button opens `understory://planet?…` and the app opens its own
 * planet screen for exactly those three values, through the same seam the
 * system's door uses. The link never loads in the page, and the app shows
 * and logs no part of a refused link. Any other link of the scheme never
 * loads in the page either; a page origin loads as usual.
 */
export function shouldStartLoad(url: string): boolean {
  if (!PLANET_SCHEME.test(url)) return true;
  if (!PLANET_URL.test(url)) return false;
  const parsed = parsePlanetLink(url);
  if (!parsed.ok) {
    notePlanetLinkRefusal();
    router.push('/');
    return false;
  }
  notePendingPlanetLink(parsed.link);
  router.push(planetRoutePath(parsed.link));
  return false;
}
