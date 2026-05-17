import type { CadencePlanId } from '@/constants/publish-plans';
import type { DayOfWeek, InsightsHours } from '@/constants/insights-hours';

export type SchedulePublicationInput = {
  heroId: string;
  slotIndex: number;
  isCarousel: boolean;
  posted: boolean;
};

export type BuildCadenceOptions = {
  /** Créneaux figés (modification manuelle) — conservés lors du recalcul auto. */
  lockedByHeroId?: Map<string, Date>;
};

type PlanRules = {
  minGapMs: number;
  maxPostsPer7Days: number;
  allowedDows: DayOfWeek[];
  carouselMinGap: number;
  sameDayForbidden: boolean;
};

const PLAN_RULES: Record<CadencePlanId, PlanRules> = {
  editorial_slow: {
    minGapMs: 72 * 60 * 60 * 1000,
    maxPostsPer7Days: 3,
    allowedDows: [2, 4, 6],
    carouselMinGap: 3,
    sameDayForbidden: false,
  },
  balanced: {
    minGapMs: 48 * 60 * 60 * 1000,
    maxPostsPer7Days: 4,
    allowedDows: [1, 3, 5, 6],
    carouselMinGap: 2,
    sameDayForbidden: false,
  },
  launch: {
    minGapMs: 24 * 60 * 60 * 1000,
    maxPostsPer7Days: 5,
    allowedDows: [0, 1, 2, 3, 4, 5, 6],
    carouselMinGap: 2,
    sameDayForbidden: true,
  },
};

const MIN_FUTURE_MS = 2 * 60 * 60 * 1000;

function defaultTimeForDow(dow: DayOfWeek): { hour: number; minute: number } {
  if (dow === 6) return { hour: 10, minute: 30 };
  if (dow === 0) return { hour: 11, minute: 0 };
  return { hour: 12, minute: 0 };
}

export function resolvePublicationTime(base: Date, insightsHours?: InsightsHours): Date {
  const d = new Date(base);
  const dow = d.getDay() as DayOfWeek;
  const custom = insightsHours?.[dow];
  const { hour, minute } = custom ?? defaultTimeForDow(dow);
  d.setHours(hour, minute, 0, 0);
  return d;
}

function startOfDay(d: Date): Date {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
}

function isSameDay(a: Date, b: Date): boolean {
  return startOfDay(a).getTime() === startOfDay(b).getTime();
}

function countInRollingWeek(dates: Date[], anchor: Date): number {
  const end = anchor.getTime();
  const start = end - 7 * 24 * 60 * 60 * 1000;
  return dates.filter((d) => d.getTime() > start && d.getTime() <= end).length;
}

/** Score un jour pour choisir le créneau le plus propice (Insights / heures de pointe). */
function scoreDayOfWeek(dow: DayOfWeek, effective: InsightsHours): number {
  const slot = effective[dow] ?? defaultTimeForDow(dow);
  let score = effective[dow] ? 24 : 8;
  if (slot.hour >= 17 && slot.hour <= 21) score += 6;
  if (dow >= 1 && dow <= 5) score += 2;
  if (dow === 6 || dow === 0) score += 1;
  return score;
}

/** Parmi les jours autorisés, choisit le prochain créneau optimal (pas seulement le premier). */
function advanceToBestAllowedDow(
  cursor: Date,
  allowedDows: DayOfWeek[],
  effective: InsightsHours,
): Date {
  const minAt = Date.now() + MIN_FUTURE_MS;
  const baseDay = startOfDay(cursor);

  let best: { at: Date; score: number } | null = null;

  for (let offset = 0; offset < 21; offset++) {
    const day = new Date(baseDay);
    day.setDate(day.getDate() + offset);
    const dow = day.getDay() as DayOfWeek;
    if (!allowedDows.includes(dow)) continue;

    const candidate = resolvePublicationTime(day, effective);
    if (candidate.getTime() < minAt) continue;

    const score = scoreDayOfWeek(dow, effective);
    if (
      !best ||
      score > best.score ||
      (score === best.score && candidate.getTime() < best.at.getTime())
    ) {
      best = { at: candidate, score };
    }
  }

  if (best) return best.at;

  const fallback = new Date(baseDay);
  fallback.setDate(fallback.getDate() + 1);
  return resolvePublicationTime(fallback, effective);
}

