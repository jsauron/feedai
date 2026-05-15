import { create } from 'zustand';

export type ImportedPhoto = {
  id: string;
  uri: string;
  width: number;
  height: number;
  /** Timestamp ms (EXIF / création asset) pour regroupement rafale. */
  takenAt?: number;
  latitude?: number;
  longitude?: number;
  /** Position dans la sélection galerie (rafales / carrousels). */
  importIndex?: number;
  /** Conservé lors d’une ré-analyse pour l’avant/après. */
  originalUri?: string;
};

const MAX_PHOTOS = 50;

type PhotoState = {
  photos: ImportedPhoto[];
  isCompressing: boolean;
  compressCurrent: number;
  compressTotal: number;
  addPhotos: (items: ImportedPhoto[]) => void;
  addPhoto: (item: ImportedPhoto) => void;
  removePhoto: (id: string) => void;
  clearPhotos: () => void;
  setCompressing: (value: boolean) => void;
  setCompressProgress: (current: number, total: number) => void;
};

export const usePhotoStore = create<PhotoState>((set, get) => ({
  photos: [],
  isCompressing: false,
  compressCurrent: 0,
  compressTotal: 0,
  addPhotos: (items) => {
    const remaining = MAX_PHOTOS - get().photos.length;
    if (remaining <= 0) return;
    set((state) => ({
      photos: [...state.photos, ...items.slice(0, remaining)],
    }));
  },
  addPhoto: (item) => {
    const remaining = MAX_PHOTOS - get().photos.length;
    if (remaining <= 0) return;
    set((state) => ({ photos: [...state.photos, item] }));
  },
  removePhoto: (id) => set((state) => ({ photos: state.photos.filter((p) => p.id !== id) })),
  clearPhotos: () => set({ photos: [] }),
  setCompressing: (value) =>
    set({
      isCompressing: value,
      compressCurrent: value ? get().compressCurrent : 0,
      compressTotal: value ? get().compressTotal : 0,
    }),
  setCompressProgress: (current, total) => set({ compressCurrent: current, compressTotal: total }),
}));

export const PHOTO_LIMIT = MAX_PHOTOS;
