/**
 * Format publication Instagram (feed profil) — portrait 4:5 depuis 2024–2025.
 * Export HD : 1080×1350 px.
 */
export const INSTAGRAM_FEED_COLS = 3;
export const INSTAGRAM_FEED_GAP = 2;

/** largeur / hauteur (ex. 4:5 portrait → 0.8) */
export const INSTAGRAM_FEED_ASPECT_WIDTH_OVER_HEIGHT = 4 / 5;

export const INSTAGRAM_EXPORT_WIDTH = 1080;
export const INSTAGRAM_EXPORT_HEIGHT = 1350;

export function feedGridColumnWidth(
  screenWidth: number,
  horizontalPadding = 24,
  gap = INSTAGRAM_FEED_GAP,
  cols = INSTAGRAM_FEED_COLS,
): number {
  return (screenWidth - horizontalPadding * 2 - gap * (cols - 1)) / cols;
}

/** Hauteur d’une case grille profil (portrait 4:5). */
export function feedGridCellHeight(columnWidth: number): number {
  return columnWidth / INSTAGRAM_FEED_ASPECT_WIDTH_OVER_HEIGHT;
}
