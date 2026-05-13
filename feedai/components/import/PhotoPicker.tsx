import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { MotiView } from 'moti';
import { useCallback } from 'react';
import {
  ActivityIndicator,
  Alert,
  Dimensions,
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { theme } from '@/constants/theme';
import { compressImage, makePhotoId } from '@/lib/images';
import { PHOTO_LIMIT, usePhotoStore } from '@/stores/photoStore';

const GAP = 2;
const COLS = 3;
const SIZE = (Dimensions.get('window').width - 48 - GAP * (COLS - 1)) / COLS;

export function PhotoPicker() {
  const photos = usePhotoStore((s) => s.photos);
  const isCompressing = usePhotoStore((s) => s.isCompressing);
  const addPhotos = usePhotoStore((s) => s.addPhotos);
  const removePhoto = usePhotoStore((s) => s.removePhoto);
  const setCompressing = usePhotoStore((s) => s.setCompressing);

  const pickImages = useCallback(async () => {
    const remaining = PHOTO_LIMIT - photos.length;
    if (remaining <= 0) {
      Alert.alert('Limite atteinte', `Maximum ${PHOTO_LIMIT} photos par session.`);
      return;
    }

    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      Alert.alert('Accès refusé', 'Autorise l’accès à la photothèque dans Réglages.');
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsMultipleSelection: true,
      selectionLimit: remaining,
      quality: 1,
    });

    if (result.canceled || !result.assets.length) return;

    setCompressing(true);
    try {
      const compressed = await Promise.all(
        result.assets.map(async (asset) => {
          const out = await compressImage(asset.uri);
          return {
            id: makePhotoId(),
            uri: out.uri,
            width: out.width,
            height: out.height,
          };
        }),
      );
      addPhotos(compressed);
    } catch {
      Alert.alert('Erreur', 'Impossible de compresser certaines photos.');
    } finally {
      setCompressing(false);
    }
  }, [addPhotos, photos.length, setCompressing]);

  return (
    <View style={styles.wrap}>
      <View style={styles.header}>
        <Text style={styles.count}>
          {photos.length} / {PHOTO_LIMIT} photos
        </Text>
        <Pressable onPress={() => void pickImages()} style={styles.addBtn} disabled={isCompressing}>
          <Text style={styles.addBtnText}>+ Galerie</Text>
        </Pressable>
      </View>

      {isCompressing && (
        <View style={styles.loadingRow}>
          <ActivityIndicator color={theme.accent.primary} />
          <Text style={styles.loadingText}>Compression…</Text>
        </View>
      )}

      {photos.length === 0 ? (
        <Pressable style={styles.empty} onPress={() => void pickImages()}>
          <Text style={styles.emptyTitle}>Choisir des photos</Text>
          <Text style={styles.emptyBody}>Jusqu’à {PHOTO_LIMIT} images depuis ta galerie</Text>
        </Pressable>
      ) : (
        <FlatList
          data={photos}
          keyExtractor={(item) => item.id}
          numColumns={COLS}
          columnWrapperStyle={styles.row}
          contentContainerStyle={styles.grid}
          renderItem={({ item, index }) => (
            <MotiView
              from={{ opacity: 0, scale: 0.92 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ type: 'timing', duration: 280, delay: Math.min(index * 40, 400) }}>
              <Pressable onLongPress={() => removePhoto(item.id)} style={styles.cell}>
                <Image source={{ uri: item.uri }} style={styles.thumb} contentFit="cover" />
              </Pressable>
            </MotiView>
          )}
        />
      )}

      {photos.length > 0 && (
        <Text style={styles.hint}>Appui long sur une photo pour la retirer</Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, gap: 12 },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  count: {
    fontFamily: 'DMSans_500Medium',
    color: theme.text.secondary,
    fontSize: 14,
  },
  addBtn: {
    borderWidth: 1,
    borderColor: theme.border,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 100,
  },
  addBtnText: {
    fontFamily: 'DMSans_600SemiBold',
    color: theme.accent.primary,
    fontSize: 14,
  },
  loadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  loadingText: {
    fontFamily: 'DMSans_400Regular',
    color: theme.text.secondary,
    fontSize: 14,
  },
  empty: {
    flex: 1,
    minHeight: 220,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: theme.border,
    borderStyle: 'dashed',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
    gap: 8,
    backgroundColor: theme.bg.card,
  },
  emptyTitle: {
    fontFamily: 'DMSans_600SemiBold',
    fontSize: 17,
    color: theme.text.primary,
  },
  emptyBody: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 14,
    color: theme.text.secondary,
    textAlign: 'center',
  },
  grid: { gap: GAP, paddingBottom: 8 },
  row: { gap: GAP },
  cell: {
    width: SIZE,
    height: SIZE,
    borderRadius: 4,
    overflow: 'hidden',
    backgroundColor: theme.bg.elevated,
  },
  thumb: { width: '100%', height: '100%' },
  hint: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 12,
    color: theme.text.muted,
    textAlign: 'center',
  },
});
