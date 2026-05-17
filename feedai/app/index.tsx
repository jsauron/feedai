import { Redirect } from 'expo-router';
import { useEffect, useState } from 'react';

import { BrandedLoader } from '@/components/brand/BrandedLoader';
import { getOnboardingComplete } from '@/lib/onboarding';
import { useUserStore } from '@/stores/userStore';

export default function Index() {
  const session = useUserStore((s) => s.session);
  const authLoading = useUserStore((s) => s.isLoading);
  const [ready, setReady] = useState(false);
  const [onboardingDone, setOnboardingDone] = useState(false);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const done = await getOnboardingComplete();
      if (!cancelled) {
        setOnboardingDone(done);
        setReady(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  if (!ready || authLoading) {
    return <BrandedLoader message="Ouverture de FeedAI…" subMessage="Un instant" />;
  }

  if (!onboardingDone) {
    return <Redirect href="/(auth)/welcome" />;
  }

  if (session) {
    return <Redirect href="/(tabs)" />;
  }

  return <Redirect href="/(auth)/login" />;
}
