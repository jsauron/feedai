import { Redirect, Stack } from 'expo-router';

import { BrandedLoader } from '@/components/brand/BrandedLoader';
import { theme } from '@/constants/theme';
import { useUserStore } from '@/stores/userStore';

export default function AuthLayout() {
  const session = useUserStore((s) => s.session);
  const isLoading = useUserStore((s) => s.isLoading);

  if (isLoading) {
    return <BrandedLoader message="Chargement…" subMessage="Session sécurisée" />;
  }

  if (session) {
    return <Redirect href="/(tabs)" />;
  }

  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: theme.bg.primary } }}>
      <Stack.Screen name="welcome" />
      <Stack.Screen name="login" />
      <Stack.Screen name="register" />
    </Stack>
  );
}
