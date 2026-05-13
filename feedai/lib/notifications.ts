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

  const { status } = await Notifications.requestPermissionsAsync();
  return status === 'granted';
}

export async function schedulePostReminder(
  photoIndex: number,
  date: Date,
): Promise<string> {
  const granted = await ensureNotificationPermission();
  if (!granted) {
    throw new Error('Autorise les notifications pour planifier un rappel.');
  }

  if (date.getTime() <= Date.now() + 60_000) {
    throw new Error('Choisis une date au moins 1 minute dans le futur.');
  }

  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('publish-reminders', {
      name: 'Rappels publication',
      importance: Notifications.AndroidImportance.DEFAULT,
    });
  }

  return Notifications.scheduleNotificationAsync({
    content: {
      title: `FeedAI — Photo ${photoIndex + 1} à publier`,
      body: 'Ouvre Instagram et publie la prochaine photo de ton feed harmonisé.',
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
  await Notifications.cancelScheduledNotificationAsync(notificationId);
}
