import DateTimePicker, { type DateTimePickerEvent } from '@react-native-community/datetimepicker';
import { Image } from 'expo-image';
import * as Haptics from 'expo-haptics';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { InsightsHoursEditor } from '@/components/publish/InsightsHoursEditor';
import { Button } from '@/components/ui/Button';
import {
  CADENCE_PLANS,
  DEFAULT_CADENCE_PLAN,
  REMINDER_HOURS_BEFORE_PUBLICATION,
  type CadencePlanId,
} from '@/constants/publish-plans';
import { theme } from '@/constants/theme';
import { getInsightsAudienceLabel } from '@/constants/insights-audience';
import {
  getEditorInsightsHours,
  hasCustomInsightsOverrides,
} from '@/constants/insights-defaults';
import type { DayOfWeek, InsightsTimeSlot } from '@/constants/insights-hours';
import { openPublicationInInstagram } from '@/lib/instagram-publish';
import { getPhotosForSlot, getVariantSlots } from '@/lib/feed-utils';
import {
  applyAutopilotSchedule,
  buildAutopilotFingerprint,
  needsAutopilotRefresh,
} from '@/lib/publish-autopilot';
import { getFeatureFlags } from '@/lib/feature-flags';
import { useTranslation } from '@/lib/language';
import { syncPublishPlanHeroes } from '@/lib/publish-plan-cleanup';
import {
  formatScheduleFr,
  getReminderDate,
} from '@/lib/publish-schedule';
import {
  cancelPublicationReminders,
  ensureNotificationPermission,
  getNotificationBlockedMessage,
  getNotificationPermissionState,
  openNotificationSettings,
  schedulePublicationReminders,
  type NotificationPermissionState,
} from '@/lib/notifications';
import type { PhotoSchedule } from '@/stores/publishStore';
import { emptyPhotoSchedule, emptyPlan, usePublishStore } from '@/stores/publishStore';
import type { FeedSlot } from '@/stores/feedStore';
import { useFeedStore } from '@/stores/feedStore';

function getCadencePlanCopy(plan: (typeof CADENCE_PLANS)[number], language: 'fr' | 'en') {
  if (language === 'fr') return plan;
  const copies: Record<
    CadencePlanId,
    Pick<typeof plan, 'label' | 'tagline' | 'postsPerWeek' | 'minGapLabel'>
  > = {
    editorial_slow: {
      label: 'Slow editorial',
      tagline: 'Premium pace — do not overload the feed',
      postsPerWeek: '2–3 / week',
      minGapLabel: '72 h minimum between posts',
    },
    balanced: {
      label: 'Balanced',
      tagline: 'Regular without spam — recommended',
      postsPerWeek: '3–4 / week',
      minGapLabel: '48 h minimum between posts',
    },
    launch: {
      label: 'Launch',
      tagline: 'Denser — works even with fewer photos',
      postsPerWeek: 'Up to 5 / week',
      minGapLabel: '24 h minimum · never 2 same day',
    },
  };
  return { ...plan, ...copies[plan.id] };
}

function minPublicationDate(): Date {
  return new Date(
    Date.now() + (REMINDER_HOURS_BEFORE_PUBLICATION + 1) * 3600_000 + 120_000,
  );
}

type PublicationRow = {
  slot: FeedSlot;
  slotIndex: number;
  heroId: string;
  isCarousel: boolean;
  photoCount: number;
};

