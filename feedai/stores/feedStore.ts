import { create } from 'zustand';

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
  addFeed: (feed: GeneratedFeed) => void;
  setCurrentFeed: (id: string | null) => void;
  setActiveVariant: (feedId: string, index: number) => void;
  reorderPhotos: (feedId: string, photoIds: string[]) => void;
  getFeed: (id: string) => GeneratedFeed | undefined;
};

export const useFeedStore = create<FeedState>((set, get) => ({
  feeds: [],
  currentFeedId: null,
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
}));
