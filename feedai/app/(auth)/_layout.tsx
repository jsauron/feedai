import { Redirect, Stack } from 'expo-router';

import { BrandedLoader } from '@/components/brand/BrandedLoader';
import { theme } from '@/constants/theme';
import { useTranslation } from '@/lib/language';
import { useUserStore } from '@/stores/userStore';

export default function AuthLayout() {
  const { t } = useTranslation();
  const session = useUserStore((s) => s.session);
  const isLoading = useUserStore((s) => s.isLoading);

  if (isLoading) {
    return <BrandedLoader message={t('common_loading')} subMessage={t('auth_securePreparing')} />;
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
