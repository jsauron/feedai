import { Link, Stack } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';

import { theme } from '@/constants/theme';

export default function NotFoundScreen() {
  return (
    <>
      <Stack.Screen options={{ title: 'Introuvable' }} />
      <View style={styles.container}>
        <Text style={styles.title}>Cette page n’existe pas.</Text>
        <Link href="/">
          <Text style={styles.link}>Retour à l’accueil</Text>
        </Link>
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
    backgroundColor: theme.bg.primary,
  },
  title: {
    fontFamily: 'DMSans_600SemiBold',
    fontSize: 18,
    color: theme.text.primary,
  },
  link: {
    marginTop: 16,
    fontFamily: 'DMSans_500Medium',
    fontSize: 15,
    color: theme.accent.primary,
  },
});
