import { create } from 'zustand';

import { resolveStyleId } from '@/constants/style-migration';

type StyleState = {
  selectedStyleId: string;
  /** 0.35–1.0 — intensité retouche (LUT + grade) */
  gradeIntensity: number;
  setStyleId: (id: string) => void;
  setGradeIntensity: (value: number) => void;
};

export const useStyleStore = create<StyleState>((set) => ({
  selectedStyleId: 'natural_editorial',
  gradeIntensity: 0.85,
  setStyleId: (id) => set({ selectedStyleId: resolveStyleId(id) }),
  setGradeIntensity: (gradeIntensity) =>
    set({ gradeIntensity: Math.max(0.35, Math.min(1, gradeIntensity)) }),
}));
