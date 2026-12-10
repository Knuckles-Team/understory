import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import SettingsScreen from '@/src/app/settings';
import { getLastRegistryInfo } from '@/src/lib/arbora/client';
import { pingArbora } from '@/src/lib/arbora/ops';
import { useAuth } from '@/src/lib/auth/store';
import { getArboraBase } from '@/src/lib/settings';
import { captureAlerts } from './helpers/alert';

jest.mock('expo-router', () => ({ router: { push: jest.fn(), back: jest.fn() } }));
jest.mock('@/src/lib/auth/store', () => ({ useAuth: jest.fn() }));
jest.mock('@/src/lib/arbora/client', () => ({ getLastRegistryInfo: jest.fn() }));
jest.mock('@/src/lib/arbora/ops', () => ({ pingArbora: jest.fn() }));

const signOut = jest.fn(async () => undefined);

beforeEach(async () => {
  await AsyncStorage.clear();
  signOut.mockClear();
  (useAuth as jest.Mock).mockReturnValue({ email: 'a@example.org', displayName: 'Ada', signOut });
  (getLastRegistryInfo as jest.Mock).mockReturnValue({ digest: 'deadbeefcafe0123456789', apiVersion: 'v1' });
  (pingArbora as jest.Mock).mockResolvedValue({});
});

afterEach(() => {
  jest.restoreAllMocks();
});

describe('settings', () => {
  // spec: UNDERSTORY-SURFACES-R009
  test('shows the person and the identity provider of this build', async () => {
    await render(<SettingsScreen />);
    expect(screen.getByText('Ada')).toBeOnTheScreen();
    expect(screen.getByText('a@example.org')).toBeOnTheScreen();
    expect(screen.getByText(/identity provider · https:\/\/id\.example\.org/)).toBeOnTheScreen();
  });

  // spec: UNDERSTORY-SURFACES-R009
  test('tests the connection and reports the registry digest', async () => {
    await render(<SettingsScreen />);
    await act(async () => {
      await fireEvent.press(screen.getByText('Test connection'));
    });
    expect(pingArbora).toHaveBeenCalledTimes(1);
    expect(await screen.findByText(/Connected\. Registry digest deadbeefcafe/)).toBeOnTheScreen();
  });

  // spec: UNDERSTORY-SURFACES-R009
  test('uses the door of the build unless the person overrides it', async () => {
    await expect(getArboraBase()).resolves.toBe('https://door.example.org');
    await render(<SettingsScreen />);
    await fireEvent.changeText(screen.getByPlaceholderText('https://door.example.org'), 'https://other.example.org/');
    await act(async () => {
      await fireEvent.press(screen.getByText('Save'));
    });
    await expect(getArboraBase()).resolves.toBe('https://other.example.org');
  });

  // spec: UNDERSTORY-SURFACES-R009
  test('signs out only after confirmation', async () => {
    const alerts = captureAlerts();
    await render(<SettingsScreen />);
    await fireEvent.press(screen.getByText('Sign out'));
    expect(signOut).not.toHaveBeenCalled();
    alerts.press('Sign out');
    expect(signOut).toHaveBeenCalledTimes(1);
  });
});