export default function PublishGuideScreen() {
  const router = useRouter();
  const { language, t } = useTranslation();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const feed = useFeedStore((s) => s.getFeed(id ?? s.currentFeedId ?? ''));
  const feeds = useFeedStore((s) => s.feeds);

  const togglePosted = usePublishStore((s) => s.togglePosted);
  const setSchedule = usePublishStore((s) => s.setSchedule);
  const setFeedCadenceMeta = usePublishStore((s) => s.setFeedCadenceMeta);
  const setFeedRemindersEnabled = usePublishStore((s) => s.setFeedRemindersEnabled);
  const clearManualOverride = usePublishStore((s) => s.clearManualOverride);
  const insightsHours = usePublishStore((s) => s.insightsHours);
  const insightsAudienceCountry = usePublishStore((s) => s.insightsAudienceCountry);
  const setInsightsHour = usePublishStore((s) => s.setInsightsHour);
  const setInsightsAudienceCountry = usePublishStore((s) => s.setInsightsAudienceCountry);
  const clearInsightsHours = usePublishStore((s) => s.clearInsightsHours);

  const [notificationPerm, setNotificationPerm] = useState<NotificationPermissionState | null>(
    null,
  );
  const [selectedPlan, setSelectedPlan] = useState<CadencePlanId>(DEFAULT_CADENCE_PLAN);
  const [autoStatus, setAutoStatus] = useState<'idle' | 'running' | 'ready' | 'error'>('idle');
  const [pickerHeroId, setPickerHeroId] = useState<string | null>(null);
  const [pickerIndex, setPickerIndex] = useState(0);
  const [pickerIsCarousel, setPickerIsCarousel] = useState(false);
  const [pickerDate, setPickerDate] = useState(minPublicationDate);
  const [showPicker, setShowPicker] = useState(false);
  const [androidPickerMode, setAndroidPickerMode] = useState<'date' | 'time'>('date');
  const [busy, setBusy] = useState(false);
  const [notificationsFeatureEnabled, setNotificationsFeatureEnabled] = useState(true);
  const [publishingFeatureEnabled, setPublishingFeatureEnabled] = useState(true);

  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const autopilotRunningRef = useRef(false);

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
  const feedPlan = usePublishStore((s) => (feed?.id ? s.plans[feed.id] : undefined));
  const plan = feedPlan ?? emptyPlan();
  const remindersEnabled = plan.remindersEnabled ?? true;

  const displayInsightsHours = useMemo(
    () => getEditorInsightsHours(insightsHours, insightsAudienceCountry),
    [insightsHours, insightsAudienceCountry],
  );
  const insightsCustomized = hasCustomInsightsOverrides(insightsHours);

  const scheduleInputs = useMemo(
    () =>
      publications.map((row) => ({
        heroId: row.heroId,
        slotIndex: row.slotIndex,
        isCarousel: row.isCarousel,
        posted: plan?.postedPhotoIds.includes(row.heroId) ?? false,
      })),
    [publications, plan?.postedPhotoIds],
  );

  const autopilotFingerprint = useMemo(
    () =>
      buildAutopilotFingerprint({
        cadencePlanId: selectedPlan,
        insightsHours,
        insightsAudienceCountry,
        heroIds,
        postedIds: plan?.postedPhotoIds ?? [],
      }),
    [selectedPlan, insightsHours, insightsAudienceCountry, heroIds, plan?.postedPhotoIds],
  );

  const pendingCount = useMemo(
    () => publications.filter((p) => !plan?.postedPhotoIds.includes(p.heroId)).length,
    [publications, plan?.postedPhotoIds],
  );

  const manualOverrideCount = useMemo(() => {
    if (!plan) return 0;
    return publications.filter(
      (p) =>
        !plan.postedPhotoIds.includes(p.heroId) && plan.schedules[p.heroId]?.manualOverride,
    ).length;
  }, [publications, plan]);

  const planMeta = getCadencePlanCopy(
    CADENCE_PLANS.find((p) => p.id === selectedPlan) ?? CADENCE_PLANS[1],
    language,
  );
  const guideSteps = useMemo(
    () => [
      t('publish_guide1'),
      t('publish_guide2'),
      t('publish_guide3'),
      t('publish_guide4', { hours: REMINDER_HOURS_BEFORE_PUBLICATION }),
    ],
    [t],
  );

  const refreshNotificationPermission = useCallback(async () => {
    setNotificationPerm(await getNotificationPermissionState());
  }, []);

  useEffect(() => {
    void refreshNotificationPermission();
  }, [refreshNotificationPermission]);

  useEffect(() => {
    let cancelled = false;
    void getFeatureFlags().then((flags) => {
      if (cancelled) return;
      setNotificationsFeatureEnabled(flags.notificationsEnabled);
      setPublishingFeatureEnabled(flags.publishingEnabled);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const requestNotifications = useCallback(async () => {
    const before = await getNotificationPermissionState();
    if (!before.granted && before.canAskAgain) {
      await ensureNotificationPermission();
    } else if (!before.granted) {
      await openNotificationSettings();
    }
    await refreshNotificationPermission();
  }, [refreshNotificationPermission]);

  useEffect(() => {
    if (!feed || heroIds.length === 0) return;
    const store = usePublishStore.getState();
    void syncPublishPlanHeroes(feed.id, heroIds, store.getPlan, store.initPlan);
  }, [feed, heroIds]);

  useEffect(() => {
    if (plan?.cadencePlanId) {
      setSelectedPlan(plan.cadencePlanId);
    }
  }, [plan?.cadencePlanId]);

  const runAction = useCallback(async (action: () => Promise<void>, success?: string) => {
    setBusy(true);
    try {
      await action();
      if (success) Alert.alert(t('common_ok'), success);
    } catch (e) {
      Alert.alert(t('common_error'), e instanceof Error ? e.message : t('publish_actionImpossible'));
    } finally {
      setBusy(false);
    }
  }, [t]);

  const runAutopilot = useCallback(
    async (opts?: { silent?: boolean; force?: boolean }) => {
      if (!feed || !plan || pendingCount === 0) return;
      if (autopilotRunningRef.current) return;

      autopilotRunningRef.current = true;
      setAutoStatus('running');

      try {
        const store = usePublishStore.getState();
        const currentPlan = store.getPlan(feed.id);
        const freshInputs = publications.map((row) => ({
          heroId: row.heroId,
          slotIndex: row.slotIndex,
          isCarousel: row.isCarousel,
          posted: currentPlan.postedPhotoIds.includes(row.heroId),
        }));
        const result = await applyAutopilotSchedule(
          {
            feedId: feed.id,
            publications: freshInputs,
            plan: currentPlan,
            cadencePlanId: selectedPlan,
            insightsHours,
            insightsAudienceCountry,
            scheduleReminders: remindersEnabled,
            force: opts?.force,
          },
          { setSchedule, setFeedCadenceMeta },
        );

        setAutoStatus('ready');

        if (!opts?.silent && result.scheduledCount > 0) {
          const manualNote =
            result.skippedManual > 0
              ? t('publish_manualNote', { count: result.skippedManual })
              : '';
          Alert.alert(
            t('publish_optimizedTitle'),
            t('publish_optimizedBody', {
              count: result.scheduledCount,
              plan: planMeta.label,
              audience: getInsightsAudienceLabel(insightsAudienceCountry),
              manualNote,
            }),
          );
        }
      } catch (e) {
        setAutoStatus('error');
        if (!opts?.silent) {
          throw e;
        }
      } finally {
        autopilotRunningRef.current = false;
      }
    },
    [
      feed,
      plan,
      pendingCount,
      publications,
      selectedPlan,
      insightsHours,
      insightsAudienceCountry,
      remindersEnabled,
      planMeta.label,
      setSchedule,
      setFeedCadenceMeta,
      t,
    ],
  );

  const scheduleAutopilotDebounced = useCallback(
    (delayMs = 500) => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
      debounceRef.current = setTimeout(() => {
        void runAutopilot({ silent: true }).catch((e) => {
          setAutoStatus('error');
          if (__DEV__) {
            console.warn('[FeedAI autopilot]', e);
          }
        });
      }, delayMs);
    },
    [runAutopilot],
  );

  useEffect(() => {
    if (!feed || !plan || pendingCount === 0) return;
    if (!needsAutopilotRefresh(plan, autopilotFingerprint, pendingCount, heroIds)) {
      if (plan.autoScheduledAt) setAutoStatus('ready');
      return;
    }

    scheduleAutopilotDebounced(600);
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, [feed?.id, plan?.autoScheduleFingerprint, autopilotFingerprint, pendingCount, heroIds, scheduleAutopilotDebounced]);

  const onSelectPlan = (planId: CadencePlanId) => {
    setSelectedPlan(planId);
    if (planId === 'launch') {
      Alert.alert(
        t('publish_launchTitle'),
        t('publish_launchBody'),
        [{ text: t('common_ok'), onPress: () => scheduleAutopilotDebounced(200) }],
      );
      return;
    }
    scheduleAutopilotDebounced(300);
  };

  const onInsightsChange = useCallback(
    (dow: DayOfWeek, slot: InsightsTimeSlot | null) => {
      setInsightsHour(dow, slot);
      scheduleAutopilotDebounced(800);
    },
    [setInsightsHour, scheduleAutopilotDebounced],
  );

  const onAudienceChange = useCallback(
    (code: Parameters<typeof setInsightsAudienceCountry>[0]) => {
      setInsightsAudienceCountry(code);
      scheduleAutopilotDebounced(400);
    },
    [setInsightsAudienceCountry, scheduleAutopilotDebounced],
  );

  const onClearInsights = useCallback(() => {
    clearInsightsHours();
    scheduleAutopilotDebounced(400);
  }, [clearInsightsHours, scheduleAutopilotDebounced]);

  const resetRowToAuto = async (heroId: string) => {
    if (!feed) return;
    clearManualOverride(feed.id, heroId);
    await runAutopilot({ silent: true });
  };

  if (!feed || !variant) {
    return (
      <SafeAreaView style={styles.safe}>
        <View style={styles.emptyState}>
        <Text style={styles.title}>{t('publish_noFeed')}</Text>
          <Text style={styles.sub}>{t('publish_noFeedBody')}</Text>
          <Button title={t('publish_createFeed')} onPress={() => router.push('/(tabs)/import')} />
          {feeds.length > 0 ? (
            <Button
              title={t('publish_selectFeed')}
              variant="ghost"
              onPress={() => router.push('/(tabs)/profile')}
            />
          ) : null}
          <Button title={t('common_back')} variant="ghost" onPress={() => router.back()} />
        </View>
      </SafeAreaView>
    );
  }

  const postedCount = publications.filter((p) => plan.postedPhotoIds.includes(p.heroId)).length;
  const nextPub = publications.find((p) => !plan.postedPhotoIds.includes(p.heroId));
  const nextPubSchedule = nextPub ? plan.schedules[nextPub.heroId] : null;
  const previewPublicationAt =
    nextPubSchedule?.scheduledAt && new Date(nextPubSchedule.scheduledAt).getTime() > Date.now()
      ? new Date(nextPubSchedule.scheduledAt)
      : new Date(Date.now() + 3 * 3600_000);
  const previewReminderAt = getReminderDate(previewPublicationAt, REMINDER_HOURS_BEFORE_PUBLICATION);
  const previewIndex = (nextPub?.slotIndex ?? 0) + 1;
  const previewKind = nextPub?.isCarousel ? t('publish_carouselKind') : t('publish_photoKind');

  const onTogglePosted = async (heroId: string) => {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    const current = usePublishStore.getState().plans[feed.id] ?? emptyPlan();
    const wasPosted = current.postedPhotoIds.includes(heroId);
    if (!wasPosted) {
      await cancelPublicationReminders(current.schedules[heroId]);
      const prev = current.schedules[heroId] ?? emptyPhotoSchedule();
      setSchedule(feed.id, heroId, {
        ...prev,
        scheduledAt: null,
        manualOverride: false,
        reminderNotificationId: null,
        publicationNotificationId: null,
        notificationId: null,
      });
    }
    togglePosted(feed.id, heroId);
    if (wasPosted) {
      scheduleAutopilotDebounced(400);
    }
  };

  const onSharePublication = async (row: PublicationRow) => {
    await openPublicationInInstagram(feed.photos, row.slot, row.slotIndex);
  };

  const syncFeedReminders = useCallback(
    async (enabled: boolean) => {
      if (!feed) return;
      const currentPlan = usePublishStore.getState().plans[feed.id] ?? emptyPlan();
      for (const row of publications) {
        if (currentPlan.postedPhotoIds.includes(row.heroId)) continue;
        const schedule = currentPlan.schedules[row.heroId];
        if (!schedule?.scheduledAt) continue;

        await cancelPublicationReminders(schedule);

        if (!enabled) {
          setSchedule(feed.id, row.heroId, {
            ...schedule,
            reminderNotificationId: null,
            publicationNotificationId: null,
            notificationId: null,
          });
          continue;
        }

        const publicationAt = new Date(schedule.scheduledAt);
        let ids: Pick<PhotoSchedule, 'reminderNotificationId' | 'publicationNotificationId'> = {
          reminderNotificationId: null,
          publicationNotificationId: null,
        };
        try {
          ids = await schedulePublicationReminders(row.slotIndex, publicationAt, row.isCarousel);
        } catch {
          /* garde le créneau même si la notif ne peut pas être planifiée */
        }

        setSchedule(feed.id, row.heroId, {
          ...schedule,
          ...ids,
        });
      }
    },
    [feed, publications, setSchedule],
  );

  const onToggleReminders = async (enabled: boolean) => {
    if (!feed) return;
    if (!notificationsFeatureEnabled) {
      Alert.alert(t('publish_notificationsUnavailableTitle'), t('publish_notificationsUnavailableBody'));
      return;
    }
    void Haptics.selectionAsync();

    if (enabled) {
      const before = await getNotificationPermissionState();
      if (!before.granted && before.canAskAgain) {
        await ensureNotificationPermission();
      } else if (!before.granted) {
        await new Promise<void>((resolve) => {
          Alert.alert(
            t('publish_remindersTitle'),
            t('publish_notificationsBlockedSettings'),
            [
              { text: t('common_cancel'), style: 'cancel', onPress: () => resolve() },
              {
                text: t('publish_openSettings'),
                onPress: () => {
                  void openNotificationSettings();
                  resolve();
                },
              },
            ],
          );
        });
      }
      await refreshNotificationPermission();
    }

    setFeedRemindersEnabled(feed.id, enabled);
    await syncFeedReminders(enabled);
  };

  const openScheduler = (row: PublicationRow) => {
    const existing = plan.schedules[row.heroId]?.scheduledAt;
    setPickerHeroId(row.heroId);
    setPickerIndex(row.slotIndex);
    setPickerIsCarousel(row.isCarousel);
    setPickerDate(existing ? new Date(existing) : minPublicationDate());
    if (Platform.OS === 'android') {
      setAndroidPickerMode('date');
    }
    setShowPicker(true);
  };

  const confirmSchedule = async (publicationAt: Date) => {
    if (!pickerHeroId) return;
    const prev = plan.schedules[pickerHeroId];
    await cancelPublicationReminders(prev);

    let ids: Pick<PhotoSchedule, 'reminderNotificationId' | 'publicationNotificationId'> = {
      reminderNotificationId: null,
      publicationNotificationId: null,
    };
    let notifWarning = '';
    if (remindersEnabled) {
      try {
        ids = await schedulePublicationReminders(pickerIndex, publicationAt, pickerIsCarousel);
      } catch (e) {
        notifWarning =
          e instanceof Error
            ? `\n\nNotifications : ${e.message}`
            : `\n\n${t('publish_notificationsNotScheduled')}`;
      }
    }

    setSchedule(feed.id, pickerHeroId, {
      scheduledAt: publicationAt.toISOString(),
      manualOverride: true,
      ...ids,
    });

    const reminderAt = getReminderDate(publicationAt, REMINDER_HOURS_BEFORE_PUBLICATION);
    const pushSummary = remindersEnabled
      ? `${
          ids.reminderNotificationId
            ? t('publish_pushBefore', {
                hours: REMINDER_HOURS_BEFORE_PUBLICATION,
                time: formatScheduleFr(reminderAt),
              })
            : t('publish_pushBeforeUnscheduled', {
                hours: REMINDER_HOURS_BEFORE_PUBLICATION,
              })
        }\n${
          ids.publicationNotificationId
            ? t('publish_pushAtTime', { time: formatScheduleFr(publicationAt) })
            : t('publish_pushAtTimeUnscheduled')
        }`
      : t('publish_pushDisabled');
    Alert.alert(
      t('publish_customSlotTitle'),
      `${t('publish_publicationAt', {
        time: formatScheduleFr(publicationAt),
      })}\n${pushSummary}\n\n${t('publish_slotNotAutoModified')}${notifWarning}`,
    );
    setShowPicker(false);
    setPickerHeroId(null);
  };

  const onPickerChange = (event: DateTimePickerEvent, date?: Date) => {
    if (event.type === 'dismissed' || !date) {
      if (Platform.OS === 'android') {
        setShowPicker(false);
      }
      setPickerHeroId(null);
      return;
    }
    if (Platform.OS === 'android') {
      if (androidPickerMode === 'date') {
        const merged = new Date(date);
        merged.setHours(pickerDate.getHours(), pickerDate.getMinutes(), 0, 0);
        setPickerDate(merged);
        setAndroidPickerMode('time');
        return;
      }
      const merged = new Date(pickerDate);
      merged.setHours(date.getHours(), date.getMinutes(), 0, 0);
      setPickerDate(merged);
      setShowPicker(false);
      setAndroidPickerMode('date');
      void runAction(() => confirmSchedule(merged));
      return;
    }
    setPickerDate(date);
  };

  const estimateWeeks = planMeta.estimateWeeks(pendingCount || publications.length);

  return (
    <SafeAreaView style={styles.safe} edges={['bottom']}>
      <ScrollView contentContainerStyle={styles.container}>
        <Text style={styles.sub}>
          {t('publish_intro')}
        </Text>

        <View style={styles.reminderCard}>
          <View style={styles.reminderRow}>
            <View style={styles.reminderTextBlock}>
              <Text style={styles.reminderTitle}>{t('publish_remindersTitle')}</Text>
              <Text style={styles.reminderHint}>
                {t('publish_remindersHint')}
              </Text>
            </View>
            <Switch
              value={remindersEnabled}
              onValueChange={(value) => void runAction(() => onToggleReminders(value))}
              disabled={busy || !notificationsFeatureEnabled}
              trackColor={{ false: theme.border, true: theme.accent.muted }}
              thumbColor={remindersEnabled ? theme.accent.primary : theme.text.muted}
            />
          </View>

          <View style={[styles.previewCard, !remindersEnabled && styles.previewCardMuted]}>
            <Text style={styles.previewLabel}>
              {t('publish_previewLabel', {
                state: remindersEnabled ? '' : t('publish_disabledState'),
              })}
            </Text>
            <View style={styles.previewBubble}>
              <Text style={styles.previewNotifTitle}>
                {t('publish_previewInHour', { index: previewIndex, kind: previewKind })}
              </Text>
              <Text style={styles.previewNotifBody}>
                {t('publish_previewScheduled', { time: formatScheduleFr(previewPublicationAt) })}
              </Text>
              <Text style={styles.previewNotifMeta}>{formatScheduleFr(previewReminderAt)}</Text>
            </View>
            <View style={styles.previewBubble}>
              <Text style={styles.previewNotifTitle}>
                {t('publish_previewNow', { index: previewIndex })}
              </Text>
              <Text style={styles.previewNotifBody}>
                {t('publish_previewNowBody', {
                  kind: nextPub?.isCarousel ? t('publish_carouselKind') : t('publish_photoKind'),
                  time: formatScheduleFr(previewPublicationAt),
                })}
              </Text>
              <Text style={styles.previewNotifMeta}>{formatScheduleFr(previewPublicationAt)}</Text>
            </View>
          </View>
        </View>

        {notificationPerm && !notificationPerm.granted ? (
          <Pressable
            style={styles.warnCard}
            onPress={() => void runAction(requestNotifications)}>
            <Text style={styles.warnTitle}>{t('publish_notificationsDisabled')}</Text>
            <Text style={styles.warnBody}>
              {getNotificationBlockedMessage(notificationPerm)}
            </Text>
            <Text style={styles.warnCta}>
              {notificationPerm.canAskAgain
                ? t('publish_tapAuthorize')
                : t('publish_openSystemSettings')}
            </Text>
          </Pressable>
        ) : null}
        {!notificationsFeatureEnabled ? (
          <View style={styles.warnCard}>
            <Text style={styles.warnTitle}>{t('publish_notificationsDisabled')}</Text>
            <Text style={styles.warnBody}>{t('publish_remindersUnavailable')}</Text>
          </View>
        ) : null}

        <View style={styles.autoCard}>
          <Text style={styles.autoTitle}>
            {autoStatus === 'running'
              ? t('publish_autoRunning')
              : autoStatus === 'error'
                ? t('publish_autoError')
                : t('publish_autoTitle')}
          </Text>
          <Text style={styles.autoBody}>
            {autoStatus === 'running'
              ? t('publish_autoRunningBody')
              : autoStatus === 'error'
                ? t('publish_autoErrorBody')
                : plan.autoScheduledAt
                  ? t('publish_lastOptimization', {
                      time: formatScheduleFr(new Date(plan.autoScheduledAt)),
                      plan: planMeta.label,
                      audience: getInsightsAudienceLabel(insightsAudienceCountry),
                    })
                  : t('publish_planAudience', {
                      plan: planMeta.label,
                      audience: getInsightsAudienceLabel(insightsAudienceCountry),
                    })}
          </Text>
          {manualOverrideCount > 0 ? (
            <Text style={styles.autoMuted}>
              {t('publish_manualMuted', { count: manualOverrideCount })}
            </Text>
          ) : null}
        </View>

        <View style={styles.progressCard}>
          <Text style={styles.progressLabel}>{t('publish_progress')}</Text>
          <Text style={styles.progressValue}>
            {t('publish_publicationCount', { done: postedCount, total: publications.length })}
          </Text>
        </View>

        <Text style={styles.section}>{t('publish_cadenceTitle')}</Text>
        <Text style={styles.sectionHint}>{t('publish_cadenceHint')}</Text>

        <View style={styles.planGrid}>
          {CADENCE_PLANS.map((p) => {
            const copy = getCadencePlanCopy(p, language);
            const active = p.id === selectedPlan;
            return (
              <Pressable
                key={p.id}
                onPress={() => onSelectPlan(p.id)}
                style={[styles.planCard, active && styles.planCardActive]}>
                <Text style={[styles.planLabel, active && styles.planLabelActive]}>
                  {copy.label}
                </Text>
                <Text style={styles.planTagline}>{copy.tagline}</Text>
                <Text style={styles.planMeta}>{copy.postsPerWeek}</Text>
                <Text style={styles.planMeta}>{copy.minGapLabel}</Text>
                {p.id === DEFAULT_CADENCE_PLAN ? (
                  <Text style={styles.planBadge}>{t('publish_recommended')}</Text>
                ) : null}
              </Pressable>
            );
          })}
        </View>

        <Text style={styles.estimate}>
          {t('publish_estimate', {
            weeks: estimateWeeks,
            count: pendingCount || publications.length,
          })}
        </Text>

        <InsightsHoursEditor
          displayHours={displayInsightsHours}
          customized={insightsCustomized}
          audienceCountry={insightsAudienceCountry}
          onAudienceCountryChange={onAudienceChange}
          onChange={onInsightsChange}
          onClear={onClearInsights}
        />

        <Button
          title={t('publish_recalculate')}
          variant="ghost"
          disabled={busy || pendingCount === 0 || autoStatus === 'running'}
          onPress={() => void runAction(() => runAutopilot({ silent: false, force: true }))}
        />

        {nextPub ? (
          <Button
            title={
              nextPub.isCarousel
                ? t('publish_openCarousel', {
                    index: nextPub.slotIndex + 1,
                    count: nextPub.photoCount,
                  })
                : t('publish_openPublication', { index: nextPub.slotIndex + 1 })
            }
            disabled={busy || !publishingFeatureEnabled}
            onPress={() => void runAction(() => onSharePublication(nextPub))}
          />
        ) : (
          <Text style={styles.done}>{t('publish_allDone')}</Text>
        )}

        <Text style={styles.section}>{t('publish_howTo')}</Text>
        {guideSteps.map((step, i) => (
          <Text key={step} style={styles.guideStep}>
            {i + 1}. {step}
          </Text>
        ))}

        <Text style={styles.section}>{t('publish_calendarTitle')}</Text>
        <View style={styles.list}>
          {publications.map((row) => {
            const posted = plan.postedPhotoIds.includes(row.heroId);
            const schedule = plan.schedules[row.heroId];
            const publicationAt = schedule?.scheduledAt ? new Date(schedule.scheduledAt) : null;
            const reminderAt = publicationAt
              ? getReminderDate(publicationAt, REMINDER_HOURS_BEFORE_PUBLICATION)
              : null;
            const isManual = Boolean(schedule?.manualOverride);
            const hero = getPhotosForSlot(feed.photos, row.slot)[0];

            return (
              <View key={row.heroId} style={[styles.row, posted && styles.rowDone]}>
                <Pressable
                  onPress={() => onTogglePosted(row.heroId)}
                  style={[styles.check, posted && styles.checkDone]}
                  hitSlop={6}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: posted }}>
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
                  <View style={styles.rowTitleLine}>
                    <Text style={styles.rowTitle}>
                      {row.isCarousel
                        ? t('publish_rowTitleCarousel', { index: row.slotIndex + 1 })
                        : t('publish_rowTitlePublication', { index: row.slotIndex + 1 })}
                    </Text>
                    {isManual ? (
                      <Text style={styles.manualBadge}>{t('publish_manualBadge')}</Text>
                    ) : publicationAt ? (
                      <Text style={styles.autoBadge}>{t('publish_scheduledShort')}</Text>
                    ) : null}
                  </View>
                  <Text style={styles.rowSub}>
                    {row.isCarousel ? `${row.photoCount} photos · ` : ''}
                    {posted ? t('publish_posted') : t('publish_toPublish')}
                  </Text>
                  {publicationAt ? (
                    <>
                      <Text style={styles.schedule}>
                        {t('publish_publicationAt', { time: formatScheduleFr(publicationAt) })}
                      </Text>
                      {reminderAt && schedule?.reminderNotificationId ? (
                        <Text style={styles.scheduleMuted}>
                          {t('publish_pushBefore', {
                            hours: REMINDER_HOURS_BEFORE_PUBLICATION,
                            time: formatScheduleFr(reminderAt),
                          })}
                        </Text>
                      ) : null}
                      {schedule?.publicationNotificationId ? (
                        <Text style={styles.scheduleMuted}>
                          {t('publish_pushAtTime', { time: formatScheduleFr(publicationAt) })}
                        </Text>
                      ) : null}
                    </>
                  ) : (
                    <Text style={styles.scheduleMuted}>
                      {posted ? t('publish_postedShort') : t('publish_scheduledShort')}
                    </Text>
                  )}
                </View>

                <View style={styles.rowActions}>
                  <Pressable
                    disabled={busy || !publishingFeatureEnabled}
                    style={styles.rowActionButton}
                    onPress={() => void runAction(() => onSharePublication(row))}>
                    <Text style={styles.link}>Instagram</Text>
                  </Pressable>
                  {!posted ? (
                  <Pressable
                    style={styles.rowActionButton}
                    disabled={busy}
                    onPress={() => openScheduler(row)}
                    accessibilityRole="button"
                    accessibilityLabel={t('publish_editA11y', { index: row.slotIndex + 1 })}>
                    <Text style={styles.link}>{t('publish_edit')}</Text>
                  </Pressable>
                  ) : null}
                  {isManual && !posted ? (
                    <Pressable
                      style={styles.rowActionButton}
                      disabled={busy}
                      onPress={() => void runAction(() => resetRowToAuto(row.heroId))}>
                      <Text style={styles.linkMuted}>↺ Auto</Text>
                    </Pressable>
                  ) : null}
                </View>
              </View>
            );
          })}
        </View>

        {showPicker && Platform.OS === 'ios' ? (
          <View style={styles.pickerSheet}>
            <Text style={styles.pickerHint}>
              {t('publish_pickerHint')}
            </Text>
            <DateTimePicker
              value={pickerDate}
              mode="datetime"
              minimumDate={minPublicationDate()}
              onChange={onPickerChange}
              themeVariant="dark"
              display="spinner"
            />
            <Button
              title={t('publish_saveSlot')}
              disabled={busy}
              onPress={() => void runAction(() => confirmSchedule(pickerDate))}
            />
            <Button title={t('common_cancel')} variant="ghost" onPress={() => setShowPicker(false)} />
          </View>
        ) : null}
      </ScrollView>

      {showPicker && Platform.OS === 'android' ? (
        <DateTimePicker
          value={pickerDate}
          mode={androidPickerMode}
          minimumDate={minPublicationDate()}
          onChange={onPickerChange}
        />
      ) : null}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: theme.bg.primary },
  container: { padding: 24, gap: 14, paddingBottom: 48 },
  emptyState: {
    flex: 1,
    padding: 24,
    gap: 14,
    justifyContent: 'center',
    alignItems: 'flex-start',
  },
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
  autoCard: {
    padding: 14,
    borderRadius: 12,
    backgroundColor: theme.bg.card,
    borderWidth: 1,
    borderColor: theme.accent.muted,
    gap: 4,
  },
  autoTitle: {
    fontFamily: 'DMSans_600SemiBold',
    fontSize: 14,
    color: theme.accent.primary,
  },
  autoBody: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 13,
    lineHeight: 19,
    color: theme.text.secondary,
  },
  autoMuted: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 12,
    color: theme.text.muted,
    marginTop: 2,
  },
  reminderCard: {
    padding: 14,
    borderRadius: 12,
    backgroundColor: theme.bg.card,
    borderWidth: 1,
    borderColor: theme.border,
    gap: 10,
  },
  reminderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  reminderTextBlock: {
    flex: 1,
    gap: 3,
  },
  reminderTitle: {
    fontFamily: 'DMSans_600SemiBold',
    fontSize: 14,
    color: theme.text.primary,
  },
  reminderHint: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 12,
    lineHeight: 18,
    color: theme.text.muted,
  },
  previewCard: {
    borderRadius: 10,
    borderWidth: 1,
    borderColor: theme.accent.muted,
    backgroundColor: theme.bg.elevated,
    padding: 10,
    gap: 8,
  },
  previewCardMuted: {
    opacity: 0.6,
  },
  previewLabel: {
    fontFamily: 'DMSans_500Medium',
    fontSize: 12,
    color: theme.text.secondary,
  },
  previewBubble: {
    borderRadius: 10,
    borderWidth: 1,
    borderColor: theme.border,
    backgroundColor: theme.bg.card,
    paddingVertical: 8,
    paddingHorizontal: 10,
    gap: 3,
  },
  previewNotifTitle: {
    fontFamily: 'DMSans_600SemiBold',
    fontSize: 12,
    color: theme.text.primary,
  },
  previewNotifBody: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 11,
    lineHeight: 16,
    color: theme.text.secondary,
  },
  previewNotifMeta: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 10,
    color: theme.text.muted,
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
  warnCta: {
    fontFamily: 'DMSans_600SemiBold',
    fontSize: 13,
    color: theme.accent.primary,
    marginTop: 4,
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
  sectionHint: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 13,
    lineHeight: 19,
    color: theme.text.muted,
    marginTop: -6,
  },
  planGrid: { gap: 10 },
  planCard: {
    padding: 14,
    borderRadius: 12,
    backgroundColor: theme.bg.card,
    borderWidth: 1,
    borderColor: theme.border,
    gap: 4,
  },
  planCardActive: {
    borderColor: theme.accent.primary,
    backgroundColor: theme.bg.elevated,
  },
  planLabel: {
    fontFamily: 'DMSans_600SemiBold',
    fontSize: 15,
    color: theme.text.primary,
  },
  planLabelActive: {
    color: theme.accent.primary,
  },
  planTagline: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 13,
    color: theme.text.secondary,
  },
  planMeta: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 12,
    color: theme.text.muted,
  },
  planBadge: {
    fontFamily: 'DMSans_600SemiBold',
    fontSize: 11,
    color: theme.accent.secondary,
    marginTop: 4,
  },
  estimate: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 12,
    color: theme.text.muted,
    textAlign: 'center',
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
    width: 44,
    height: 44,
    borderRadius: 22,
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
  rowTitleLine: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  rowTitle: {
    fontFamily: 'DMSans_600SemiBold',
    fontSize: 14,
    color: theme.text.primary,
    flexShrink: 1,
  },
  manualBadge: {
    fontFamily: 'DMSans_600SemiBold',
    fontSize: 10,
    color: theme.accent.secondary,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
    borderWidth: 1,
    borderColor: theme.accent.muted,
    flexShrink: 0,
  },
  autoBadge: {
    fontFamily: 'DMSans_600SemiBold',
    fontSize: 10,
    color: theme.success,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
    borderWidth: 1,
    borderColor: theme.success,
    flexShrink: 0,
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
  rowActions: { alignItems: 'flex-end', gap: 6, minWidth: 64 },
  rowActionButton: {
    minHeight: 44,
    justifyContent: 'center',
  },
  link: {
    fontFamily: 'DMSans_600SemiBold',
    fontSize: 13,
    color: theme.accent.primary,
  },
  linkMuted: {
    fontFamily: 'DMSans_500Medium',
    fontSize: 12,
    color: theme.text.muted,
  },
  pickerSheet: {
    marginTop: 8,
    padding: 12,
    borderRadius: 12,
    backgroundColor: theme.bg.card,
    gap: 10,
  },
  pickerHint: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 12,
    lineHeight: 18,
    color: theme.text.secondary,
  },
});
