import DateTimePicker, { type DateTimePickerEvent } from '@react-native-community/datetimepicker';
import { Image } from 'expo-image';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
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
import { shareForInstagram } from '@/lib/export';
import { getOrderedPhotos } from '@/lib/feed-utils';
import { cancelPostReminder, schedulePostReminder } from '@/lib/notifications';
import { useFeedStore } from '@/stores/feedStore';
import { usePublishStore } from '@/stores/publishStore';

const GUIDE_STEPS = [
  'Enregistre tes photos dans la galerie (export ou bouton ci-dessous).',
  'Publie dans l’ordre indiqué : la photo 1 en premier, puis 2, 3…',
  'Dans Instagram : Nouveau post → choisis la photo → publie.',
  'Coche chaque photo une fois publiée pour suivre ta progression.',
];

export default function PublishGuideScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const feed = useFeedStore((s) => s.getFeed(id ?? s.currentFeedId ?? ''));

  const initPlan = usePublishStore((s) => s.initPlan);
  const getPlan = usePublishStore((s) => s.getPlan);
  const togglePosted = usePublishStore((s) => s.togglePosted);
  const setSchedule = usePublishStore((s) => s.setSchedule);

  const [pickerPhotoId, setPickerPhotoId] = useState<string | null>(null);
  const [pickerIndex, setPickerIndex] = useState(0);
  const [pickerDate, setPickerDate] = useState(new Date(Date.now() + 3600_000));
  const [showPicker, setShowPicker] = useState(false);

  const variant = feed?.variants[feed.activeVariantIndex];
  const photoIds = variant?.photoIds ?? [];
  const ordered = useMemo(
    () => (feed ? getOrderedPhotos(feed.photos, photoIds) : []),
    [feed, photoIds],
  );

  useEffect(() => {
    if (feed && photoIds.length) {
      initPlan(feed.id, photoIds);
    }
  }, [feed, initPlan, photoIds]);

  if (!feed) {
    return (
      <SafeAreaView style={styles.safe}>
        <Text style={styles.title}>Aucun feed</Text>
        <Button title="Retour" onPress={() => router.back()} />
      </SafeAreaView>
    );
  }

  const plan = getPlan(feed.id);
  const postedCount = plan.postedPhotoIds.length;
  const nextPhoto = ordered.find((p) => !plan.postedPhotoIds.includes(p.id));

  const onShareNext = async () => {
    if (!nextPhoto) {
      Alert.alert('Bravo', 'Toutes les photos sont marquées comme publiées.');
      return;
    }
    const index = ordered.findIndex((p) => p.id === nextPhoto.id);
    try {
      await shareForInstagram(nextPhoto, index);
    } catch (e) {
      Alert.alert('Erreur', e instanceof Error ? e.message : 'Partage impossible.');
    }
  };

  const openScheduler = (photoId: string, index: number) => {
    const existing = plan.schedules[photoId]?.scheduledAt;
    setPickerPhotoId(photoId);
    setPickerIndex(index);
    setPickerDate(existing ? new Date(existing) : new Date(Date.now() + 3600_000));
    setShowPicker(true);
  };

  const confirmSchedule = async (date: Date) => {
    if (!pickerPhotoId) return;
    try {
      const prev = plan.schedules[pickerPhotoId];
      await cancelPostReminder(prev?.notificationId ?? null);
      const notificationId = await schedulePostReminder(pickerIndex, date);
      setSchedule(feed.id, pickerPhotoId, {
        scheduledAt: date.toISOString(),
        notificationId,
      });
      Alert.alert(
        'Rappel planifié',
        `Notification le ${date.toLocaleString('fr-FR', { dateStyle: 'medium', timeStyle: 'short' })}.`,
      );
    } catch (e) {
      Alert.alert('Erreur', e instanceof Error ? e.message : 'Planification impossible.');
    } finally {
      setShowPicker(false);
      setPickerPhotoId(null);
    }
  };

  const onPickerChange = (event: DateTimePickerEvent, date?: Date) => {
    if (Platform.OS === 'android') setShowPicker(false);
    if (event.type === 'dismissed' || !date) {
      setPickerPhotoId(null);
      return;
    }
    setPickerDate(date);
    if (Platform.OS === 'android') {
      void confirmSchedule(date);
    }
  };

  return (
    <SafeAreaView style={styles.safe} edges={['bottom']}>
      <ScrollView contentContainerStyle={styles.container}>
        <Text style={styles.title}>Publier sur Instagram</Text>
        <Text style={styles.sub}>
          FeedAI ne publie pas à ta place : on t’accompagne avec l’ordre, le partage et des rappels
          locaux. La publication auto Instagram nécessite un compte Pro + validation Meta.
        </Text>

        <View style={styles.progressCard}>
          <Text style={styles.progressLabel}>Progression</Text>
          <Text style={styles.progressValue}>
            {postedCount} / {ordered.length} publiée(s)
          </Text>
        </View>

        {nextPhoto ? (
          <Button title={`Partager la photo ${ordered.findIndex((p) => p.id === nextPhoto.id) + 1} sur Instagram`} onPress={() => void onShareNext()} />
        ) : (
          <Text style={styles.done}>Feed complet — grille prête côté Instagram.</Text>
        )}

        <Text style={styles.section}>Comment faire</Text>
        {GUIDE_STEPS.map((step, i) => (
          <Text key={step} style={styles.guideStep}>
            {i + 1}. {step}
          </Text>
        ))}

        <Text style={styles.section}>Checklist</Text>
        <View style={styles.list}>
          {ordered.map((photo, index) => {
            const posted = plan.postedPhotoIds.includes(photo.id);
            const schedule = plan.schedules[photo.id];
            const scheduleLabel = schedule?.scheduledAt
              ? new Date(schedule.scheduledAt).toLocaleString('fr-FR', {
                  dateStyle: 'short',
                  timeStyle: 'short',
                })
              : null;

            return (
              <View key={photo.id} style={[styles.row, posted && styles.rowDone]}>
                <Pressable onPress={() => togglePosted(feed.id, photo.id)} style={styles.check}>
                  <Text style={styles.checkMark}>{posted ? '✓' : String(index + 1)}</Text>
                </Pressable>
                <Image source={{ uri: photo.uri }} style={styles.thumb} contentFit="cover" />
                <View style={styles.meta}>
                  <Text style={styles.rowTitle}>Photo {index + 1}</Text>
                  {scheduleLabel ? (
                    <Text style={styles.schedule}>Rappel : {scheduleLabel}</Text>
                  ) : (
                    <Text style={styles.scheduleMuted}>Pas de rappel</Text>
                  )}
                </View>
                <View style={styles.rowActions}>
                  <Pressable onPress={() => void shareForInstagram(photo, index)}>
                    <Text style={styles.link}>Partager</Text>
                  </Pressable>
                  <Pressable onPress={() => openScheduler(photo.id, index)}>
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
              minimumDate={new Date(Date.now() + 60_000)}
              onChange={onPickerChange}
              themeVariant="dark"
            />
            <Button title="Confirmer le rappel" onPress={() => void confirmSchedule(pickerDate)} />
            <Button title="Annuler" variant="ghost" onPress={() => setShowPicker(false)} />
          </View>
        ) : null}
      </ScrollView>

      {showPicker && Platform.OS === 'android' ? (
        <DateTimePicker
          value={pickerDate}
          mode="datetime"
          minimumDate={new Date(Date.now() + 60_000)}
          onChange={onPickerChange}
        />
      ) : null}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: theme.bg.primary },
  container: { padding: 24, gap: 14, paddingBottom: 40 },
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
  rowDone: { opacity: 0.55 },
  check: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: theme.bg.elevated,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkMark: {
    fontFamily: 'DMSans_600SemiBold',
    fontSize: 13,
    color: theme.accent.primary,
  },
  thumb: { width: 48, height: 48, borderRadius: 6 },
  meta: { flex: 1, gap: 2 },
  rowTitle: {
    fontFamily: 'DMSans_600SemiBold',
    fontSize: 14,
    color: theme.text.primary,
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
  rowActions: { alignItems: 'flex-end', gap: 6 },
  link: {
    fontFamily: 'DMSans_500Medium',
    fontSize: 12,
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
