import { useLocalSearchParams, useRouter } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { theme } from '@/constants/theme';

export default function FeedDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Feed {id}</Text>
      <Text style={styles.body}>La grille générée et les variantes seront affichées ici.</Text>
      <Pressable onPress={() => router.push('/feed/export')} style={styles.link}>
        <Text style={styles.linkText}>Exporter</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: theme.bg.primary,
    padding: 24,
    gap: 12,
  },
  title: {
    fontFamily: 'PlayfairDisplay_700Bold',
    fontSize: 26,
    color: theme.text.primary,
  },
  body: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 16,
    color: theme.text.secondary,
    lineHeight: 24,
  },
  link: {
    marginTop: 16,
    alignSelf: 'flex-start',
  },
  linkText: {
    fontFamily: 'DMSans_600SemiBold',
    color: theme.accent.primary,
    fontSize: 16,
  },
});
