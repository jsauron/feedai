import { useRouter } from 'expo-router';
import { Alert, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { PhotoPicker } from '@/components/import/PhotoPicker';
import { Button } from '@/components/ui/Button';
import { theme } from '@/constants/theme';
import { usePhotoStore } from '@/stores/photoStore';

export default function ImportScreen() {
  const router = useRouter();
  const photos = usePhotoStore((s) => s.photos);

  const onAnalyze = () => {
    if (photos.length === 0) {
      Alert.alert('Aucune photo', 'Ajoute au moins une image avant de lancer l’analyse.');
      return;
    }
    Alert.alert(
      'Pipeline IA',
      `${photos.length} photo(s) prêtes. L’appel backend /api/analyze sera branché au Sprint 2.`,
      [{ text: 'OK' }],
    );
    router.push('/styles');
  };

  return (
    <SafeAreaView style={styles.safe} edges={['bottom']}>
      <View style={styles.header}>
        <Text style={styles.title}>Importer</Text>
        <Text style={styles.sub}>Sélection multiple, compression 1200px / qualité 0.7 côté client.</Text>
      </View>
      <View style={styles.body}>
        <PhotoPicker />
      </View>
      <View style={styles.footer}>
        <Button
          title={photos.length ? `Analyser avec l’IA (${photos.length})` : 'Analyser avec l’IA'}
          onPress={onAnalyze}
          disabled={photos.length === 0}
        />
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
    paddingTop: 8,
    paddingBottom: 16,
    gap: 8,
  },
  title: {
    fontFamily: 'PlayfairDisplay_700Bold',
    fontSize: 26,
    color: theme.text.primary,
  },
  sub: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 14,
    lineHeight: 20,
    color: theme.text.secondary,
  },
  body: { flex: 1 },
  footer: {
    paddingVertical: 16,
  },
});
