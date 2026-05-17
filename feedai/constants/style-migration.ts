/** Anciens styleId → preset actuel (feeds déjà sauvegardés). */
export const LEGACY_STYLE_ID_MAP: Record<string, string> = {
  clean_girl: 'soft_luxury',
  warm_vintage: 'retro_instant',
  fashion_editorial: 'editorial_bw',
};

export function resolveStyleId(styleId: string): string {
  return LEGACY_STYLE_ID_MAP[styleId] ?? styleId;
}
