import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import type { InsightsAudienceCountryCode } from '@/constants/insights-audience';
import { DEFAULT_INSIGHTS_AUDIENCE } from '@/constants/insights-audience';
import type { CadencePlanId } from '@/constants/publish-plans';
import type { DayOfWeek, InsightsHours, InsightsTimeSlot } from '@/constants/insights-hours';
import { EMPTY_INSIGHTS_HOURS } from '@/constants/insights-hours';

export type PhotoSchedule = {
  /** Heure cible de publication sur Instagram. */
  scheduledAt: string | null;
  /** Créneau modifié à la main — ignoré par le recalcul auto. */
  manualOverride?: boolean;
  /** @deprecated — ancien format une seule notif */
  notificationId?: string | null;
  reminderNotificationId: string | null;
  publicationNotificationId: string | null;
};

export const emptyPhotoSchedule = (): PhotoSchedule => ({
  scheduledAt: null,
  manualOverride: false,
  reminderNotificationId: null,
  publicationNotificationId: null,
});

export type FeedPublishPlan = {
  postedPhotoIds: string[];
  schedules: Record<string, PhotoSchedule>;
  remindersEnabled?: boolean;
  cadencePlanId?: CadencePlanId | null;
  scheduleStartIso?: string | null;
  autoScheduleFingerprint?: string | null;
  autoScheduledAt?: string | null;
};

type PublishState = {
  plans: Record<string, FeedPublishPlan>;
  /** Heures Insights (compte) — prioritaires sur les créneaux par défaut. */
  insightsHours: InsightsHours;
  /** Pays audience Instagram Insights (filtre Audience). */
  insightsAudienceCountry: InsightsAudienceCountryCode;
  initPlan: (feedId: string, heroPhotoIds: string[]) => void;
  getPlan: (feedId: string) => FeedPublishPlan;
  togglePosted: (feedId: string, photoId: string) => void;
  setSchedule: (feedId: string, photoId: string, schedule: PhotoSchedule) => void;
  setFeedCadenceMeta: (
    feedId: string,
    meta: {
      cadencePlanId?: CadencePlanId | null;
      scheduleStartIso?: string | null;
      autoScheduleFingerprint?: string | null;
      autoScheduledAt?: string | null;
    },
  ) => void;
  setFeedRemindersEnabled: (feedId: string, enabled: boolean) => void;
  clearManualOverride: (feedId: string, photoId: string) => void;
  setInsightsHour: (dow: DayOfWeek, slot: InsightsTimeSlot | null) => void;
  setInsightsAudienceCountry: (code: InsightsAudienceCountryCode) => void;
  clearInsightsHours: () => void;
  clearPlanForFeed: (feedId: string) => void;
  removePhotoFromPlan: (feedId: string, photoId: string) => void;
};

export const emptyPlan = (): FeedPublishPlan => ({
  postedPhotoIds: [],
  schedules: {},
  remindersEnabled: true,
  cadencePlanId: null,
  scheduleStartIso: null,
  autoScheduleFingerprint: null,
  autoScheduledAt: null,
});

export const usePublishStore = create<PublishState>()(
  persist(
    (set, get) => ({
      plans: {},
      insightsHours: { ...EMPTY_INSIGHTS_HOURS },
      insightsAudienceCountry: DEFAULT_INSIGHTS_AUDIENCE,
      initPlan: (feedId, heroPhotoIds) => {
        set((state) => {
          const existing = state.plans[feedId] ?? emptyPlan();
          const heroSet = new Set(heroPhotoIds);
          const schedules: Record<string, PhotoSchedule> = {};
          for (const id of heroPhotoIds) {
            schedules[id] = existing.schedules[id] ?? emptyPhotoSchedule();
          }
          const postedPhotoIds = existing.postedPhotoIds.filter((id) => heroSet.has(id));
          return {
            plans: {
              ...state.plans,
              [feedId]: { ...existing, postedPhotoIds, schedules },
            },
          };
        });
      },
      getPlan: (feedId) => get().plans[feedId] ?? emptyPlan(),
      togglePosted: (feedId, photoId) =>
        set((state) => {
          const plan = state.plans[feedId] ?? emptyPlan();
          const posted = plan.postedPhotoIds.includes(photoId)
            ? plan.postedPhotoIds.filter((id) => id !== photoId)
            : [...plan.postedPhotoIds, photoId];
          return {
            plans: {
              ...state.plans,
              [feedId]: { ...plan, postedPhotoIds: posted },
            },
          };
        }),
      setSchedule: (feedId, photoId, schedule) =>
        set((state) => {
          const plan = state.plans[feedId] ?? emptyPlan();
          return {
            plans: {
              ...state.plans,
              [feedId]: {
                ...plan,
                schedules: { ...plan.schedules, [photoId]: schedule },
              },
            },
          };
        }),
      setFeedCadenceMeta: (feedId, meta) =>
        set((state) => {
          const plan = state.plans[feedId] ?? emptyPlan();
          return {
            plans: {
              ...state.plans,
              [feedId]: {
                ...plan,
                cadencePlanId: meta.cadencePlanId ?? plan.cadencePlanId,
                scheduleStartIso: meta.scheduleStartIso ?? plan.scheduleStartIso,
                autoScheduleFingerprint:
                  meta.autoScheduleFingerprint !== undefined
                    ? meta.autoScheduleFingerprint
                    : plan.autoScheduleFingerprint,
                autoScheduledAt:
                  meta.autoScheduledAt !== undefined ? meta.autoScheduledAt : plan.autoScheduledAt,
              },
            },
          };
        }),
      setFeedRemindersEnabled: (feedId, enabled) =>
        set((state) => {
          const plan = state.plans[feedId] ?? emptyPlan();
          return {
            plans: {
              ...state.plans,
              [feedId]: {
                ...plan,
                remindersEnabled: enabled,
              },
            },
          };
        }),
      clearManualOverride: (feedId, photoId) =>
        set((state) => {
          const plan = state.plans[feedId];
          if (!plan?.schedules[photoId]) return state;
          return {
            plans: {
              ...state.plans,
              [feedId]: {
                ...plan,
                schedules: {
                  ...plan.schedules,
                  [photoId]: { ...plan.schedules[photoId], manualOverride: false },
                },
              },
            },
          };
        }),
      setInsightsHour: (dow, slot) =>
        set((state) => {
          const next = { ...state.insightsHours };
          if (slot === null) {
            delete next[dow];
          } else {
            next[dow] = slot;
          }
          return { insightsHours: next };
        }),
      setInsightsAudienceCountry: (code) => set({ insightsAudienceCountry: code }),
      clearInsightsHours: () => set({ insightsHours: { ...EMPTY_INSIGHTS_HOURS } }),
      clearPlanForFeed: (feedId) =>
        set((state) => {
          const next = { ...state.plans };
          delete next[feedId];
          return { plans: next };
        }),
      removePhotoFromPlan: (feedId, photoId) =>
        set((state) => {
          const plan = state.plans[feedId];
          if (!plan) return state;
          const { [photoId]: _removed, ...schedules } = plan.schedules;
          return {
            plans: {
              ...state.plans,
              [feedId]: {
                ...plan,
                postedPhotoIds: plan.postedPhotoIds.filter((id) => id !== photoId),
                schedules,
              },
            },
          };
        }),
    }),
    {
      name: 'feedai-publish-plans',
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (state) => ({
        plans: state.plans,
        insightsHours: state.insightsHours,
        insightsAudienceCountry: state.insightsAudienceCountry,
      }),
    },
  ),
);
