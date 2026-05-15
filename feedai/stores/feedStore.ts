import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { applyPhotoRemovalToVariant, countPhotosInSlots } from '@/lib/feed-remove-photo';
import { mergeSlotsIntoCarousel, slotsToPhotoIds } from '@/lib/feed-carousel-merge';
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
  /** Image galerie avant retouche FeedAI (lumière / couleurs uniquement). */
  originalUri?: string;
  width: number;
  height: number;
  scores: PhotoScores;
  /** Légendes Instagram proposées (cache local). */
  captions?: string[];
  /** Hashtags curatés (cache local, selon hashtagMode). */
  hashtags?: string[];
  hashtagMode?: 'none' | 'discreet' | 'discovery';
  takenAt?: number;
  latitude?: number;
  longitude?: number;
  importIndex?: number;
};

export type FeedSlot = {
  photoIds: string[];
  kind: 'single' | 'carousel';
  reason?: string;
};

export type FeedVariant = {
  id: string;
  photoIds: string[];
  slots: FeedSlot[];
};

export type GeneratedFeed = {
  id: string;
  styleId: string;
  artisticDirection: string;
  /** 0.35–1.0 — intensité LUT / retouche utilisée à la génération */
  gradeIntensity?: number;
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
  mergeSlotsIntoCarousel: (feedId: string, sourceSlotIndex: number, targetSlotIndex: number) => string | null;
  reorderPhotos: (feedId: string, photoIds: string[]) => void;
  updateFeed: (feedId: string, updates: Partial<GeneratedFeed>) => void;
  updatePhoto: (feedId: string, photoId: string, patch: Partial<FeedPhoto>) => void;
  removeFeed: (feedId: string) => void;
  /** Retire une photo du feed (toutes variantes). Erreur si dernière photo. */
  removePhotoFromFeed: (feedId: string, photoId: string) => string | null;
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
            const variants = f.variants.map((variant) => ({
              ...variant,
              photoIds: swapPhotoIds(variant.photoIds, photoIdA, photoIdB),
              slots: variant.slots.map((slot) => ({
                ...slot,
                photoIds: swapPhotoIds(slot.photoIds, photoIdA, photoIdB),
              })),
            }));
            return { ...f, variants };
          }),
        })),
      mergeSlotsIntoCarousel: (feedId, sourceSlotIndex, targetSlotIndex) => {
        let errorMessage: string | null = null;
        set((state) => ({
          feeds: state.feeds.map((f) => {
            if (f.id !== feedId) return f;
            const variants = [...f.variants];
            const active = variants[f.activeVariantIndex];
            if (!active) return f;

            const result = mergeSlotsIntoCarousel(
              active.slots,
              sourceSlotIndex,
              targetSlotIndex,
            );
            if (!result.ok) {
              errorMessage = result.message;
              return f;
            }

            variants[f.activeVariantIndex] = {
              ...active,
              slots: result.slots,
              photoIds: slotsToPhotoIds(result.slots),
            };
            return { ...f, variants };
          }),
        }));
        return errorMessage;
      },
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
      updateFeed: (feedId, updates) =>
        set((state) => ({
          feeds: state.feeds.map((f) => (f.id === feedId ? { ...f, ...updates } : f)),
        })),
      updatePhoto: (feedId, photoId, patch) =>
        set((state) => ({
          feeds: state.feeds.map((f) =>
            f.id !== feedId
              ? f
              : {
                  ...f,
                  photos: f.photos.map((p) => (p.id === photoId ? { ...p, ...patch } : p)),
                },
          ),
        })),
      removeFeed: (feedId) =>
        set((state) => {
          const feeds = state.feeds.filter((f) => f.id !== feedId);
          return {
            feeds,
            currentFeedId:
              state.currentFeedId === feedId ? (feeds[0]?.id ?? null) : state.currentFeedId,
          };
        }),
      removePhotoFromFeed: (feedId, photoId) => {
        let errorMessage: string | null = null;
        set((state) => ({
          feeds: state.feeds.map((f) => {
            if (f.id !== feedId) return f;
            if (!f.photos.some((p) => p.id === photoId)) return f;
            if (f.photos.length <= 1) {
              errorMessage = 'Il faut garder au moins une photo dans le feed.';
              return f;
            }

            const nextPhotos = f.photos.filter((p) => p.id !== photoId);
            const variants = f.variants.map((v) => applyPhotoRemovalToVariant(v, photoId));

            const active = variants[f.activeVariantIndex];
            if (active && countPhotosInSlots(active.slots) === 0) {
              errorMessage = 'Impossible de retirer la dernière publication visible.';
              return f;
            }

            return { ...f, photos: nextPhotos, variants };
          }),
        }));
        return errorMessage;
      },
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
