import { useRouter } from 'expo-router';

import { AuthForm } from '@/components/auth/AuthForm';

export default function LoginScreen() {
  const router = useRouter();
  return (
    <AuthForm
      mode="login"
      onSuccess={() => router.replace('/(tabs)')}
      onSwitch={() => router.replace('/(auth)/register')}
    />
  );
}
