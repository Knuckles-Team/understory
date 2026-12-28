import { Text } from 'react-native';
import { renderRouter, screen } from 'expo-router/testing-library';
import RootLayout from '@/src/app/_layout';
import TabsLayout from '@/src/app/(tabs)/_layout';
import { getFreshAccessToken, loadTokens } from '@/src/lib/auth/tokens';
import { getDeployment, ConfigError } from '@/src/lib/config';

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

// The root layout mounts the sign-in notices, which read the two served
// notices once when the person is signed in (UNDERSTORY-SURFACES-R042);
// the gate tests stub the reads so no call leaves the device.
jest.mock('@/src/lib/arbora/ops', () => ({
  readPendingKinds: jest.fn(async () => null),
  readSecurityNotice: jest.fn(async () => null),
}));

const loadTokensMock = loadTokens as jest.MockedFunction<typeof loadTokens>;
const freshMock = getFreshAccessToken as jest.MockedFunction<typeof getFreshAccessToken>;
const deploymentMock = getDeployment as jest.MockedFunction<typeof getDeployment>;

const stub = (label: string) =>
  function Stub() {
    return <Text>{label}</Text>;
  };

const routes = {
  _layout: RootLayout,
  index: stub('index'),
  'sign-in': stub('sign-in screen'),
  '(tabs)/_layout': TabsLayout,
  '(tabs)/runs': stub('runs screen'),
  '(tabs)/approvals': stub('approvals screen'),
  '(tabs)/chat': stub('chat screen'),
  '(tabs)/activity': stub('activity screen'),
  '(tabs)/city': stub('city screen'),
  settings: stub('settings screen'),
  'task/[id]': stub('task screen'),
  'elevation/new': stub('elevation screen'),
};

const session = { accessToken: 'at', refreshToken: 'rt', expiresAt: Date.now() + 600_000, scope: null, claims: {} };

beforeEach(() => {
  loadTokensMock.mockReset();
  freshMock.mockReset();
  freshMock.mockResolvedValue('at');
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
  test('sends a signed-in person from sign-in to the runs tab', async () => {
    loadTokensMock.mockResolvedValue(session);
    await renderRouter(routes, { initialUrl: '/sign-in' });
    expect(await screen.findByText('runs screen')).toBeOnTheScreen();
    expect(screen).toHavePathname('/runs');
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
    const labels = ['Runs', 'Approvals', 'Chat', 'Activity', 'City'];
    for (const label of labels) expect(screen.getByText(label)).toBeOnTheScreen();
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
