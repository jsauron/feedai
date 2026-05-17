import { useLocalSearchParams, useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { ActivityIndicator, Alert, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { FeedAddPhotoPicker } from '@/components/import/FeedAddPhotoPicker';
import { Button } from '@/components/ui/Button';
import { theme } from '@/constants/theme';
import { useFeedAddStore } from '@/stores/feedAddStore';
import { useFeedStore } from '@/stores/feedStore';
import { PHOTO_LIMIT, type ImportedPhoto } from '@/stores/photoStore';

export default function FeedAddPhotosScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const feed = useFeedStore((s) => s.getFeed(id ?? ''));
  const setAddSession = useFeedAddStore((s) => s.setSession);

  const [picked, setPicked] = useState<ImportedPhoto[]>([]);
  const [launchingAnalyze, setLaunchingAnalyze] = useState(false);

  const { maxAdd, importIndexBase } = useMemo(() => {
    if (!feed) return { maxAdd: 0, importIndexBase: 0 };
    const maxAdd = Math.max(0, PHOTO_LIMIT - feed.photos.length);
    const indices = feed.photos.map((p) => p.importIndex ?? -1);
    const base = indices.length ? Math.max(...indices) + 1 : feed.photos.length;
    return { maxAdd, importIndexBase: base };
  }, [feed]);

  if (!feed) {
    return (
      <SafeAreaView style={styles.safe}>
        <Text style={styles.title}>Feed introuvable</Text>
        <Button title="Retour" onPress={() => router.back()} />
      </SafeAreaView>
    );
  }

  if (maxAdd <= 0) {
    return (
      <SafeAreaView style={styles.safe}>
        <Text style={styles.title}>Limite atteinte</Text>
        <Text style={styles.sub}>
          Ce feed contient déjà {feed.photos.length} photos (maximum {PHOTO_LIMIT}). Supprime une
          photo ou crée un nouveau feed.
        </Text>
        <Button title="Retour au feed" onPress={() => router.replace(`/(tabs)/feed/${feed.id}`)} />
      </SafeAreaView>
    );
  }

  const onAnalyze = () => {
    if (picked.length === 0) {
      Alert.alert('Aucune photo', 'Ajoute au moins une image depuis la galerie.');
      return;
    }
    setLaunchingAnalyze(true);
    setAddSession(feed.id, picked);
    router.push(`/(tabs)/analyze?feedId=${feed.id}&mode=add&run=${Date.now()}`);
  };

  return (
    <SafeAreaView style={styles.safe} edges={['bottom']}>
      <View style={styles.header}>
        <Text style={styles.title}>Ajouter au feed</Text>
        <Text style={styles.sub}>
          {feed.photos.length} photo{feed.photos.length > 1 ? 's' : ''} déjà dans le feed · jusqu’à{' '}
          {maxAdd} de plus. Seules les nouvelles images seront analysées et retouchées.
        </Text>
      </View>
      <View style={styles.body}>
        <FeedAddPhotoPicker
          maxPhotos={maxAdd}
          importIndexBase={importIndexBase}
          photos={picked}
          onChange={setPicked}
        />
      </View>
      <View style={styles.footer}>
        {launchingAnalyze ? (
          <View style={styles.analyzePending}>
            <ActivityIndicator color={theme.accent.primary} />
            <Text style={styles.analyzePendingText}>Lancement de l’analyse…</Text>
          </View>
        ) : (
          <Button
            title={
              picked.length
                ? `Analyser ${picked.length} photo${picked.length > 1 ? 's' : ''}`
                : 'Choisir des photos'
            }
            onPress={onAnalyze}
            disabled={picked.length === 0}
          />
        )}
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
    paddingVertical: 12,
    gap: 8,
  },
  title: {
    fontFamily: 'PlayfairDisplay_700Bold',
    fontSize: 24,
    color: theme.text.primary,
  },
  sub: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 14,
    lineHeight: 21,
    color: theme.text.secondary,
  },
  body: { flex: 1 },
  footer: { paddingVertical: 16, minHeight: 56 },
  analyzePending: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    paddingVertical: 14,
  },
  analyzePendingText: {
    fontFamily: 'DMSans_500Medium',
    fontSize: 14,
    color: theme.text.secondary,
  },
});
