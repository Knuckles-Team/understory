import AsyncStorage from '@react-native-async-storage/async-storage';
import { originOf } from './auth/discovery';
import { getDeployment } from './config';

const KEY = 'understory.settings.v1';

export interface Settings {
  /** Override of the door URL; empty means the URL this build was configured with. */
  arboraBase: string;
  /** Optional hosted surfaces loaded in the City tab's WebView. */
  cityUrl: string;
  evidenceUrl: string;
  marketsUrl: string;
}

export const DEFAULT_SETTINGS: Settings = {
  arboraBase: '',
  cityUrl: '',
  evidenceUrl: '',
  marketsUrl: '',
};

let cached: Settings | null = null;

export async function loadSettings(): Promise<Settings> {
  if (cached) return cached;
  try {
    const raw = await AsyncStorage.getItem(KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : null;
    cached = parsed && typeof parsed === 'object'
      ? { ...DEFAULT_SETTINGS, ...(parsed as Partial<Settings>) }
      : { ...DEFAULT_SETTINGS };
  } catch {
    cached = { ...DEFAULT_SETTINGS };
  }
  return cached;
}

export async function saveSettings(patch: Partial<Settings>): Promise<Settings> {
  const current = await loadSettings();
  const next: Settings = { ...current, ...patch };
  cached = next;
  await AsyncStorage.setItem(KEY, JSON.stringify(next));
  return next;
}

export async function getArboraBase(): Promise<string> {
  const settings = await loadSettings();
  const override = settings.arboraBase.trim();
  return (override || getDeployment().arboraUrl).replace(/\/+$/, '');
}

/** The refusal code of a hosted surface outside the door's origin. */
export const SURFACE_ORIGIN_REFUSED = 'SURFACE_ORIGIN_REFUSED';

/** A hosted surface whose origin differs from the door's origin. */
export class SurfaceOriginError extends Error {
  readonly code = SURFACE_ORIGIN_REFUSED;

  constructor(message: string) {
    super(message);
    this.name = 'SurfaceOriginError';
  }
}

/**
 * A surface URL must live on the door's origin (UNDERSTORY-SURFACES-R010):
 * the trimmed URL's origin has to equal the door's origin, or the surface
 * is refused and never loaded. Returns the trimmed URL when it passes.
 */
export async function checkSurfaceUrl(url: string): Promise<string> {
  const trimmed = url.trim();
  const door = originOf(await getArboraBase());
  const origin = originOf(trimmed);
  if (!origin || origin !== door) {
    throw new SurfaceOriginError(
      `A surface must live on the door's origin (${door || 'unset'}); this URL does not.`,
    );
  }
  return trimmed;
}
