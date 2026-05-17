import type { InsightsAudienceCountryCode } from '@/constants/insights-audience';
import { getEffectiveInsightsHours } from '@/constants/insights-defaults';
import type { InsightsHours } from '@/constants/insights-hours';
import type { CadencePlanId } from '@/constants/publish-plans';
import {
  buildCadenceSchedule,
  type SchedulePublicationInput,
} from '@/lib/publish-schedule';
import {
  cancelPublicationReminders,
  schedulePublicationReminders,
} from '@/lib/notifications';
import type { FeedPublishPlan, PhotoSchedule } from '@/stores/publishStore';
import { emptyPhotoSchedule } from '@/stores/publishStore';

export type AutopilotFingerprint = {
  cadencePlanId: CadencePlanId;
  insightsHours: InsightsHours;
  insightsAudienceCountry: InsightsAudienceCountryCode;
  heroIds: string[];
  postedIds: string[];
};

export function buildAutopilotFingerprint(input: AutopilotFingerprint): string {
  return JSON.stringify(input);
}

export function collectLockedSlots(
  plan: FeedPublishPlan,
  heroIds: string[],
): Map<string, Date> {
  const locked = new Map<string, Date>();
  for (const heroId of heroIds) {
    const slot = plan.schedules[heroId];
    if (slot?.manualOverride && slot.scheduledAt) {
      locked.set(heroId, new Date(slot.scheduledAt));
    }
  }
  return locked;
}

export type ApplyAutopilotParams = {
  feedId: string;
  publications: SchedulePublicationInput[];
  plan: FeedPublishPlan;
  cadencePlanId: CadencePlanId;
  insightsHours: InsightsHours;
  insightsAudienceCountry: InsightsAudienceCountryCode;
  scheduleReminders?: boolean;
  /** Ignore les créneaux modifiés à la main. */
  force?: boolean;
};

export type ApplyAutopilotResult = {
  scheduledCount: number;
  skippedManual: number;
  fingerprint: string;
};

export async function applyAutopilotSchedule(
  params: ApplyAutopilotParams,
  deps: {
    setSchedule: (feedId: string, heroId: string, schedule: PhotoSchedule) => void;
    setFeedCadenceMeta: (
      feedId: string,
      meta: {
        cadencePlanId?: CadencePlanId | null;
        scheduleStartIso?: string | null;
        autoScheduleFingerprint?: string | null;
        autoScheduledAt?: string | null;
      },
    ) => void;
  },
): Promise<ApplyAutopilotResult> {
  const {
    feedId,
    publications,
    plan,
    cadencePlanId,
    insightsHours,
    insightsAudienceCountry,
    scheduleReminders = true,
    force = false,
  } = params;

  const heroIds = publications.map((p) => p.heroId);
  const fingerprint = buildAutopilotFingerprint({
    cadencePlanId,
    insightsHours,
    insightsAudienceCountry,
    heroIds,
    postedIds: plan.postedPhotoIds,
  });

  const effectiveHours = getEffectiveInsightsHours(insightsHours, insightsAudienceCountry);
  const lockedByHeroId = force ? new Map<string, Date>() : collectLockedSlots(plan, heroIds);

  const inputs = publications.map((p) => ({
    ...p,
    posted: plan.postedPhotoIds.includes(p.heroId),
  }));

  const startFrom = plan.scheduleStartIso ? new Date(plan.scheduleStartIso) : new Date();
  const scheduleMap = buildCadenceSchedule(inputs, cadencePlanId, startFrom, effectiveHours, {
    lockedByHeroId,
  });

  if (scheduleMap.size === 0 && lockedByHeroId.size === 0) {
    return { scheduledCount: 0, skippedManual: 0, fingerprint };
  }

  let scheduledCount = 0;
  let skippedManual = 0;

  for (const pub of publications) {
    if (plan.postedPhotoIds.includes(pub.heroId)) continue;

    if (!force && lockedByHeroId.has(pub.heroId)) {
      skippedManual++;
      continue;
    }

    const prev = plan.schedules[pub.heroId];
    await cancelPublicationReminders(prev);

    const pubAt = scheduleMap.get(pub.heroId);
    if (!pubAt) {
      deps.setSchedule(feedId, pub.heroId, emptyPhotoSchedule());
      continue;
    }

    let ids = {
      reminderNotificationId: null as string | null,
      publicationNotificationId: null as string | null,
    };
    if (scheduleReminders) {
      try {
        ids = await schedulePublicationReminders(pub.slotIndex, pubAt, pub.isCarousel);
      } catch {
        /* horaire enregistré même si les push ne sont pas autorisés */
      }
    }
    deps.setSchedule(feedId, pub.heroId, {
      scheduledAt: pubAt.toISOString(),
      manualOverride: false,
      ...ids,
    });
    scheduledCount++;
  }

  deps.setFeedCadenceMeta(feedId, {
    cadencePlanId,
    scheduleStartIso: startFrom.toISOString(),
    autoScheduleFingerprint: fingerprint,
    autoScheduledAt: new Date().toISOString(),
  });

  return { scheduledCount, skippedManual, fingerprint };
}

export function needsAutopilotRefresh(
  plan: FeedPublishPlan,
  fingerprint: string,
  pendingCount: number,
  heroIds: string[],
): boolean {
  if (pendingCount === 0) return false;
  if (plan.autoScheduleFingerprint !== fingerprint) return true;

  return heroIds.some(
    (heroId) =>
      !plan.postedPhotoIds.includes(heroId) &&
      !plan.schedules[heroId]?.scheduledAt &&
      !plan.schedules[heroId]?.manualOverride,
  );
}
