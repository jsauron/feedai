import { create } from 'zustand';

import { VISUAL_STYLES } from '@/constants/styles';

type StyleState = {
  selectedStyleId: string;
  artisticDirection: string;
  setStyleId: (id: string) => void;
  setArtisticDirection: (text: string) => void;
};

export const useStyleStore = create<StyleState>((set) => ({
  selectedStyleId: VISUAL_STYLES[0].id,
  artisticDirection: '',
  setStyleId: (id) => set({ selectedStyleId: id }),
  setArtisticDirection: (text) => set({ artisticDirection: text }),
}));
