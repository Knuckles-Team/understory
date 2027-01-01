import { Text } from 'react-native';
import { renderRouter, screen, waitFor } from 'expo-router/testing-library';
import RootLayout from '@/src/app/_layout';
import TabsLayout from '@/src/app/(tabs)/_layout';
import { getFreshAccessToken, loadTokens } from '@/src/lib/auth/tokens';
import { ArboraError } from '@/src/lib/arbora/client';
import { readOwnerApprovers, type OwnerApprovers } from '@/src/lib/arbora/ops';
import { notePendingPlanetLink, takePendingPlanetLink } from '@/src/lib/planet/link';
import { getDeployment, ConfigError } from '@/src/lib/config';
import { ownerApproversGet, standIn } from './helpers/stand-ins';

jest.mock('@/src/lib/auth/tokens', () => ({
  loadTokens: jest.fn(),
  getFreshAccessToken: jest.fn(),
  onAuthLost: () => () => undefined,
  exchangeCode: jest.fn(),
  clearTokens: jest.fn(),
}));

jest.mock('@/src/lib/config', () => {
  const actual = jest.requireActual('@/src/lib/config');
  return { ...actual, getDeployment: jest.fn(actual.getDeployment) };
});

// The root layout mounts the sign-in notices and opens the owner-approver
// question, which read the served wires once when the person is signed in
// (UNDERSTORY-SURFACES-R042, UNDERSTORY-SURFACES-R041); the gate tests
// stub the reads so no call leaves the device.
jest.mock('@/src/lib/arbora/ops', () => ({
  readPendingKinds: jest.fn(async () => null),
  readSecurityNotice: jest.fn(async () => null),
  readOwnerApprovers: jest.fn(async () => null),
}));

const loadTokensMock = loadTokens as jest.MockedFunction<typeof loadTokens>;
const freshMock = getFreshAccessToken as jest.MockedFunction<typeof getFreshAccessToken>;
const deploymentMock = getDeployment as jest.MockedFunction<typeof getDeployment>;
const ownerMock = readOwnerApprovers as jest.MockedFunction<typeof readOwnerApprovers>;

const stub = (label: string) =>
  function Stub() {
    return <Text>{label}</Text>;
  };

const routes = {
  _layout: RootLayout,
  index: stub('index'),
  'sign-in': stub('sign-in screen'),
  planet: stub('planet screen'),
  '(tabs)/_layout': TabsLayout,
  '(tabs)/runs': stub('runs screen'),
  '(tabs)/approvals': stub('approvals screen'),
  '(tabs)/chat': stub('chat screen'),
  '(tabs)/activity': stub('activity screen'),
  '(tabs)/city': stub('city screen'),
  pages: stub('pages screen'),
  'owner-approvers': stub('owner-approvers screen'),
  settings: stub('settings screen'),
  'task/[id]': stub('task screen'),
  'session/[id]': stub('session screen'),
  'elevation/new': stub('elevation screen'),
};

const mockOffer = jest.fn();
jest.mock('@/src/lib/city/host', () => ({ readCityOffer: () => mockOffer(), cityBundled: () => true }));

const session = { accessToken: 'at', refreshToken: 'rt', expiresAt: Date.now() + 600_000, scope: null, claims: {} };

beforeEach(() => {
  loadTokensMock.mockReset();
  mockOffer.mockReset();
  mockOffer.mockResolvedValue('on');
  freshMock.mockReset();
  freshMock.mockResolvedValue('at');
  ownerMock.mockReset();
  ownerMock.mockResolvedValue(null);
  // A waiting link a previous test left never rides into the next one.
  takePendingPlanetLink();
  const actual = jest.requireActual<typeof import('@/src/lib/config')>('@/src/lib/config');
  deploymentMock.mockReset();
  deploymentMock.mockImplementation(actual.getDeployment);
});

