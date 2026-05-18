import Constants from 'expo-constants';
import * as Notifications from 'expo-notifications';
import * as Linking from 'expo-linking';
import { Platform } from 'react-native';

import { REMINDER_HOURS_BEFORE_PUBLICATION } from '@/constants/publish-plans';
import { formatScheduleFr, getReminderDate } from '@/lib/publish-schedule';

export type CancellableSchedule = {
  notificationId?: string | null;
  reminderNotificationId?: string | null;
  publicationNotificationId?: string | null;
};

export type NotificationPermissionState = {
  granted: boolean;
  status: Notifications.PermissionStatus;
  canAskAgain: boolean;
  isExpoGo: boolean;
  isDevice: boolean;
};

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

export type PublicationNotificationIds = {
  reminderNotificationId: string | null;
  publicationNotificationId: string;
};

const MIN_LEAD_MS = 90_000;

/** true quand l’app tourne dans le client Expo Go (pas un build standalone). */
export function isRunningInExpoGo(): boolean {
  return Constants.appOwnership === 'expo';
}

export function isPhysicalDevice(): boolean {
  return Constants.isDevice === true;
}

export async function getNotificationPermissionState(): Promise<NotificationPermissionState> {
  const settings = await Notifications.getPermissionsAsync();
  const granted =
    settings.granted ||
    settings.ios?.status === Notifications.IosAuthorizationStatus.PROVISIONAL;
  return {
    granted,
    status: settings.status,
    canAskAgain: settings.canAskAgain ?? true,
    isExpoGo: isRunningInExpoGo(),
    isDevice: isPhysicalDevice(),
  };
}

export async function ensureNotificationPermission(): Promise<boolean> {
  const current = await getNotificationPermissionState();
  if (current.granted) return true;
  if (!current.canAskAgain) return false;

  const { status, ios } = await Notifications.requestPermissionsAsync({
    ios: {
      allowAlert: true,
      allowSound: true,
      allowBadge: false,
    },
  });
  return (
    status === 'granted' ||
    ios?.status === Notifications.IosAuthorizationStatus.PROVISIONAL
  );
}

export async function openNotificationSettings(): Promise<void> {
  await Linking.openSettings();
}

/** Message utilisateur selon le contexte (Expo Go, simulateur, refus système). */
export function getNotificationBlockedMessage(state: NotificationPermissionState): string {
  if (!state.isDevice) {
    return 'Les notifications locales ne fonctionnent pas sur le simulateur iOS. Teste sur un iPhone ou Android physique.';
  }
  if (state.isExpoGo) {
    return 'Dans Expo Go, autorise les notifications pour l’application « Expo Go » dans Réglages → Notifications (pas « FeedAI Studio »). Les rappels de publication sont des notifications locales : elles marchent sur téléphone réel, pas sur simulateur iOS. Pour une app autonome, crée un build EAS (development build).';
  }
  if (!state.canAskAgain) {
    return 'Les notifications sont désactivées pour FeedAI Studio. Ouvre Réglages → Notifications → FeedAI Studio et active « Autoriser les notifications ».';
  }
  return 'Autorise les notifications pour recevoir les rappels de publication (1 h avant et à l’heure prévue).';
}

async function ensureAndroidChannel(): Promise<void> {
  if (Platform.OS !== 'android') return;
  await Notifications.setNotificationChannelAsync('publish-reminders', {
    name: 'Rappels publication',
    importance: Notifications.AndroidImportance.HIGH,
    sound: 'default',
    vibrationPattern: [0, 250, 250, 250],
  });
}

async function scheduleLocalPush(
  title: string,
  body: string,
  at: Date,
): Promise<string> {
  await ensureAndroidChannel();
  return Notifications.scheduleNotificationAsync({
    content: {
      title,
      body,
      sound: true,
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.DATE,
      date: at,
      channelId: Platform.OS === 'android' ? 'publish-reminders' : undefined,
    },
  });
}

/**
 * Planifie deux notifications push locales :
 * 1) J−1 h avant la publication (préparation)
 * 2) à l’heure exacte de publication (moment de poster)
 */
export async function schedulePublicationReminders(
  publicationIndex: number,
  publicationAt: Date,
  isCarousel = false,
): Promise<PublicationNotificationIds> {
  const perm = await getNotificationPermissionState();
  if (!perm.granted) {
    const hint = getNotificationBlockedMessage(perm);
    throw new Error(
      perm.canAskAgain
        ? `${hint}\n\nAppuie sur la bannière « Notifications » pour autoriser, ou ouvre les Réglages.`
        : hint,
    );
  }

  const minAt = Date.now() + MIN_LEAD_MS;
  if (publicationAt.getTime() < minAt) {
    throw new Error('Choisis une publication au moins 2 minutes après maintenant.');
  }

  const reminderAt = getReminderDate(publicationAt, REMINDER_HOURS_BEFORE_PUBLICATION);
  const label = isCarousel ? 'carrousel' : 'photo';
  const pubLabel = formatScheduleFr(publicationAt);

  let reminderNotificationId: string | null = null;
  if (reminderAt.getTime() >= minAt) {
    reminderNotificationId = await scheduleLocalPush(
      `FeedAI Studio — Publication ${publicationIndex + 1} (${label}) dans 1 h`,
      `Prévu à ${pubLabel}. Prépare ta légende et tes visuels.`,
      reminderAt,
    );
  }

  const publicationNotificationId = await scheduleLocalPush(
    `FeedAI Studio — C’est l’heure · publication ${publicationIndex + 1}`,
    `${isCarousel ? 'Carrousel' : 'Photo'} · publie maintenant sur Instagram (${pubLabel}).`,
    publicationAt,
  );

  return { reminderNotificationId, publicationNotificationId };
}

export async function cancelPostReminder(notificationId: string | null): Promise<void> {
  if (!notificationId) return;
  try {
    await Notifications.cancelScheduledNotificationAsync(notificationId);
  } catch {
    /* déjà déclenchée ou supprimée */
  }
}

/** Annule toutes les notifications liées à une publication (y compris ancien format). */
export async function cancelPublicationReminders(
  schedule: CancellableSchedule | null | undefined,
): Promise<void> {
  if (!schedule) return;
  const ids = new Set(
    [
      schedule.reminderNotificationId,
      schedule.publicationNotificationId,
      schedule.notificationId,
    ].filter((id): id is string => Boolean(id)),
  );
  await Promise.all([...ids].map((id) => cancelPostReminder(id)));
}

export async function cancelAllScheduledLocalNotifications(): Promise<void> {
  await Notifications.cancelAllScheduledNotificationsAsync();
}
