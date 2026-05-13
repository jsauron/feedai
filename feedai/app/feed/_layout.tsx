import { Stack } from 'expo-router';

import { theme } from '@/constants/theme';

export default function FeedStackLayout() {
  return (
    <Stack
      screenOptions={{
        headerShown: true,
        headerStyle: { backgroundColor: theme.bg.primary },
        headerTintColor: theme.accent.primary,
        headerTitleStyle: { fontFamily: 'DMSans_600SemiBold', color: theme.text.primary },
        contentStyle: { backgroundColor: theme.bg.primary },
      }}>
      <Stack.Screen name="[id]" options={{ title: 'Feed' }} />
      <Stack.Screen name="export" options={{ title: 'Exporter' }} />
      <Stack.Screen name="publish" options={{ title: 'Publier' }} />
    </Stack>
  );
}
