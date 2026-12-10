import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

/**
 * Local notifications for runs and approvals. True server push (FCM) arrives
 * with the messaging fleet; until then Understory watches the door while it is
 * alive and posts local notifications on state changes.
 */

const CHANNEL_ID = 'understory';

let configured = false;

export function ensureNotificationConfig(): void {
  if (configured) return;
  configured = true;
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: false,
      shouldSetBadge: false,
    }),
  });
  if (Platform.OS === 'android') {
    void Notifications.setNotificationChannelAsync(CHANNEL_ID, {
      name: 'Understory',
      importance: 6 as Notifications.AndroidImportance, // AndroidImportance.HIGH; the enum's star re-export is invisible to the import resolver
      vibrationPattern: [0, 250, 250, 250],
      lightColor: '#04bd88',
    }).catch(() => {
      // channel creation is best effort
    });
  }
}

export async function ensureNotificationPermissions(): Promise<boolean> {
  ensureNotificationConfig();
  try {
    const current = await Notifications.getPermissionsAsync();
    if (current.granted) return true;
    const requested = await Notifications.requestPermissionsAsync();
    return Boolean(requested.granted);
  } catch {
    return false;
  }
}

export async function notify(title: string, body: string, data?: Record<string, string>): Promise<void> {
  try {
    ensureNotificationConfig();
    await Notifications.scheduleNotificationAsync({
      content: { title, body, data: data ?? {} },
      trigger: null,
    });
  } catch {
    // notifications are best effort; never break a screen over them
  }
}
