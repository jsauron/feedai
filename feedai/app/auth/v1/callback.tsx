import { Redirect, useLocalSearchParams } from 'expo-router';

/**
 * Compat route for providers that return `auth/v1/callback`.
 * We normalize toward `/auth/callback` used by the app.
 */
export default function AuthV1CallbackCompat() {
  const params = useLocalSearchParams<Record<string, string>>();
  const query = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (typeof value === 'string') query.set(key, value);
  });

  const suffix = query.toString();
  return <Redirect href={(suffix ? `/auth/callback?${suffix}` : '/auth/callback') as never} />;
}
