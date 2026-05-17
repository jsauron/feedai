import { create } from 'zustand';

import type { ImportedPhoto } from '@/stores/photoStore';

type FeedAddState = {
  feedId: string | null;
  photos: ImportedPhoto[];
  setSession: (feedId: string, photos: ImportedPhoto[]) => void;
  clear: () => void;
};

/** Photos en attente d’analyse avant fusion dans un feed existant (non persisté). */
export const useFeedAddStore = create<FeedAddState>((set) => ({
  feedId: null,
  photos: [],
  setSession: (feedId, photos) => set({ feedId, photos }),
  clear: () => set({ feedId: null, photos: [] }),
}));
