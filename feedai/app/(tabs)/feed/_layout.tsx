import { Stack } from 'expo-router';

import { HeaderBackButton } from '@/components/navigation/HeaderBackButton';
import { theme } from '@/constants/theme';
import { useTranslation } from '@/lib/language';

const headerOptions = {
  headerShown: true,
  headerStyle: { backgroundColor: theme.bg.primary },
  headerTintColor: theme.accent.primary,
  headerTitleStyle: { fontFamily: 'DMSans_600SemiBold', color: theme.text.primary },
  headerShadowVisible: false,
  headerBackVisible: false,
  headerLeft: () => <HeaderBackButton />,
  headerLargeTitle: false,
  contentStyle: { backgroundColor: theme.bg.primary },
} as const;

export default function FeedStackLayout() {
  const { t } = useTranslation();

  return (
    <Stack screenOptions={headerOptions}>
      <Stack.Screen name="[id]" options={{ title: t('home_stepFeed') }} />
      <Stack.Screen name="add-photos" options={{ title: t('feed_addPhotos') }} />
      <Stack.Screen name="export" options={{ title: t('feed_export') }} />
      <Stack.Screen name="publish" options={{ title: t('feed_publishPlan') }} />
    </Stack>
  );
}
