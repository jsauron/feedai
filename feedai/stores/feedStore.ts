import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { resolveStyleId } from '@/constants/style-migration';
import { applyPhotoRemovalToVariant, countPhotosInSlots } from '@/lib/feed-remove-photo';
import {
  mergeSlotsIntoCarousel,
  reorderSlotsArray,
  slotsToPhotoIds,
} from '@/lib/feed-carousel-merge';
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
  /** Hors grille FeedAI (affichée en fin de feed, style appliqué). */
  feedExcluded?: boolean;
  /** Réintégrée manuellement dans la grille. */
  feedAuthorized?: boolean;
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
  /** Nom personnalisé (optionnel). */
  name?: string;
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
  splitCarouselSlot: (feedId: string, slotIndex: number) => string | null;
  reorderSlots: (feedId: string, fromSlotIndex: number, toSlotIndex: number) => void;
  reorderPhotos: (feedId: string, photoIds: string[]) => void;
  updateFeed: (feedId: string, updates: Partial<GeneratedFeed>) => void;
  renameFeed: (feedId: string, name: string) => void;
  updatePhoto: (feedId: string, photoId: string, patch: Partial<FeedPhoto>) => void;
  removeFeed: (feedId: string) => void;
  /** Retire une photo du feed (toutes variantes). Erreur si dernière photo. */
  removePhotoFromFeed: (feedId: string, photoId: string) => string | null;
  /** Réintègre une photo exclue en fin de grille (nouveau slot en dernière position). */
  authorizePhotoInFeed: (feedId: string, photoId: string) => string | null;
  /** Retire une photo de la grille sans la supprimer (section hors grille). */
  excludePhotoFromFeed: (feedId: string, photoId: string) => string | null;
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
            const active = f.variants[f.activeVariantIndex];
            if (!active) return f;

            const check = mergeSlotsIntoCarousel(
              active.slots,
              sourceSlotIndex,
              targetSlotIndex,
            );
            if (!check.ok) {
              errorMessage = check.message;
              return f;
            }

            const variants = f.variants.map((variant) => {
              const result = mergeSlotsIntoCarousel(
                variant.slots,
                sourceSlotIndex,
                targetSlotIndex,
              );
              if (!result.ok) return variant;
              return {
                ...variant,
                slots: result.slots,
                photoIds: slotsToPhotoIds(result.slots),
              };
            });

            return { ...f, variants };
          }),
        }));
        return errorMessage;
      },
      splitCarouselSlot: (feedId, slotIndex) => {
        let errorMessage: string | null = null;
        set((state) => ({
          feeds: state.feeds.map((f) => {
            if (f.id !== feedId) return f;
            const active = f.variants[f.activeVariantIndex];
            const activeSlot = active?.slots[slotIndex];
            if (!activeSlot) {
              errorMessage = 'Carrousel introuvable.';
              return f;
            }
            if ((activeSlot.kind !== 'carousel' && activeSlot.photoIds.length <= 1) || activeSlot.photoIds.length < 2) {
              errorMessage = 'Ce slot n’est pas un carrousel.';
              return f;
            }
            const heroId = activeSlot.photoIds[0];
            const variantIndexes = f.variants.map((variant) =>
              variant.slots.findIndex((s) => s.photoIds[0] === heroId && s.photoIds.length > 1),
            );
            if (variantIndexes.some((idx) => idx < 0)) {
              errorMessage = 'Scission impossible sur toutes les variantes.';
              return f;
            }

            const variants = f.variants.map((variant, variantIdx) => {
              const variantSlotIndex = variantIndexes[variantIdx];
              const slot = variant.slots[variantSlotIndex];
              const splitSingles = slot.photoIds.map((photoId) => ({
                photoIds: [photoId],
                kind: 'single' as const,
                reason: 'Publication séparée du carrousel',
              }));
              const slots = [
                ...variant.slots.slice(0, variantSlotIndex),
                ...splitSingles,
                ...variant.slots.slice(variantSlotIndex + 1),
              ];
              return {
                ...variant,
                slots,
                photoIds: slotsToPhotoIds(slots),
              };
            });

            return { ...f, variants };
          }),
        }));
        return errorMessage;
      },
      reorderSlots: (feedId, fromSlotIndex, toSlotIndex) =>
        set((state) => ({
          feeds: state.feeds.map((f) => {
            if (f.id !== feedId) return f;
            const variants = f.variants.map((variant) => {
              const slots = reorderSlotsArray(variant.slots, fromSlotIndex, toSlotIndex);
              return {
                ...variant,
                slots,
                photoIds: slotsToPhotoIds(slots),
              };
            });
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
      updateFeed: (feedId, updates) =>
        set((state) => ({
          feeds: state.feeds.map((f) => (f.id === feedId ? { ...f, ...updates } : f)),
        })),
      renameFeed: (feedId, name) =>
        set((state) => ({
          feeds: state.feeds.map((f) =>
            f.id === feedId ? { ...f, name: name.trim() || undefined } : f,
          ),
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
      authorizePhotoInFeed: (feedId, photoId) => {
        let errorMessage: string | null = null;
        set((state) => ({
          feeds: state.feeds.map((f) => {
            if (f.id !== feedId) return f;
            const photo = f.photos.find((p) => p.id === photoId);
            if (!photo) {
              errorMessage = 'Photo introuvable.';
              return f;
            }
            const alreadyInGrid = f.variants.some((v) =>
              v.slots.some((s) => s.photoIds.includes(photoId)),
            );
            if (alreadyInGrid && photo.feedExcluded !== true) {
              errorMessage = 'Cette photo est déjà dans le feed.';
              return f;
            }

            const photos = f.photos.map((p) =>
              p.id === photoId
                ? { ...p, feedExcluded: false, feedAuthorized: true }
                : p,
            );

            const variants = f.variants.map((variant) => {
              const cleaned = variant.slots
                .map((slot) => ({
                  ...slot,
                  photoIds: slot.photoIds.filter((id) => id !== photoId),
                }))
                .filter((slot) => slot.photoIds.length > 0);

              cleaned.push({
                photoIds: [photoId],
                kind: 'single',
                reason: 'Réintégrée dans le feed',
              });

              return {
                ...variant,
                slots: cleaned,
                photoIds: slotsToPhotoIds(cleaned),
              };
            });

            return { ...f, photos, variants };
          }),
        }));
        return errorMessage;
      },
      excludePhotoFromFeed: (feedId, photoId) => {
        let errorMessage: string | null = null;
        set((state) => ({
          feeds: state.feeds.map((f) => {
            if (f.id !== feedId) return f;
            const photo = f.photos.find((p) => p.id === photoId);
            if (!photo) {
              errorMessage = 'Photo introuvable.';
              return f;
            }

            const active = f.variants[f.activeVariantIndex];
            const isInActiveGrid = Boolean(
              active?.slots.some((slot) => slot.photoIds.includes(photoId)),
            );
            if (!isInActiveGrid) {
              errorMessage = 'Cette photo est déjà hors grille.';
              return f;
            }

            const variants = f.variants.map((v) => applyPhotoRemovalToVariant(v, photoId));
            const nextActive = variants[f.activeVariantIndex];
            if (nextActive && countPhotosInSlots(nextActive.slots) === 0) {
              errorMessage = 'Impossible de retirer la dernière publication visible.';
              return f;
            }

            const photos = f.photos.map((p) =>
              p.id === photoId
                ? { ...p, feedExcluded: true, feedAuthorized: false }
                : p,
            );
            return { ...f, photos, variants };
          }),
        }));
        return errorMessage;
      },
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
      getFeed: (id) => {
        const feed = get().feeds.find((f) => f.id === id);
        if (!feed) return undefined;
        const styleId = resolveStyleId(feed.styleId);
        return styleId === feed.styleId ? feed : { ...feed, styleId };
      },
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
