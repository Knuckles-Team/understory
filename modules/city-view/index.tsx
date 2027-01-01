import { requireNativeView } from 'expo';
import type { ComponentType, Ref } from 'react';
import type { NativeSyntheticEvent, StyleProp, ViewStyle } from 'react-native';

/** Why the page does not run: the system's web view is too old, or the phone took its memory back. */
export type StopReason = 'old' | 'memory';

export interface CityViewHandle {
  answer(script: string): Promise<void>;
}

export interface CityViewProps {
  ref?: Ref<CityViewHandle>;
  style?: StyleProp<ViewStyle>;
  /** Runs in the page before its own code. */
  hostScript: string;
  onAsked: (event: NativeSyntheticEvent<{ message: string }>) => void;
  onLink: (event: NativeSyntheticEvent<{ url: string }>) => void;
  onStopped: (event: NativeSyntheticEvent<{ reason: StopReason }>) => void;
}

/** The bundled city page under an address of the app itself. */
export const CityView: ComponentType<CityViewProps> = requireNativeView('CityView');
