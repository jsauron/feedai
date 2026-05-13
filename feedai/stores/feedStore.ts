import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { swapPhotoIds } from '@/lib/feed-utils';

export type PhotoScores = {
  sharpness: number;
  exposure: number;
  composition: number;
  aesthetic: number;
  naturalness: number;
  overall: number;
  category: string;
  reject: boolean;
  reason: string;
};

export type FeedPhoto = {
  id: string;
  uri: string;
  width: number;
  height: number;
  scores: PhotoScores;
};

export type FeedVariant = {
  id: string;
  photoIds: string[];
};

export type GeneratedFeed = {
  id: string;
  styleId: string;
  artisticDirection: string;
  photos: FeedPhoto[];
  variants: FeedVariant[];
  activeVariantIndex: number;
  createdAt: string;
};

type FeedState = {
  feeds: GeneratedFeed[];
  currentFeedId: string | null;
  _hasHydrated: boolean;
  setHasHydrated: (value: boolean) => void;
  addFeed: (feed: GeneratedFeed) => void;
  setCurrentFeed: (id: string | null) => void;
  setActiveVariant: (feedId: string, index: number) => void;
  swapPhotos: (feedId: string, photoIdA: string, photoIdB: string) => void;
  reorderPhotos: (feedId: string, photoIds: string[]) => void;
  getFeed: (id: string) => GeneratedFeed | undefined;
};

export const useFeedStore = create<FeedState>()(
  persist(
    (set, get) => ({
      feeds: [],
      currentFeedId: null,
      _hasHydrated: false,
      setHasHydrated: (value) => set({ _hasHydrated: value }),
      addFeed: (feed) =>
        set((state) => ({
          feeds: [feed, ...state.feeds],
          currentFeedId: feed.id,
        })),
      setCurrentFeed: (id) => set({ currentFeedId: id }),
      setActiveVariant: (feedId, index) =>
        set((state) => ({
          feeds: state.feeds.map((f) =>
            f.id === feedId ? { ...f, activeVariantIndex: index } : f,
          ),
        })),
      swapPhotos: (feedId, photoIdA, photoIdB) =>
        set((state) => ({
          feeds: state.feeds.map((f) => {
            if (f.id !== feedId) return f;
            const variants = [...f.variants];
            const active = variants[f.activeVariantIndex];
            if (!active) return f;
            variants[f.activeVariantIndex] = {
              ...active,
              photoIds: swapPhotoIds(active.photoIds, photoIdA, photoIdB),
            };
            return { ...f, variants };
          }),
        })),
      reorderPhotos: (feedId, photoIds) =>
        set((state) => ({
          feeds: state.feeds.map((f) => {
            if (f.id !== feedId) return f;
            const variants = [...f.variants];
            const active = variants[f.activeVariantIndex];
            if (active) {
              variants[f.activeVariantIndex] = { ...active, photoIds };
            }
            return { ...f, variants };
          }),
        })),
      getFeed: (id) => get().feeds.find((f) => f.id === id),
    }),
    {
      name: 'feedai-feeds',
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (state) => ({
        feeds: state.feeds,
        currentFeedId: state.currentFeedId,
      }),
      onRehydrateStorage: () => (state) => {
        state?.setHasHydrated(true);
      },
    },
  ),
);
