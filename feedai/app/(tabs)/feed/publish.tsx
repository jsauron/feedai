import DateTimePicker, { type DateTimePickerEvent } from '@react-native-community/datetimepicker';
import { Image } from 'expo-image';
import * as Haptics from 'expo-haptics';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button } from '@/components/ui/Button';
import { theme } from '@/constants/theme';
import { shareForInstagram, shareSlotPhotos } from '@/lib/export';
import { getPhotosForSlot, getVariantSlots } from '@/lib/feed-utils';
import { cancelPostReminder, ensureNotificationPermission, schedulePostReminder } from '@/lib/notifications';
import type { FeedSlot } from '@/stores/feedStore';
import { useFeedStore } from '@/stores/feedStore';
import { usePublishStore } from '@/stores/publishStore';

const GUIDE_STEPS = [
  'Coche chaque publication une fois postée sur Instagram.',
  '« Partager » ouvre la feuille iOS : choisis Instagram.',
  'Pour un carrousel, partage chaque image du lot dans le même post.',
  '« Planifier » crée un rappel local (notification FeedAI).',
];

type PublicationRow = {
  slot: FeedSlot;
  slotIndex: number;
  heroId: string;
  isCarousel: boolean;
  photoCount: number;
};

export default function PublishGuideScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const feed = useFeedStore((s) => s.getFeed(id ?? s.currentFeedId ?? ''));

  const initPlan = usePublishStore((s) => s.initPlan);
  const getPlan = usePublishStore((s) => s.getPlan);
  const togglePosted = usePublishStore((s) => s.togglePosted);
  const setSchedule = usePublishStore((s) => s.setSchedule);

  const [notificationsOk, setNotificationsOk] = useState<boolean | null>(null);
  const [pickerHeroId, setPickerHeroId] = useState<string | null>(null);
  const [pickerIndex, setPickerIndex] = useState(0);
  const [pickerIsCarousel, setPickerIsCarousel] = useState(false);
  const [pickerDate, setPickerDate] = useState(new Date(Date.now() + 3600_000));
  const [showPicker, setShowPicker] = useState(false);
  const [busy, setBusy] = useState(false);

  const variant = feed?.variants[feed.activeVariantIndex];

  const publications = useMemo<PublicationRow[]>(() => {
    if (!feed || !variant) return [];
    return getVariantSlots(variant, feed.photos).map((slot, slotIndex) => ({
      slot,
      slotIndex,
      heroId: slot.photoIds[0],
      isCarousel: slot.kind === 'carousel' && slot.photoIds.length > 1,
      photoCount: slot.photoIds.length,
    }));
  }, [feed, variant]);

  const heroIds = useMemo(() => publications.map((p) => p.heroId), [publications]);

  useEffect(() => {
    void ensureNotificationPermission().then(setNotificationsOk);
  }, []);

  useEffect(() => {
    if (feed && heroIds.length) {
      initPlan(feed.id, heroIds);
    }
  }, [feed, heroIds, initPlan]);

  const runAction = useCallback(async (action: () => Promise<void>, success?: string) => {
    setBusy(true);
    try {
      await action();
      if (success) Alert.alert('OK', success);
    } catch (e) {
      Alert.alert('Erreur', e instanceof Error ? e.message : 'Action impossible.');
    } finally {
      setBusy(false);
    }
  }, []);

  if (!feed || !variant) {
    return (
      <SafeAreaView style={styles.safe}>
        <Text style={styles.title}>Aucun feed</Text>
        <Button title="Retour" onPress={() => router.back()} />
      </SafeAreaView>
    );
  }

  const plan = getPlan(feed.id);
  const postedCount = publications.filter((p) => plan.postedPhotoIds.includes(p.heroId)).length;
  const nextPub = publications.find((p) => !plan.postedPhotoIds.includes(p.heroId));

  const onTogglePosted = (heroId: string) => {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    togglePosted(feed.id, heroId);
  };

  const onSharePublication = async (row: PublicationRow) => {
    if (row.isCarousel) {
      await shareSlotPhotos(feed.photos, row.slot, row.slotIndex);
    } else {
      const photo = getPhotosForSlot(feed.photos, row.slot)[0];
      if (!photo) throw new Error('Photo introuvable.');
      await shareForInstagram(photo, row.slotIndex);
    }
  };

  const openScheduler = (row: PublicationRow) => {
    const existing = plan.schedules[row.heroId]?.scheduledAt;
    setPickerHeroId(row.heroId);
    setPickerIndex(row.slotIndex);
    setPickerIsCarousel(row.isCarousel);
    setPickerDate(existing ? new Date(existing) : new Date(Date.now() + 3600_000));
    setShowPicker(true);
  };

  const confirmSchedule = async (date: Date) => {
    if (!pickerHeroId) return;
    const prev = plan.schedules[pickerHeroId];
    await cancelPostReminder(prev?.notificationId ?? null);
    const notificationId = await schedulePostReminder(pickerIndex, date, pickerIsCarousel);
    setSchedule(feed.id, pickerHeroId, {
      scheduledAt: date.toISOString(),
      notificationId,
    });
    Alert.alert(
      'Rappel planifié',
      `Notification le ${date.toLocaleString('fr-FR', { dateStyle: 'medium', timeStyle: 'short' })}.`,
    );
    setShowPicker(false);
    setPickerHeroId(null);
  };

  const onPickerChange = (event: DateTimePickerEvent, date?: Date) => {
    if (Platform.OS === 'android') setShowPicker(false);
    if (event.type === 'dismissed' || !date) {
      setPickerHeroId(null);
      return;
    }
    setPickerDate(date);
    if (Platform.OS === 'android') {
      void runAction(() => confirmSchedule(date));
    }
  };

  return (
    <SafeAreaView style={styles.safe} edges={['bottom']}>
      <ScrollView contentContainerStyle={styles.container}>
        <Text style={styles.sub}>
          FeedAI t’accompagne : ordre du feed, partage vers Instagram et rappels locaux. La publication
          automatique nécessite un compte Pro + API Meta.
        </Text>

        {notificationsOk === false ? (
          <Pressable
            style={styles.warnCard}
            onPress={() => void runAction(async () => setNotificationsOk(await ensureNotificationPermission()))}>
            <Text style={styles.warnTitle}>Notifications désactivées</Text>
            <Text style={styles.warnBody}>
              Appuie ici pour autoriser les rappels de publication (Réglages → FeedAI → Notifications).
            </Text>
          </Pressable>
        ) : null}

        <View style={styles.progressCard}>
          <Text style={styles.progressLabel}>Progression</Text>
          <Text style={styles.progressValue}>
            {postedCount} / {publications.length} publication(s)
          </Text>
        </View>

        {nextPub ? (
          <Button
            title={
              nextPub.isCarousel
                ? `Partager le carrousel ${nextPub.slotIndex + 1} (${nextPub.photoCount} photos)`
                : `Partager la publication ${nextPub.slotIndex + 1}`
            }
            disabled={busy}
            onPress={() => void runAction(() => onSharePublication(nextPub))}
          />
        ) : (
          <Text style={styles.done}>Toutes les publications sont cochées — bravo.</Text>
        )}

        <Text style={styles.section}>Comment faire</Text>
        {GUIDE_STEPS.map((step, i) => (
          <Text key={step} style={styles.guideStep}>
            {i + 1}. {step}
          </Text>
        ))}

        <Text style={styles.section}>Checklist publications</Text>
        <View style={styles.list}>
          {publications.map((row) => {
            const posted = plan.postedPhotoIds.includes(row.heroId);
            const schedule = plan.schedules[row.heroId];
            const scheduleLabel = schedule?.scheduledAt
              ? new Date(schedule.scheduledAt).toLocaleString('fr-FR', {
                  dateStyle: 'short',
                  timeStyle: 'short',
                })
              : null;
            const hero = getPhotosForSlot(feed.photos, row.slot)[0];

            return (
              <View key={row.heroId} style={[styles.row, posted && styles.rowDone]}>
                <Pressable
                  onPress={() => onTogglePosted(row.heroId)}
                  style={[styles.check, posted && styles.checkDone]}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: posted }}
                  accessibilityLabel={
                    posted
                      ? `Publication ${row.slotIndex + 1} publiée`
                      : `Marquer publication ${row.slotIndex + 1} comme publiée`
                  }>
                  <Text style={[styles.checkMark, posted && styles.checkMarkDone]}>
                    {posted ? '✓' : ''}
                  </Text>
                </Pressable>

                {hero ? (
                  <Image source={{ uri: hero.uri }} style={styles.thumb} contentFit="cover" />
                ) : (
                  <View style={styles.thumb} />
                )}

                <View style={styles.meta}>
                  <Text style={styles.rowTitle}>
                    {row.isCarousel ? `Carrousel ${row.slotIndex + 1}` : `Publication ${row.slotIndex + 1}`}
                  </Text>
                  <Text style={styles.rowSub}>
                    {row.isCarousel ? `${row.photoCount} photos · ` : ''}
                    {posted ? 'Publiée sur Instagram' : 'À publier'}
                  </Text>
                  {scheduleLabel ? (
                    <Text style={styles.schedule}>Rappel : {scheduleLabel}</Text>
                  ) : (
                    <Text style={styles.scheduleMuted}>Pas de rappel</Text>
                  )}
                </View>

                <View style={styles.rowActions}>
                  <Pressable
                    disabled={busy}
                    onPress={() => void runAction(() => onSharePublication(row))}>
                    <Text style={styles.link}>Partager</Text>
                  </Pressable>
                  <Pressable disabled={busy} onPress={() => openScheduler(row)}>
                    <Text style={styles.link}>Planifier</Text>
                  </Pressable>
                </View>
              </View>
            );
          })}
        </View>

        {showPicker && Platform.OS === 'ios' ? (
          <View style={styles.pickerSheet}>
            <DateTimePicker
              value={pickerDate}
              mode="datetime"
              minimumDate={new Date(Date.now() + 120_000)}
              onChange={onPickerChange}
              themeVariant="dark"
              display="spinner"
            />
            <Button
              title="Confirmer le rappel"
              disabled={busy}
              onPress={() => void runAction(() => confirmSchedule(pickerDate), 'Rappel enregistré.')}
            />
            <Button title="Annuler" variant="ghost" onPress={() => setShowPicker(false)} />
          </View>
        ) : null}
      </ScrollView>

      {showPicker && Platform.OS === 'android' ? (
        <DateTimePicker
          value={pickerDate}
          mode="datetime"
          minimumDate={new Date(Date.now() + 120_000)}
          onChange={onPickerChange}
        />
      ) : null}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: theme.bg.primary },
  container: { padding: 24, gap: 14, paddingBottom: 48 },
  title: {
    fontFamily: 'PlayfairDisplay_700Bold',
    fontSize: 26,
    color: theme.text.primary,
  },
  sub: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 14,
    lineHeight: 21,
    color: theme.text.secondary,
  },
  warnCard: {
    padding: 14,
    borderRadius: 12,
    backgroundColor: theme.bg.card,
    borderWidth: 1,
    borderColor: theme.error,
    gap: 6,
  },
  warnTitle: {
    fontFamily: 'DMSans_600SemiBold',
    fontSize: 14,
    color: theme.error,
  },
  warnBody: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 13,
    lineHeight: 19,
    color: theme.text.secondary,
  },
  progressCard: {
    padding: 16,
    borderRadius: 12,
    backgroundColor: theme.bg.card,
    borderWidth: 1,
    borderColor: theme.border,
    gap: 4,
  },
  progressLabel: {
    fontFamily: 'DMSans_500Medium',
    fontSize: 13,
    color: theme.text.secondary,
  },
  progressValue: {
    fontFamily: 'DMSans_600SemiBold',
    fontSize: 20,
    color: theme.accent.primary,
  },
  done: {
    fontFamily: 'DMSans_500Medium',
    fontSize: 15,
    color: theme.success,
    textAlign: 'center',
  },
  section: {
    fontFamily: 'DMSans_600SemiBold',
    fontSize: 14,
    color: theme.text.secondary,
    marginTop: 8,
  },
  guideStep: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 14,
    lineHeight: 21,
    color: theme.text.secondary,
  },
  list: { gap: 10 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 10,
    borderRadius: 12,
    backgroundColor: theme.bg.card,
    borderWidth: 1,
    borderColor: theme.border,
  },
  rowDone: {
    borderColor: theme.success,
  },
  check: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 2,
    borderColor: theme.accent.primary,
    backgroundColor: theme.bg.elevated,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkDone: {
    backgroundColor: theme.success,
    borderColor: theme.success,
  },
  checkMark: {
    fontFamily: 'DMSans_600SemiBold',
    fontSize: 16,
    color: theme.accent.primary,
  },
  checkMarkDone: {
    color: theme.bg.primary,
  },
  thumb: { width: 48, height: 60, borderRadius: 6, backgroundColor: theme.bg.elevated },
  meta: { flex: 1, gap: 2 },
  rowTitle: {
    fontFamily: 'DMSans_600SemiBold',
    fontSize: 14,
    color: theme.text.primary,
  },
  rowSub: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 12,
    color: theme.text.secondary,
  },
  schedule: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 11,
    color: theme.accent.secondary,
  },
  scheduleMuted: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 11,
    color: theme.text.muted,
  },
  rowActions: { alignItems: 'flex-end', gap: 8, minWidth: 72 },
  link: {
    fontFamily: 'DMSans_600SemiBold',
    fontSize: 13,
    color: theme.accent.primary,
  },
  pickerSheet: {
    marginTop: 8,
    padding: 12,
    borderRadius: 12,
    backgroundColor: theme.bg.card,
    gap: 10,
  },
});
