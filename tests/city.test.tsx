import AsyncStorage from '@react-native-async-storage/async-storage';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { router } from 'expo-router';
import { takePendingPlanetLink, takePlanetLinkRefusal } from '@/src/lib/planet/link';
import { saveSettings } from '@/src/lib/settings';
import CityScreen from '@/src/app/(tabs)/city';

const pushMock = router.push as jest.Mock;

/** The load handlers the page hands the web view, newest last. */
const mockLoadHandlers: ((event: { url: string }) => boolean)[] = [];

jest.mock('expo-router', () => ({
  router: { push: jest.fn() },
}));

jest.mock('react-native-webview', () => {
  const { Text } = jest.requireActual<typeof import('react-native')>('react-native');
  return {
    WebView: ({
      source,
      originWhitelist,
      onShouldStartLoadWithRequest,
    }: {
      source: { uri: string };
      originWhitelist?: string[];
      onShouldStartLoadWithRequest?: (event: { url: string }) => boolean;
    }) => {
      if (onShouldStartLoadWithRequest) mockLoadHandlers.push(onShouldStartLoadWithRequest);
      return (
        <Text>{`webview ${source.uri} whitelist ${(originWhitelist ?? []).join(' ')}`}</Text>
      );
    },
  };
});

beforeEach(async () => {
  await AsyncStorage.clear();
  pushMock.mockClear();
  mockLoadHandlers.length = 0;
  // The waiting link and the refusal of the last test end with the test.
  takePendingPlanetLink();
  takePlanetLinkRefusal();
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
    expect(
      await screen.findByText('webview https://door.example.org/city/ whitelist https://door.example.org understory://*'),
    ).toBeOnTheScreen();
    const stored = JSON.parse((await AsyncStorage.getItem('understory.settings.v1')) as string);
    expect(stored.cityUrl).toBe('https://door.example.org/city/');
  });

  // spec: UNDERSTORY-SURFACES-R008
  test('offers the city, evidence and markets slots', async () => {
    await render(<CityScreen />);
    for (const label of [/City/, /Evidence/, /Markets/]) expect(await screen.findByText(label)).toBeOnTheScreen();
  });

  // spec: UNDERSTORY-SURFACES-R030.7
  test('a planet link in the page opens the planet screen', async () => {
    // The settings module caches its load for the whole test file, so the
    // surface is saved directly instead of through the setup form.
    await saveSettings({ cityUrl: 'https://door.example.org/city/' });
    await render(<CityScreen />);
    expect(await screen.findByText(/webview https:\/\/door\.example\.org\/city\//)).toBeOnTheScreen();
    const handler = mockLoadHandlers[mockLoadHandlers.length - 1];
    expect(handler).toBeDefined();

    // A valid planet link never loads in the page: like every link it waits
    // for the sign-in, and the app opens the planet screen for its three
    // values through the same route the system's door uses.
    expect(handler?.({ url: 'understory://planet?world=earth-1&body=moon-a&at=51.5,-0.12,30' })).toBe(false);
    expect(pushMock).toHaveBeenCalledWith('/planet?world=earth-1&body=moon-a&at=51.5%2C-0.12%2C30');
    const pending = takePendingPlanetLink();
    expect(pending?.world).toBe('earth-1');
    expect(pending?.body).toBe('moon-a');
    expect(pending?.at).toEqual({ latitude: 51.5, longitude: -0.12, height: 30 });

    // A refused link leaves its code for the start screen, never a part of
    // the link, and never loads in the page.
    expect(handler?.({ url: 'understory://planet?world=bad%20value&body=moon-a&at=51.5,-0.12,30' })).toBe(false);
    expect(pushMock).toHaveBeenLastCalledWith('/');
    expect(takePlanetLinkRefusal()?.code).toBe('PLANET_LINK_INVALID');

    // Any other link of the scheme never loads in the page either; a page
    // origin loads as usual.
    expect(handler?.({ url: 'understory://other' })).toBe(false);
    expect(handler?.({ url: 'https://door.example.org/page' })).toBe(true);
  });
});
