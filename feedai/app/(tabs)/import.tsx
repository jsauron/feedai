import { useRouter } from 'expo-router';
import { Alert, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { PhotoPicker } from '@/components/import/PhotoPicker';
import { SCREEN_TOP_GAP } from '@/hooks/useScreenTopPadding';
import { Button } from '@/components/ui/Button';
import { theme } from '@/constants/theme';
import { usePhotoStore } from '@/stores/photoStore';

export default function ImportScreen() {
  const router = useRouter();
  const photos = usePhotoStore((s) => s.photos);
  const isCompressing = usePhotoStore((s) => s.isCompressing);
  const clearPhotos = usePhotoStore((s) => s.clearPhotos);

  const onContinue = () => {
    if (photos.length === 0) {
      Alert.alert('Aucune photo', 'Ajoute au moins une image avant de continuer.');
      return;
    }
    router.push('/(tabs)/styles');
  };

  const onClearGrid = () => {
    if (photos.length === 0 || isCompressing) return;
    Alert.alert(
      'Vider la grille ?',
      'Les photos seront retirées de la sélection FeedAI (elles restent dans ta galerie).',
      [
        { text: 'Annuler', style: 'cancel' },
        {
          text: 'Vider',
          style: 'destructive',
          onPress: () => clearPhotos(),
        },
      ],
    );
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <View style={styles.header}>
        <Text style={styles.title}>Importer</Text>
        <Text style={styles.sub}>
          Choisis tes photos depuis la galerie. FeedAI les prépare localement avant l’analyse.
        </Text>
      </View>
      <View style={styles.body}>
        <PhotoPicker />
      </View>
      <View style={styles.footer}>
        <Button
          title="Vider la grille"
          variant="ghost"
          onPress={onClearGrid}
          disabled={photos.length === 0 || isCompressing}
        />
        <Button
          title={photos.length ? `Choisir un style (${photos.length})` : 'Choisir un style'}
          onPress={onContinue}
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
    paddingTop: SCREEN_TOP_GAP,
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
    gap: 10,
  },
});
