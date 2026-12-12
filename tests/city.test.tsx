import AsyncStorage from '@react-native-async-storage/async-storage';
import { fireEvent, render, screen } from '@testing-library/react-native';
import CityScreen from '@/src/app/(tabs)/city';

jest.mock('react-native-webview', () => {
  const { Text } = jest.requireActual<typeof import('react-native')>('react-native');
  return {
    WebView: ({
      source,
      originWhitelist,
    }: {
      source: { uri: string };
      originWhitelist?: string[];
    }) => (
      <Text>{`webview ${source.uri} whitelist ${(originWhitelist ?? []).join(' ')}`}</Text>
    ),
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
    await render(<CityScreen />);
    await fireEvent.changeText(await screen.findByPlaceholderText('https://…'), 'https://elsewhere.example.org/city/');
    await fireEvent.press(screen.getByText('Save & open'));
    expect(await screen.findByText('SURFACE_ORIGIN_REFUSED')).toBeOnTheScreen();
    // Refused means never loaded: no web view and nothing stored.
    expect(screen.queryByText(/webview /)).toBeNull();
    expect(await AsyncStorage.getItem('understory.settings.v1')).toBeNull();
  });

  // spec: UNDERSTORY-SURFACES-R008
  test('saves a surface URL on the device and opens it in the web view', async () => {
    await render(<CityScreen />);
    await fireEvent.changeText(await screen.findByPlaceholderText('https://…'), 'https://door.example.org/city/');
    await fireEvent.press(screen.getByText('Save & open'));
    expect(await screen.findByText('webview https://door.example.org/city/ whitelist https://door.example.org')).toBeOnTheScreen();
    const stored = JSON.parse((await AsyncStorage.getItem('understory.settings.v1')) as string);
    expect(stored.cityUrl).toBe('https://door.example.org/city/');
  });

  // spec: UNDERSTORY-SURFACES-R008
  test('offers the city, evidence and markets slots', async () => {
    await render(<CityScreen />);
    for (const label of [/City/, /Evidence/, /Markets/]) expect(await screen.findByText(label)).toBeOnTheScreen();
  });
});
