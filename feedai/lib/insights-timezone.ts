import type { InsightsAudienceCountryCode } from '@/constants/insights-audience';
import type { DayOfWeek, InsightsHours, InsightsTimeSlot } from '@/constants/insights-hours';

/** Fuseau IANA principal par pays audience (Insights Instagram). */
export const AUDIENCE_IANA_TIMEZONE: Record<InsightsAudienceCountryCode, string> = {
  FR: 'Europe/Paris',
  BE: 'Europe/Brussels',
  CH: 'Europe/Zurich',
  CA: 'America/Toronto',
  US: 'America/New_York',
  GB: 'Europe/London',
  DE: 'Europe/Berlin',
  ES: 'Europe/Madrid',
  IT: 'Europe/Rome',
  MA: 'Africa/Casablanca',
  OTHER: 'UTC',
};

const WEEKDAY_TO_DOW: Record<string, DayOfWeek> = {
  Sun: 0,
  Mon: 1,
  Tue: 2,
  Wed: 3,
  Thu: 4,
  Fri: 5,
  Sat: 6,
};

const TZ_SHORT_LABELS: Record<string, string> = {
  'Europe/Paris': 'Paris',
  'Europe/Brussels': 'Bruxelles',
  'Europe/Zurich': 'Zurich',
  'America/Toronto': 'Toronto',
  'America/New_York': 'New York',
  'Europe/London': 'Londres',
  'Europe/Berlin': 'Berlin',
  'Europe/Madrid': 'Madrid',
  'Europe/Rome': 'Rome',
  'Africa/Casablanca': 'Casablanca',
};

export function getDeviceTimezone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone;
  } catch {
    return 'UTC';
  }
}

export function getAudienceTimezone(country: InsightsAudienceCountryCode): string {
  if (country === 'OTHER') {
    return getDeviceTimezone();
  }
  return AUDIENCE_IANA_TIMEZONE[country];
}

export function getTimezoneShortLabel(iana: string): string {
  if (TZ_SHORT_LABELS[iana]) return TZ_SHORT_LABELS[iana];
  const tail = iana.split('/').pop();
  return tail ? tail.replace(/_/g, ' ') : iana;
}

export function formatInsightsSlot(slot: InsightsTimeSlot): string {
  return `${String(slot.hour).padStart(2, '0')}:${String(slot.minute).padStart(2, '0')}`;
}

type ZonedParts = {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  dow: DayOfWeek;
};

function getZonedParts(utc: Date, timeZone: string): ZonedParts {
  const dtf = new Intl.DateTimeFormat('en-US', {
    timeZone,
    weekday: 'short',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
  const parts = dtf.formatToParts(utc);
  const get = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((p) => p.type === type)?.value ?? '0';

  const weekday = get('weekday');
  const dow = WEEKDAY_TO_DOW[weekday] ?? (0 as DayOfWeek);

  return {
    year: Number.parseInt(get('year'), 10),
    month: Number.parseInt(get('month'), 10),
    day: Number.parseInt(get('day'), 10),
    hour: Number.parseInt(get('hour'), 10),
    minute: Number.parseInt(get('minute'), 10),
    dow,
  };
}

/** Prochaine occurrence du jour de semaine (ancre stable pour la conversion DST). */
export function anchorDateForDow(dow: DayOfWeek, ref = new Date()): Date {
  const d = new Date(ref);
  d.setHours(12, 0, 0, 0);
  const cur = d.getDay() as DayOfWeek;
  const add = (dow - cur + 7) % 7;
  d.setDate(d.getDate() + add);
  return d;
}

/** Horloge murale dans `timeZone` → instant UTC. */
export function wallClockInTimezoneToUtc(
  year: number,
  month: number,
  day: number,
  hour: number,
  minute: number,
  timeZone: string,
): Date {
  let guess = Date.UTC(year, month - 1, day, hour, minute, 0, 0);

  for (let i = 0; i < 5; i++) {
    const parts = getZonedParts(new Date(guess), timeZone);
    const targetMidnight = Date.UTC(year, month - 1, day);
    const actualMidnight = Date.UTC(parts.year, parts.month - 1, parts.day);
    const dayDiffMs = targetMidnight - actualMidnight;
    const minuteDiff = (hour - parts.hour) * 60 + (minute - parts.minute);
    const correctionMs = dayDiffMs + minuteDiff * 60 * 1000;
    if (correctionMs === 0) break;
    guess += correctionMs;
  }

  return new Date(guess);
}

export function utcToWallClockInTimezone(utc: Date, timeZone: string): ZonedParts {
  return getZonedParts(utc, timeZone);
}

/**
 * Convertit une heure « comme sur Insights » (fuseau audience) vers le fuseau du téléphone.
 */
export function convertWallClockBetweenTimezones(
  dow: DayOfWeek,
  hour: number,
  minute: number,
  fromTimeZone: string,
  toTimeZone: string,
  anchorRef = new Date(),
): { dow: DayOfWeek; hour: number; minute: number } {
  if (fromTimeZone === toTimeZone) {
    return { dow, hour, minute };
  }

  const anchor = anchorDateForDow(dow, anchorRef);
  const utc = wallClockInTimezoneToUtc(
    anchor.getFullYear(),
    anchor.getMonth() + 1,
    anchor.getDate(),
    hour,
    minute,
    fromTimeZone,
  );
  const target = utcToWallClockInTimezone(utc, toTimeZone);
  return { dow: target.dow, hour: target.hour, minute: target.minute };
}

export function convertInsightsSlotToDevice(
  dow: DayOfWeek,
  slot: InsightsTimeSlot,
  audienceCountry: InsightsAudienceCountryCode,
): { dow: DayOfWeek; slot: InsightsTimeSlot } {
  const fromTz = getAudienceTimezone(audienceCountry);
  const toTz = getDeviceTimezone();
  const converted = convertWallClockBetweenTimezones(
    dow,
    slot.hour,
    slot.minute,
    fromTz,
    toTz,
  );
  return {
    dow: converted.dow,
    slot: { hour: converted.hour, minute: converted.minute },
  };
}

/** Heures saisies (fuseau audience) → heures pour planifier (fuseau téléphone). */
export function convertInsightsHoursToDeviceTimezone(
  hours: InsightsHours,
  audienceCountry: InsightsAudienceCountryCode,
): InsightsHours {
  const fromTz = getAudienceTimezone(audienceCountry);
  const toTz = getDeviceTimezone();
  if (fromTz === toTz) {
    return { ...hours };
  }

  const result: InsightsHours = {};
  for (const [dowKey, slot] of Object.entries(hours)) {
    if (!slot) continue;
    const dow = Number(dowKey) as DayOfWeek;
    const { dow: deviceDow, slot: deviceSlot } = convertInsightsSlotToDevice(
      dow,
      slot,
      audienceCountry,
    );
    result[deviceDow] = deviceSlot;
  }
  return result;
}

export function needsTimezoneConversion(
  audienceCountry: InsightsAudienceCountryCode,
): boolean {
  return getAudienceTimezone(audienceCountry) !== getDeviceTimezone();
}