function canPlaceAt(
  candidate: Date,
  placed: Date[],
  rules: PlanRules,
  isCarousel: boolean,
  carouselIndices: number[],
): boolean {
  if (rules.sameDayForbidden && placed.some((p) => isSameDay(p, candidate))) {
    return false;
  }

  if (placed.length > 0) {
    const last = placed[placed.length - 1];
    if (candidate.getTime() - last.getTime() < rules.minGapMs) return false;
  }

  for (const p of placed) {
    if (Math.abs(candidate.getTime() - p.getTime()) < rules.minGapMs * 0.9) {
      return false;
    }
  }

  if (countInRollingWeek(placed, candidate) >= rules.maxPostsPer7Days) return false;

  if (isCarousel && carouselIndices.length > 0) {
    const lastCarouselIdx = carouselIndices[carouselIndices.length - 1];
    const gapSinceCarousel = placed.length - lastCarouselIdx;
    if (gapSinceCarousel < rules.carouselMinGap - 1) return false;
  }

  return true;
}

/**
 * Répartit les publications non postées sur un calendrier optimal (plan + Insights effectifs).
 * Les dates retournées = heure de publication cible.
 */
export function buildCadenceSchedule(
  publications: SchedulePublicationInput[],
  planId: CadencePlanId,
  startFrom: Date,
  insightsHours?: InsightsHours,
  options?: BuildCadenceOptions,
): Map<string, Date> {
  const rules = PLAN_RULES[planId];
  const effective = insightsHours ?? {};
  const locked = options?.lockedByHeroId ?? new Map<string, Date>();
  const pending = publications.filter((p) => !p.posted);
  const result = new Map<string, Date>();

  if (!pending.length) return result;

  for (const pub of pending) {
    const lockedAt = locked.get(pub.heroId);
    if (lockedAt) result.set(pub.heroId, lockedAt);
  }

  const toPlace = pending.filter((p) => !result.has(p.heroId));
  if (!toPlace.length) return result;

  const placed: Date[] = [...result.values()].sort((a, b) => a.getTime() - b.getTime());
  const carouselIndices: number[] = [];
  placed.forEach((at, idx) => {
    const pub = pending.find((p) => result.get(p.heroId)?.getTime() === at.getTime());
    if (pub?.isCarousel) carouselIndices.push(idx);
  });

  let cursor = advanceToBestAllowedDow(new Date(startFrom), rules.allowedDows, effective);
  if (placed.length > 0) {
    const last = placed[placed.length - 1];
    cursor = advanceToBestAllowedDow(
      new Date(last.getTime() + rules.minGapMs),
      rules.allowedDows,
      effective,
    );
  }

  for (const pub of toPlace) {
    let attempts = 0;
    while (attempts < 120) {
      if (!rules.allowedDows.includes(cursor.getDay() as DayOfWeek)) {
        cursor = advanceToBestAllowedDow(
          new Date(cursor.getTime() + 24 * 60 * 60 * 1000),
          rules.allowedDows,
          effective,
        );
        attempts++;
        continue;
      }

      const candidate = resolvePublicationTime(cursor, effective);

      if (canPlaceAt(candidate, placed, rules, pub.isCarousel, carouselIndices)) {
        result.set(pub.heroId, candidate);
        placed.push(candidate);
        placed.sort((a, b) => a.getTime() - b.getTime());
        if (pub.isCarousel) carouselIndices.push(placed.length - 1);
        cursor = advanceToBestAllowedDow(
          new Date(candidate.getTime() + rules.minGapMs),
          rules.allowedDows,
          effective,
        );
        break;
      }

      cursor = advanceToBestAllowedDow(
        new Date(cursor.getTime() + 24 * 60 * 60 * 1000),
        rules.allowedDows,
        effective,
      );
      attempts++;
    }
  }

  return result;
}

export function getReminderDate(publicationAt: Date, hoursBefore = 1): Date {
  return new Date(publicationAt.getTime() - hoursBefore * 60 * 60 * 1000);
}

export function formatScheduleFr(date: Date): string {
  return date.toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' });
}
