import { Stack } from 'expo-router';

import { HeaderBackButton } from '@/components/navigation/HeaderBackButton';
import { theme } from '@/constants/theme';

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
  return (
    <Stack screenOptions={headerOptions}>
      <Stack.Screen name="[id]" options={{ title: 'Ton feed' }} />
      <Stack.Screen name="add-photos" options={{ title: 'Ajouter des photos' }} />
      <Stack.Screen name="export" options={{ title: 'Exporter' }} />
      <Stack.Screen name="publish" options={{ title: 'Publication Instagram' }} />
    </Stack>
  );
}
