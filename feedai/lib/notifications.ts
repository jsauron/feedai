import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

export async function ensureNotificationPermission(): Promise<boolean> {
  const { status: existing } = await Notifications.getPermissionsAsync();
  if (existing === 'granted') return true;

  const { status } = await Notifications.requestPermissionsAsync({
    ios: {
      allowAlert: true,
      allowSound: true,
      allowBadge: false,
    },
  });
  return status === 'granted';
}

export async function schedulePostReminder(
  publicationIndex: number,
  date: Date,
  isCarousel = false,
): Promise<string> {
  const granted = await ensureNotificationPermission();
  if (!granted) {
    throw new Error(
      'Autorise les notifications FeedAI dans Réglages → Notifications pour planifier un rappel.',
    );
  }

  const minDelay = Date.now() + 90_000;
  if (date.getTime() < minDelay) {
    throw new Error('Choisis une date au moins dans 2 minutes.');
  }

  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('publish-reminders', {
      name: 'Rappels publication',
      importance: Notifications.AndroidImportance.HIGH,
      sound: 'default',
    });
  }

  const label = isCarousel ? 'carrousel' : 'photo';
  return Notifications.scheduleNotificationAsync({
    content: {
      title: `FeedAI — Publication ${publicationIndex + 1} (${label})`,
      body: 'Ouvre Instagram et publie la prochaine publication de ton feed.',
      sound: true,
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.DATE,
      date,
      channelId: Platform.OS === 'android' ? 'publish-reminders' : undefined,
    },
  });
}

export async function cancelPostReminder(notificationId: string | null): Promise<void> {
  if (!notificationId) return;
  try {
    await Notifications.cancelScheduledNotificationAsync(notificationId);
  } catch {
    /* notification déjà déclenchée ou supprimée */
  }
}
