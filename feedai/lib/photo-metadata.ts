/** Parse EXIF DateTimeOriginal ("2023:09:15 14:30:00") → timestamp ms. */
export function parseExifDateTime(raw?: string): number | undefined {
  if (!raw || typeof raw !== 'string') return undefined;
  const normalized = raw.trim().replace(/^(\d{4}):(\d{2}):(\d{2})/, '$1-$2-$3');
  const ms = Date.parse(normalized.replace(' ', 'T'));
  return Number.isNaN(ms) ? undefined : ms;
}

export type PickerAssetMeta = {
  creationTime?: number;
  exif?: Record<string, unknown>;
};

/** Horodatage pour le clustering carrousel côté backend. */
export function extractPhotoMetadata(asset: PickerAssetMeta): {
  takenAt?: number;
} {
  const exif = asset.exif;
  const exifTime =
    parseExifDateTime(
      (exif?.DateTimeOriginal as string | undefined) ??
        (exif?.DateTime as string | undefined),
    ) ?? undefined;

  let takenAt = exifTime;
  if (takenAt === undefined && typeof asset.creationTime === 'number') {
    takenAt =
      asset.creationTime > 1e12 ? asset.creationTime : asset.creationTime * 1000;
  }

  return { takenAt };
}
