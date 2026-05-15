import { Redirect } from 'expo-router';
import { useEffect, useState } from 'react';

import { BrandedLoader } from '@/components/brand/BrandedLoader';
import { getOnboardingComplete } from '@/lib/onboarding';

export default function Index() {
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

  if (!ready) {
    return <BrandedLoader message="Ouverture de FeedAI…" subMessage="Un instant" />;
  }

  if (onboardingDone) {
    return <Redirect href="/(tabs)" />;
  }

  return <Redirect href="/(auth)/welcome" />;
}
