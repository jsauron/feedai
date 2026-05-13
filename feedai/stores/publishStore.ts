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
  initPlan: (feedId: string, photoIds: string[]) => void;
  getPlan: (feedId: string) => FeedPublishPlan;
  markPosted: (feedId: string, photoId: string) => void;
  togglePosted: (feedId: string, photoId: string) => void;
  setSchedule: (feedId: string, photoId: string, schedule: PhotoSchedule) => void;
};

const emptyPlan = (): FeedPublishPlan => ({
  postedPhotoIds: [],
  schedules: {},
});

export const usePublishStore = create<PublishState>()(
  persist(
    (set, get) => ({
      plans: {},
      initPlan: (feedId, photoIds) => {
        if (get().plans[feedId]) return;
        const schedules: Record<string, PhotoSchedule> = {};
        photoIds.forEach((id) => {
          schedules[id] = { scheduledAt: null, notificationId: null };
        });
        set((state) => ({
          plans: {
            ...state.plans,
            [feedId]: { postedPhotoIds: [], schedules },
          },
        }));
      },
      getPlan: (feedId) => get().plans[feedId] ?? emptyPlan(),
      markPosted: (feedId, photoId) =>
        set((state) => {
          const plan = state.plans[feedId] ?? emptyPlan();
          const posted = plan.postedPhotoIds.includes(photoId)
            ? plan.postedPhotoIds
            : [...plan.postedPhotoIds, photoId];
          return {
            plans: {
              ...state.plans,
              [feedId]: { ...plan, postedPhotoIds: posted },
            },
          };
        }),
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
    }),
    {
      name: 'feedai-publish-plans',
      storage: createJSONStorage(() => AsyncStorage),
    },
  ),
);
