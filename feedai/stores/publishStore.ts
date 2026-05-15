import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

export type PhotoSchedule = {
  scheduledAt: string | null;
  notificationId: string | null;
};

export type FeedPublishPlan = {
  postedPhotoIds: string[];
  schedules: Record<string, PhotoSchedule>;
};

type PublishState = {
  plans: Record<string, FeedPublishPlan>;
  initPlan: (feedId: string, heroPhotoIds: string[]) => void;
  getPlan: (feedId: string) => FeedPublishPlan;
  togglePosted: (feedId: string, photoId: string) => void;
  setSchedule: (feedId: string, photoId: string, schedule: PhotoSchedule) => void;
  clearPlanForFeed: (feedId: string) => void;
  removePhotoFromPlan: (feedId: string, photoId: string) => void;
};

const emptyPlan = (): FeedPublishPlan => ({
  postedPhotoIds: [],
  schedules: {},
});

export const usePublishStore = create<PublishState>()(
  persist(
    (set, get) => ({
      plans: {},
      initPlan: (feedId, heroPhotoIds) => {
        set((state) => {
          const existing = state.plans[feedId] ?? emptyPlan();
          const schedules = { ...existing.schedules };
          heroPhotoIds.forEach((id) => {
            if (!schedules[id]) {
              schedules[id] = { scheduledAt: null, notificationId: null };
            }
          });
          const postedPhotoIds = existing.postedPhotoIds.filter((id) => heroPhotoIds.includes(id));
          return {
            plans: {
              ...state.plans,
              [feedId]: { postedPhotoIds, schedules },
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
    },
  ),
);
