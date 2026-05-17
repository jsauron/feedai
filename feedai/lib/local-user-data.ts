import { useFeedAddStore } from '@/stores/feedAddStore';
import { useFeedStore } from '@/stores/feedStore';
import { usePhotoStore } from '@/stores/photoStore';
import { usePublishStore } from '@/stores/publishStore';
import { useStyleStore } from '@/stores/styleStore';
import { EMPTY_INSIGHTS_HOURS } from '@/constants/insights-hours';
import { DEFAULT_INSIGHTS_AUDIENCE } from '@/constants/insights-audience';

/**
 * Purge locale stricte à la déconnexion/changement de compte
 * pour éviter toute fuite de données entre utilisateurs.
 */
export function clearLocalUserData(): void {
  useFeedStore.setState({ feeds: [], currentFeedId: null });
  usePublishStore.setState({
    plans: {},
    insightsHours: { ...EMPTY_INSIGHTS_HOURS },
    insightsAudienceCountry: DEFAULT_INSIGHTS_AUDIENCE,
  });
  usePhotoStore.setState({
    photos: [],
    isCompressing: false,
    compressCurrent: 0,
    compressTotal: 0,
  });
  useStyleStore.setState({
    selectedStyleId: 'natural_editorial',
    gradeIntensity: 0.85,
  });
  useFeedAddStore.setState({ feedId: null, photos: [] });
}
