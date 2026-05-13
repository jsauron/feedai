import { create } from 'zustand';

export type ImportedPhoto = {
  id: string;
  uri: string;
  width: number;
  height: number;
};

const MAX_PHOTOS = 50;

type PhotoState = {
  photos: ImportedPhoto[];
  isCompressing: boolean;
  addPhotos: (items: ImportedPhoto[]) => void;
  removePhoto: (id: string) => void;
  clearPhotos: () => void;
  setCompressing: (value: boolean) => void;
};

export const usePhotoStore = create<PhotoState>((set, get) => ({
  photos: [],
  isCompressing: false,
  addPhotos: (items) => {
    const remaining = MAX_PHOTOS - get().photos.length;
    if (remaining <= 0) return;
    set((state) => ({
      photos: [...state.photos, ...items.slice(0, remaining)],
    }));
  },
  removePhoto: (id) => set((state) => ({ photos: state.photos.filter((p) => p.id !== id) })),
  clearPhotos: () => set({ photos: [] }),
  setCompressing: (value) => set({ isCompressing: value }),
}));

export const PHOTO_LIMIT = MAX_PHOTOS;
