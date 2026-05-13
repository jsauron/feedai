import { useRouter } from 'expo-router';
import { useCallback } from 'react';
import { Alert, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { StyleCard } from '@/components/feed/StyleCard';
import { Button } from '@/components/ui/Button';
import { VISUAL_STYLES } from '@/constants/styles';
import { theme } from '@/constants/theme';
import { usePhotoStore } from '@/stores/photoStore';
import { useStyleStore } from '@/stores/styleStore';

export default function StylesScreen() {
  const router = useRouter();
  const photos = usePhotoStore((s) => s.photos);
  const selectedStyleId = useStyleStore((s) => s.selectedStyleId);
  const artisticDirection = useStyleStore((s) => s.artisticDirection);
  const setStyleId = useStyleStore((s) => s.setStyleId);
  const setArtisticDirection = useStyleStore((s) => s.setArtisticDirection);

  const onGenerate = useCallback(() => {
    if (photos.length === 0) {
      Alert.alert('Photos manquantes', 'Importe des photos avant de choisir un style.', [
        { text: 'Importer', onPress: () => router.push('/import') },
      ]);
      return;
    }
    router.push('/analyze');
  }, [photos.length, router]);

  return (
    <SafeAreaView style={styles.safe} edges={['bottom']}>
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <Text style={styles.title}>Style visuel</Text>
          <Text style={styles.sub}>Choisis un preset ou décris l’ambiance souhaitée.</Text>
        </View>

        <View style={styles.directionWrap}>
          <Text style={styles.label}>Direction artistique (optionnel)</Text>
          <TextInput
            placeholder="Ex: feed vacances Grèce, ambiance dorée et légère…"
            placeholderTextColor={theme.text.muted}
            style={styles.input}
            value={artisticDirection}
            onChangeText={setArtisticDirection}
            multiline
          />
        </View>

        <View style={styles.list}>
          {VISUAL_STYLES.map((s) => (
            <StyleCard
              key={s.id}
              style={s}
              selected={s.id === selectedStyleId}
              onPress={() => setStyleId(s.id)}
            />
          ))}
        </View>
      </ScrollView>

      <View style={styles.footer}>
        <Button
          title={`Générer mon feed (${photos.length || 0} photo${photos.length > 1 ? 's' : ''})`}
          onPress={onGenerate}
        />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: theme.bg.primary,
  },
  scroll: {
    paddingHorizontal: 24,
    paddingBottom: 16,
    gap: 10,
  },
  header: {
    paddingTop: 8,
    paddingBottom: 12,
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
  directionWrap: {
    gap: 8,
    marginBottom: 8,
  },
  label: {
    fontFamily: 'DMSans_500Medium',
    fontSize: 13,
    color: theme.text.secondary,
  },
  input: {
    minHeight: 72,
    borderWidth: 1,
    borderColor: theme.border,
    borderRadius: 12,
    padding: 14,
    fontFamily: 'DMSans_400Regular',
    fontSize: 15,
    color: theme.text.primary,
    backgroundColor: theme.bg.card,
    textAlignVertical: 'top',
  },
  list: {
    gap: 10,
  },
  footer: {
    paddingHorizontal: 24,
    paddingVertical: 16,
  },
});
