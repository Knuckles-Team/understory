import Constants from 'expo-constants';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import type { NativeSyntheticEvent } from 'react-native';
import { router } from 'expo-router';
import { takePendingPlanetLink, takePlanetLinkRefusal } from '@/src/lib/planet/link';
import { ArboraError, invoke } from '@/src/lib/arbora/client';
import { HOST_SCRIPT, answerCity, readCityOffer } from '@/src/lib/city/host';
import type { StopReason } from '@/modules/city-view';
import CityScreen from '@/src/app/(tabs)/city';

const pushMock = router.push as jest.Mock;

type CityProps = import('@/modules/city-view').CityViewProps;

/** What the screen hands the native view, newest last. */
const mockViews: CityProps[] = [];

jest.mock('@/src/lib/arbora/client', () => ({ ...jest.requireActual('@/src/lib/arbora/client'), invoke: jest.fn() }));
const invokeMock = invoke as jest.MockedFunction<typeof invoke>;

jest.mock('expo-router', () => ({
  router: { push: jest.fn() },
}));

jest.mock('@/modules/city-view', () => {
  const { Text } = jest.requireActual<typeof import('react-native')>('react-native');
  return {
    CityView: (props: CityProps) => {
      mockViews.push(props);
      return <Text>the city page</Text>;
    },
  };
});

beforeEach(async () => {
  await AsyncStorage.clear();
  pushMock.mockClear();
  invokeMock.mockReset();
  mockViews.length = 0;
  // The waiting link and the refusal of the last test end with the test.
  takePendingPlanetLink();
  takePlanetLinkRefusal();
});

/** The answer the page gets for one message, as its own code would read it. */
async function asked(message: object, yes = true): Promise<unknown> {
  const confirm = jest.fn(async () => yes);
  const script = await answerCity(JSON.stringify({ id: 7, params: {}, ...message }), confirm);
  const got = jest.fn();
  new Function('window', script ?? '')({ __cityAnswer: got });
  expect(got.mock.calls[0]?.[0]).toBe(7);
  return got.mock.calls[0]?.[1];
}

describe('city', () => {
  // spec: UNDERSTORY-SURFACES-R008.2
  test('opens the bundled city without an address and answers it through arbora', async () => {
    await render(<CityScreen />);
    expect(await screen.findByText('the city page')).toBeOnTheScreen();
    expect(mockViews[0]?.hostScript).toBe(HOST_SCRIPT);
    expect(HOST_SCRIPT).not.toMatch(/token|bearer/i);
    invokeMock.mockResolvedValueOnce({ seed: 4 });
    expect(await asked({ op: 'fleet.city.rules' })).toEqual({ result: { seed: 4 } });
  });

  // spec: UNDERSTORY-SURFACES-R008.2
  test('calls only what the package lists and never decides an approval', async () => {
    expect(await asked({ op: 'secrets.read' })).toEqual({ error: { code: 'REFUSED' } });
    expect(await asked({ op: 'approvals.decide' })).toMatchObject({ error: { code: 'REFUSED' } });
    expect(await answerCity('{"no": "call"}', async () => true)).toBeNull();
    expect(invokeMock).not.toHaveBeenCalled();
  });

  // spec: UNDERSTORY-SURFACES-R008.2
  test('a held change runs only after the yes of the person', async () => {
    const held = new ArboraError('CONFIRMATION_REQUIRED', 428, false, { plan_ref: 'plan-1' }, 'Confirm.');
    invokeMock.mockRejectedValueOnce(held);
    expect(await asked({ op: 'fleet.city.edit_layer.put' }, false)).toEqual({ error: { code: 'REFUSED', detail: 'CANCELLED' } });
    expect(invokeMock).toHaveBeenCalledTimes(1);
    invokeMock.mockRejectedValueOnce(held).mockResolvedValueOnce({ version: 2 });
    expect(await asked({ op: 'fleet.city.edit_layer.put' })).toEqual({ result: { version: 2 } });
    expect(invokeMock).toHaveBeenLastCalledWith('fleet.city.edit_layer.put', {}, expect.objectContaining({ planRef: 'plan-1' }));
  });

  // spec: UNDERSTORY-SURFACES-R008.3
  test('the city has its place only where arbora offers it to this person', async () => {
    expect([await readCityOffer(), invokeMock.mock.calls.length]).toEqual(['off', 0]); // a build without the city
    jest.replaceProperty(Constants, 'expoConfig', { name: 'Understory', slug: 'understory', extra: { city: true } });
    const answers: [number | null, string][] = [[null, 'on'], [404, 'off'], [403, 'off'], [0, 'unknown']];
    for (const [status, offer] of answers) {
      if (status === null) invokeMock.mockResolvedValueOnce({});
      else invokeMock.mockRejectedValueOnce(new ArboraError('CODE', status, false, {}, 'No.'));
      expect([status, await readCityOffer()]).toEqual([status, offer]);
    }
    jest.restoreAllMocks();
  });

  // spec: UNDERSTORY-SURFACES-R030.7
  test('a planet link in the page opens the planet screen', async () => {
    await render(<CityScreen />);
    const follow = (url: string) =>
      act(() => mockViews.at(-1)?.onLink({ nativeEvent: { url } } as NativeSyntheticEvent<{ url: string }>));

    // A valid planet link never loads in the page: like every link it waits
    // for the sign-in, and the app opens the planet screen for its three
    // values through the same route the system's door uses.
    await follow('understory://planet?world=earth-1&body=moon-a&at=51.5,-0.12,30');
    expect(pushMock).toHaveBeenCalledWith('/planet?world=earth-1&body=moon-a&at=51.5%2C-0.12%2C30');
    const pending = takePendingPlanetLink();
    expect(pending?.world).toBe('earth-1');
    expect(pending?.body).toBe('moon-a');
    expect(pending?.at).toEqual({ latitude: 51.5, longitude: -0.12, height: 30 });

    // A refused link leaves its code for the start screen, never a part of
    // the link, and never loads in the page.
    await follow('understory://planet?world=bad%20value&body=moon-a&at=51.5,-0.12,30');
    expect(pushMock).toHaveBeenLastCalledWith('/');
    expect(takePlanetLinkRefusal()?.code).toBe('PLANET_LINK_INVALID');

    // No other address leads anywhere.
    const calls = pushMock.mock.calls.length;
    await follow('understory://other');
    await follow('https://door.example.org/page');
    expect(pushMock).toHaveBeenCalledTimes(calls);
  });

  // spec: UNDERSTORY-SURFACES-R008.2
  test('a stopped city says why and opens again', async () => {
    await render(<CityScreen />);
    await act(() => mockViews.at(-1)?.onStopped({ nativeEvent: { reason: 'memory' } } as NativeSyntheticEvent<{ reason: StopReason }>));
    expect(screen.getByText(/needed the memory/)).toBeOnTheScreen();
    expect(screen.queryByText('the city page')).toBeNull();
    await fireEvent.press(screen.getByLabelText('Build the city again'));
    expect(screen.getByText('the city page')).toBeOnTheScreen();
  });
});
