import AsyncStorage from '@react-native-async-storage/async-storage';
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
