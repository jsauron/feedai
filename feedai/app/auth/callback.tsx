import { Redirect } from 'expo-router';

/** Deep link OAuth Supabase → renvoie vers l’app principale. */
export default function AuthCallbackScreen() {
  return <Redirect href="/(tabs)/profile" />;
}
