import { Link, useRouter } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button } from '@/components/ui/Button';
import { theme } from '@/constants/theme';

export default function RegisterScreen() {
  const router = useRouter();

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.header}>
        <Text style={styles.title}>Créer un compte</Text>
        <Text style={styles.sub}>L&apos;inscription Supabase (email, Apple, Google) sera branchée ici.</Text>
      </View>
      <View style={styles.actions}>
        <Button title="Entrer dans l’app (dev)" onPress={() => router.replace('/(tabs)')} />
        <Link href="/(auth)/login" asChild>
          <Pressable>
            <Text style={styles.link}>Déjà un compte ? Connexion</Text>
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
