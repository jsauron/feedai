import { Link, useRouter } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button } from '@/components/ui/Button';
import { theme } from '@/constants/theme';

export default function LoginScreen() {
  const router = useRouter();

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.header}>
        <Text style={styles.title}>Connexion</Text>
        <Text style={styles.sub}>Email, Apple et Google arrivent avec Supabase Auth (Sprint 1).</Text>
      </View>
      <View style={styles.actions}>
        <Button title="Continuer (placeholder)" onPress={() => router.replace('/(tabs)')} />
        <Link href="/(auth)/register" asChild>
          <Pressable>
            <Text style={styles.link}>Pas encore de compte ? S’inscrire</Text>
          </Pressable>
        </Link>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: theme.bg.primary,
    paddingHorizontal: 24,
  },
  header: {
    marginTop: 24,
    gap: 12,
  },
  title: {
    fontFamily: 'PlayfairDisplay_700Bold',
    fontSize: 28,
    color: theme.text.primary,
  },
  sub: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 16,
    lineHeight: 24,
    color: theme.text.secondary,
  },
  actions: {
    marginTop: 'auto',
    marginBottom: 24,
    gap: 20,
  },
  link: {
    textAlign: 'center',
    fontFamily: 'DMSans_500Medium',
    color: theme.accent.primary,
    fontSize: 15,
  },
});
