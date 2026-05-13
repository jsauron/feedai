import { useRouter } from 'expo-router';

import { AuthForm } from '@/components/auth/AuthForm';

export default function RegisterScreen() {
  const router = useRouter();
  return (
    <AuthForm
      mode="register"
      onSuccess={() => router.replace('/(tabs)')}
      onSwitch={() => router.replace('/(auth)/login')}
    />
  );
}
