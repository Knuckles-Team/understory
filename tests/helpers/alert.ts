import { Alert, type AlertButton } from 'react-native';

/** Capture Alert.alert calls; `press` taps a button of the last dialog by its label. */
export function captureAlerts() {
  const spy = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
  return {
    spy,
    lastMessage(): string {
      return String(spy.mock.calls.at(-1)?.[1] ?? '');
    },
    press(label: string): void {
      const buttons = (spy.mock.calls.at(-1)?.[2] ?? []) as AlertButton[];
      const button = buttons.find((b) => b.text === label);
      if (!button?.onPress) throw new Error(`no "${label}" button in the last dialog`);
      button.onPress();
    },
  };
}