describe('session gate', () => {
  // spec: UNDERSTORY-ACCESS-R004
  test('sends a signed-out person to sign-in', async () => {
    loadTokensMock.mockResolvedValue(null);
    await renderRouter(routes, { initialUrl: '/runs' });
    expect(await screen.findByText('sign-in screen')).toBeOnTheScreen();
    expect(screen).toHavePathname('/sign-in');
  });

  // spec: UNDERSTORY-ACCESS-R004
  test('sends a signed-in person from sign-in to the chat tab', async () => {
    loadTokensMock.mockResolvedValue(session);
    await renderRouter(routes, { initialUrl: '/sign-in' });
    expect(await screen.findByText('chat screen')).toBeOnTheScreen();
    expect(screen).toHavePathname('/chat');
  });

  // spec: UNDERSTORY-SURFACES-R030.2
  test('opens the planet a link named before the sign-in', async () => {
    loadTokensMock.mockResolvedValue(session);
    notePendingPlanetLink({
      world: 'earth-1',
      body: 'moon-a',
      at: { latitude: 51.5, longitude: -0.12, height: 30 },
    });
    await renderRouter(routes, { initialUrl: '/sign-in' });
    expect(await screen.findByText('planet screen')).toBeOnTheScreen();
    expect(screen).toHavePathname('/planet');
  });

  // spec: UNDERSTORY-ACCESS-R001.2
  test('shows the configuration problem instead of any screen', async () => {
    loadTokensMock.mockResolvedValue(session);
    deploymentMock.mockImplementation(() => {
      throw new ConfigError('CONFIG_MISSING', 'This build is missing UNDERSTORY_ARBORA_URL.');
    });
    await renderRouter(routes, { initialUrl: '/runs' });
    expect(await screen.findByText('CONFIG_MISSING')).toBeOnTheScreen();
    expect(screen.queryByText('runs screen')).toBeNull();
  });
});

describe('navigation', () => {
  // spec: UNDERSTORY-SURFACES-R001
  test('offers the five tabs in order', async () => {
    loadTokensMock.mockResolvedValue(session);
    await renderRouter(routes, { initialUrl: '/runs' });
    await screen.findByText('runs screen');
    const labels = ['Chat', 'Approvals', 'Runs', 'Activity', 'City'];
    const shown = screen.getAllByText(new RegExp(`^(${labels.join('|')})$`)).map((tab) => tab.props.children);
    expect(shown).toEqual(labels);
  });

  // spec: UNDERSTORY-SURFACES-R008.3
  test('has no place for a city that this arbora does not have', async () => {
    mockOffer.mockResolvedValue('off');
    loadTokensMock.mockResolvedValue(session);
    await renderRouter(routes, { initialUrl: '/runs' });
    await screen.findByText('runs screen');
    await waitFor(() => expect(screen.queryByText('City')).toBeNull());
    expect(screen.getByText('Activity')).toBeOnTheScreen();
  });

  // spec: UNDERSTORY-SURFACES-R001
  test('opens task detail, the elevation request and settings as routes', async () => {
    loadTokensMock.mockResolvedValue(session);
    for (const [url, label] of [
      ['/task/t-1', 'task screen'],
      ['/elevation/new', 'elevation screen'],
      ['/settings', 'settings screen'],
    ] as const) {
      await renderRouter(routes, { initialUrl: url });
      expect(await screen.findByText(label)).toBeOnTheScreen();
      expect(screen).toHavePathname(url);
    }
  });
});

describe('the owner-approver question opens after sign-in', () => {
  // spec: UNDERSTORY-SURFACES-R041
  test('the first owner is shown the question while it is unanswered', async () => {
    loadTokensMock.mockResolvedValue(session);
    ownerMock.mockResolvedValue(
      standIn('owner-approvers-get', ownerApproversGet()) as unknown as OwnerApprovers,
    );
    await renderRouter(routes, { initialUrl: '/runs' });
    expect(await screen.findByText('owner-approvers screen')).toBeOnTheScreen();
    expect(screen).toHavePathname('/owner-approvers');
  });

  // spec: UNDERSTORY-SURFACES-R041
  test('a caller who may not read the question sees nothing', async () => {
    loadTokensMock.mockResolvedValue(session);
    ownerMock.mockRejectedValue(
      new ArboraError('SCOPE_DENIED', 403, false, {}, 'The caller lacks the scope of the operation.'),
    );
    await renderRouter(routes, { initialUrl: '/runs' });
    expect(await screen.findByText('runs screen')).toBeOnTheScreen();
    expect(screen.queryByText('owner-approvers screen')).toBeNull();
    expect(screen).toHavePathname('/runs');
  });
});
