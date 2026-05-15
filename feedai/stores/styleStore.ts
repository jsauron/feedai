import { create } from 'zustand';

import { VISUAL_STYLES } from '@/constants/styles';

type StyleState = {
  selectedStyleId: string;
  /** 0.35–1.0 — intensité retouche (LUT + grade) */
  gradeIntensity: number;
  setStyleId: (id: string) => void;
  setGradeIntensity: (value: number) => void;
};

export const useStyleStore = create<StyleState>((set) => ({
  selectedStyleId: VISUAL_STYLES[0].id,
  gradeIntensity: 0.85,
  setStyleId: (id) => set({ selectedStyleId: id }),
  setGradeIntensity: (gradeIntensity) =>
    set({ gradeIntensity: Math.max(0.35, Math.min(1, gradeIntensity)) }),
}));
