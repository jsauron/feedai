/** Parse EXIF DateTimeOriginal ("2023:09:15 14:30:00") → timestamp ms. */
export function parseExifDateTime(raw?: string): number | undefined {
  if (!raw || typeof raw !== 'string') return undefined;
  const normalized = raw.trim().replace(/^(\d{4}):(\d{2}):(\d{2})/, '$1-$2-$3');
  const ms = Date.parse(normalized.replace(' ', 'T'));
  return Number.isNaN(ms) ? undefined : ms;
}

function parseGpsCoord(value: unknown, ref?: unknown): number | undefined {
  if (typeof value === 'number' && Number.isFinite(value)) {
    const sign = ref === 'S' || ref === 'W' ? -1 : 1;
    return value * sign;
  }
  if (Array.isArray(value) && value.length >= 1) {
    const [deg, min = 0, sec = 0] = value.map(Number);
    if (!Number.isFinite(deg)) return undefined;
    const decimal = deg + min / 60 + sec / 3600;
    const sign = ref === 'S' || ref === 'W' ? -1 : 1;
    return decimal * sign;
  }
  return undefined;
}

/** Extrait latitude / longitude depuis l'objet EXIF Expo. */
export function parseExifGps(exif?: Record<string, unknown>): {
  latitude?: number;
  longitude?: number;
} {
  if (!exif) return {};

  const lat = parseGpsCoord(exif.GPSLatitude, exif.GPSLatitudeRef);
  const lon = parseGpsCoord(exif.GPSLongitude, exif.GPSLongitudeRef);

  return {
    latitude: lat,
    longitude: lon,
  };
}

export type PickerAssetMeta = {
  creationTime?: number;
  exif?: Record<string, unknown>;
  location?: { latitude?: number; longitude?: number };
};

/** Horodatage + GPS pour le clustering carrousel côté backend. */
export function extractPhotoMetadata(asset: PickerAssetMeta): {
  takenAt?: number;
  latitude?: number;
  longitude?: number;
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

  const gps = parseExifGps(exif);
  const latitude = asset.location?.latitude ?? gps.latitude;
  const longitude = asset.location?.longitude ?? gps.longitude;

  return { takenAt, latitude, longitude };
}
