import { cancelPublicationReminders } from '@/lib/notifications';
import type { FeedPublishPlan } from '@/stores/publishStore';

/** Retire un héros du plan publication (fusion carrousel, suppression slot). */
export async function cleanupPublishPlanHero(
  feedId: string,
  heroId: string,
  getPlan: (feedId: string) => FeedPublishPlan,
  removePhotoFromPlan: (feedId: string, photoId: string) => void,
): Promise<void> {
  const plan = getPlan(feedId);
  await cancelPublicationReminders(plan.schedules[heroId]);
  removePhotoFromPlan(feedId, heroId);
}

/** Aligne le plan aux héros actuels et annule les notifs des héros retirés. */
export async function syncPublishPlanHeroes(
  feedId: string,
  heroPhotoIds: string[],
  getPlan: (feedId: string) => FeedPublishPlan,
  initPlan: (feedId: string, heroPhotoIds: string[]) => void,
): Promise<void> {
  const existing = getPlan(feedId);
  const nextSet = new Set(heroPhotoIds);
  for (const heroId of Object.keys(existing.schedules)) {
    if (!nextSet.has(heroId)) {
      await cancelPublicationReminders(existing.schedules[heroId]);
    }
  }
  initPlan(feedId, heroPhotoIds);
}

/** Supprime le plan d’un feed et annule toutes les notifications planifiées. */
export async function clearPublishPlanForFeed(
  feedId: string,
  getPlan: (feedId: string) => FeedPublishPlan,
  clearPlanForFeed: (feedId: string) => void,
): Promise<void> {
  const plan = getPlan(feedId);
  await Promise.all(
    Object.values(plan.schedules).map((schedule) => cancelPublicationReminders(schedule)),
  );
  clearPlanForFeed(feedId);
}
