import AsyncStorage from '@react-native-async-storage/async-storage';
import { fireEvent, render, screen } from '@testing-library/react-native';
import PagesScreen from '@/src/app/pages';

jest.mock('expo-router', () => ({
  router: { push: jest.fn() },
}));

jest.mock('react-native-webview', () => {
  const { Text } = jest.requireActual<typeof import('react-native')>('react-native');
  return {
    WebView: ({
      source,
      originWhitelist,
    }: {
      source: { uri: string };
      originWhitelist?: string[];
    }) => {
      return (
        <Text>{`webview ${source.uri} whitelist ${(originWhitelist ?? []).join(' ')}`}</Text>
      );
    },
  };
});

beforeEach(async () => {
  await AsyncStorage.clear();
});

describe('hosted surfaces', () => {
  // spec: UNDERSTORY-SURFACES-R010
  // Declared first on purpose: the settings module caches its load for the
  // whole test file, and a surface saved by a later test would replace the
  // setup form this refusal needs.
  test('refuses a surface outside the door origin', async () => {
    await render(<PagesScreen />);
    await fireEvent.changeText(await screen.findByPlaceholderText('https://…'), 'https://elsewhere.example.org/evidence/');
    await fireEvent.press(screen.getByText('Save & open'));
    expect(await screen.findByText('SURFACE_ORIGIN_REFUSED')).toBeOnTheScreen();
    // Refused means never loaded: no web view and nothing stored.
    expect(screen.queryByText(/webview /)).toBeNull();
    expect(await AsyncStorage.getItem('understory.settings.v1')).toBeNull();
  });

  // spec: UNDERSTORY-SURFACES-R008
  test('saves a surface URL on the device and opens it in the web view', async () => {
    await render(<PagesScreen />);
    await fireEvent.changeText(await screen.findByPlaceholderText('https://…'), 'https://door.example.org/evidence/');
    await fireEvent.press(screen.getByText('Save & open'));
    expect(
      await screen.findByText('webview https://door.example.org/evidence/ whitelist https://door.example.org understory://*'),
    ).toBeOnTheScreen();
    const stored = JSON.parse((await AsyncStorage.getItem('understory.settings.v1')) as string);
    expect(stored.evidenceUrl).toBe('https://door.example.org/evidence/');
  });

  // spec: UNDERSTORY-SURFACES-R008
  test('offers the evidence and markets slots', async () => {
    await render(<PagesScreen />);
    for (const label of ['Evidence', 'Markets']) expect(await screen.findAllByText(label)).not.toHaveLength(0);
  });
});
