import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { MotiView } from 'moti';
import { useCallback } from 'react';
import {
  ActivityIndicator,
  Alert,
  Dimensions,
  FlatList,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { theme } from '@/constants/theme';
import { compressImage, makePhotoId } from '@/lib/images';
import { extractPhotoMetadata } from '@/lib/photo-metadata';
import { persistPhotoUri } from '@/lib/photo-storage';
import { flushUiFrame } from '@/lib/ui-flush';
import { PHOTO_LIMIT, usePhotoStore } from '@/stores/photoStore';

const GAP = 2;
const COLS = 3;
const SIZE = (Dimensions.get('window').width - 48 - GAP * (COLS - 1)) / COLS;

export function PhotoPicker() {
  const photos = usePhotoStore((s) => s.photos);
  const isCompressing = usePhotoStore((s) => s.isCompressing);
  const compressCurrent = usePhotoStore((s) => s.compressCurrent);
  const compressTotal = usePhotoStore((s) => s.compressTotal);
  const addPhoto = usePhotoStore((s) => s.addPhoto);
  const removePhoto = usePhotoStore((s) => s.removePhoto);
  const setCompressing = usePhotoStore((s) => s.setCompressing);
  const setCompressProgress = usePhotoStore((s) => s.setCompressProgress);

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
      exif: true,
    });

    if (result.canceled || !result.assets.length) return;

    const assets = result.assets.slice(0, remaining);
    setCompressing(true);
    setCompressProgress(0, assets.length);
    await flushUiFrame();

    try {
      const importBaseIndex = photos.length;
      for (let i = 0; i < assets.length; i++) {
        setCompressProgress(i + 1, assets.length);
        const asset = assets[i];
        const out = await compressImage(asset.uri);
        const id = makePhotoId();
        const uri = await persistPhotoUri(out.uri, id);
        const { takenAt, latitude, longitude } = extractPhotoMetadata(
          asset as {
            creationTime?: number;
            exif?: Record<string, unknown>;
            location?: { latitude?: number; longitude?: number };
          },
        );
        addPhoto({
          id,
          uri,
          width: out.width,
          height: out.height,
          takenAt,
          latitude,
          longitude,
          importIndex: importBaseIndex + i,
        });
      }
    } catch {
      Alert.alert('Erreur', 'Impossible de traiter certaines photos.');
    } finally {
      setCompressing(false);
      setCompressProgress(0, 0);
    }
  }, [addPhoto, photos.length, setCompressing, setCompressProgress]);

  const canAddMore = photos.length < PHOTO_LIMIT;

  return (
    <View style={styles.wrap}>
      <Modal visible={isCompressing} transparent animationType="fade">
        <View style={styles.overlay}>
          <View style={styles.overlayCard}>
            <ActivityIndicator size="large" color={theme.accent.primary} />
            <Text style={styles.overlayTitle}>Préparation des photos</Text>
            <Text style={styles.overlaySub}>
              {compressTotal > 0
                ? `Photo ${compressCurrent} / ${compressTotal}`
                : 'Compression et enregistrement…'}
            </Text>
          </View>
        </View>
      </Modal>

      <Text style={styles.count}>
        {photos.length} / {PHOTO_LIMIT} photos
      </Text>

      {photos.length === 0 ? (
        <Pressable
          style={[styles.dropZone, isCompressing && styles.dropZoneBusy]}
          onPress={() => void pickImages()}
          disabled={isCompressing}>
          {isCompressing ? (
            <>
              <ActivityIndicator size="large" color={theme.accent.primary} />
              <Text style={styles.dropZoneTitle}>Préparation des photos</Text>
              <Text style={styles.dropZoneBody}>
                {compressTotal > 0
                  ? `Photo ${compressCurrent} / ${compressTotal}`
                  : 'Compression et enregistrement…'}
              </Text>
            </>
          ) : (
            <>
              <Text style={styles.dropZoneEmoji}>＋</Text>
              <Text style={styles.dropZoneTitle}>Choisir depuis la galerie</Text>
              <Text style={styles.dropZoneBody}>
                Jusqu’à {PHOTO_LIMIT} images · sélection multiple
              </Text>
            </>
          )}
        </Pressable>
      ) : (
        <>
          <FlatList
            data={photos}
            extraData={`${photos.length}-${photos[photos.length - 1]?.id ?? ''}`}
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

          {canAddMore ? (
            <Pressable
              style={[styles.addMoreRow, isCompressing && styles.addMoreRowDisabled]}
              onPress={() => void pickImages()}
              disabled={isCompressing}>
              {isCompressing ? (
                <ActivityIndicator color={theme.accent.primary} />
              ) : (
                <Text style={styles.addMoreText}>+ Ajouter depuis la galerie</Text>
              )}
            </Pressable>
          ) : null}

          <Text style={styles.hint}>Appui long sur une photo pour la retirer</Text>
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, gap: 12 },
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(10,10,10,0.85)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  overlayCard: {
    backgroundColor: theme.bg.card,
    borderRadius: 16,
    padding: 28,
    alignItems: 'center',
    gap: 12,
    borderWidth: 1,
    borderColor: theme.border,
    minWidth: 260,
  },
  overlayTitle: {
    fontFamily: 'DMSans_600SemiBold',
    fontSize: 17,
    color: theme.text.primary,
  },
  overlaySub: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 14,
    color: theme.text.secondary,
  },
  count: {
    fontFamily: 'DMSans_500Medium',
    color: theme.text.secondary,
    fontSize: 14,
  },
  dropZone: {
    flex: 1,
    minHeight: 240,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: theme.border,
    borderStyle: 'dashed',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 28,
    gap: 10,
    backgroundColor: theme.bg.card,
  },
  dropZoneBusy: {
    borderStyle: 'solid',
    opacity: 0.95,
  },
  dropZoneEmoji: {
    fontSize: 32,
    color: theme.accent.primary,
    lineHeight: 36,
  },
  dropZoneTitle: {
    fontFamily: 'DMSans_600SemiBold',
    fontSize: 17,
    color: theme.text.primary,
    textAlign: 'center',
  },
  dropZoneBody: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 14,
    lineHeight: 20,
    color: theme.text.secondary,
    textAlign: 'center',
  },
  grid: { gap: GAP, paddingBottom: 4 },
  row: { gap: GAP },
  cell: {
    width: SIZE,
    height: SIZE,
    borderRadius: 4,
    overflow: 'hidden',
    backgroundColor: theme.bg.elevated,
  },
  thumb: { width: '100%', height: '100%' },
  addMoreRow: {
    borderRadius: 12,
    borderWidth: 1,
    borderColor: theme.border,
    borderStyle: 'dashed',
    paddingVertical: 14,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: theme.bg.card,
    minHeight: 48,
  },
  addMoreRowDisabled: {
    opacity: 0.7,
  },
  addMoreText: {
    fontFamily: 'DMSans_600SemiBold',
    fontSize: 14,
    color: theme.accent.primary,
  },
  hint: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 12,
    color: theme.text.muted,
    textAlign: 'center',
  },
});
