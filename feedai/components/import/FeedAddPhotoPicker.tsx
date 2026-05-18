import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { useCallback, useState } from 'react';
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
import { useTranslation } from '@/lib/language';
import { extractPhotoMetadata } from '@/lib/photo-metadata';
import { persistPhotoUri } from '@/lib/photo-storage';
import { flushUiFrame } from '@/lib/ui-flush';
import type { ImportedPhoto } from '@/stores/photoStore';

const GAP = 2;
const COLS = 3;
const SIZE = (Dimensions.get('window').width - 48 - GAP * (COLS - 1)) / COLS;

type Props = {
  maxPhotos: number;
  importIndexBase: number;
  photos: ImportedPhoto[];
  onChange: (photos: ImportedPhoto[]) => void;
};

export function FeedAddPhotoPicker({ maxPhotos, importIndexBase, photos, onChange }: Props) {
  const { t } = useTranslation();
  const [isCompressing, setIsCompressing] = useState(false);
  const [compressCurrent, setCompressCurrent] = useState(0);
  const [compressTotal, setCompressTotal] = useState(0);

  const progressLabel =
    compressTotal > 0
      ? t('import_pickerProgress', { current: compressCurrent, total: compressTotal })
      : t('add_pickerImporting');

  const pickImages = useCallback(async () => {
    const remaining = maxPhotos - photos.length;
    if (remaining <= 0) {
      Alert.alert(t('add_limitTitle'), t('add_pickerLimitMessage', { count: maxPhotos }));
      return;
    }

    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      Alert.alert(t('import_pickerDeniedTitle'), t('import_pickerDeniedMessage'));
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

    setIsCompressing(true);
    setCompressCurrent(0);
    setCompressTotal(assets.length);
    await flushUiFrame();

    try {
      let next = [...photos];
      for (let i = 0; i < assets.length; i++) {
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
        next = [
          ...next,
          {
            id,
            uri,
            width: out.width,
            height: out.height,
            takenAt,
            latitude,
            longitude,
            importIndex: importIndexBase + next.length,
          },
        ];
        setCompressCurrent(i + 1);
        onChange(next);
      }
    } catch {
      Alert.alert(t('common_error'), t('import_pickerError'));
    } finally {
      setIsCompressing(false);
      setCompressCurrent(0);
      setCompressTotal(0);
    }
  }, [importIndexBase, maxPhotos, onChange, photos, t]);

  const removePhoto = (id: string) => {
    onChange(photos.filter((p) => p.id !== id));
  };

  const canAddMore = photos.length < maxPhotos;

  return (
    <View style={styles.wrap}>
      <Modal visible={isCompressing} transparent animationType="fade">
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <ActivityIndicator color={theme.accent.primary} size="large" />
            <Text style={styles.modalTitle}>{t('import_pickerPreparing')}</Text>
            <Text style={styles.modalText}>{progressLabel}</Text>
          </View>
        </View>
      </Modal>

      <Text style={styles.count}>
        {t('add_pickerCount', {
          current: photos.length,
          max: maxPhotos,
          plural: photos.length > 1 ? 's' : '',
          maxPlural: maxPhotos > 1 ? 's' : '',
        })}
      </Text>

      {photos.length === 0 ? (
        <Pressable
          style={[styles.dropZone, isCompressing && styles.dropZoneBusy]}
          onPress={() => void pickImages()}
          disabled={isCompressing}>
          {isCompressing ? (
            <>
              <ActivityIndicator size="large" color={theme.accent.primary} />
              <Text style={styles.dropZoneTitle}>{t('import_pickerPreparing')}</Text>
              <Text style={styles.dropZoneBody}>{progressLabel}</Text>
            </>
          ) : (
            <>
              <Text style={styles.dropZoneEmoji}>＋</Text>
              <Text style={styles.dropZoneTitle}>{t('import_pickerChoose')}</Text>
              <Text style={styles.dropZoneBody}>
                {t('import_pickerLimitHint', { count: maxPhotos })}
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
            renderItem={({ item }) => (
              <Pressable onLongPress={() => removePhoto(item.id)} style={styles.cell}>
                <Image source={{ uri: item.uri }} style={styles.thumb} contentFit="cover" />
              </Pressable>
            )}
          />

          {canAddMore ? (
            <Pressable
              style={[styles.addMoreRow, isCompressing && styles.addMoreRowDisabled]}
              onPress={() => void pickImages()}
              disabled={isCompressing}>
              {isCompressing ? (
                <>
                  <ActivityIndicator color={theme.accent.primary} size="small" />
                  <Text style={styles.addMoreBusyText}>{progressLabel}</Text>
                </>
              ) : (
                <Text style={styles.addMoreText}>{t('import_pickerAddMore')}</Text>
              )}
            </Pressable>
          ) : null}

          <Text style={styles.hint}>{t('import_pickerRemoveHint')}</Text>
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, gap: 12 },
  grid: { gap: GAP, paddingBottom: 8 },
  row: { gap: GAP },
  count: {
    fontFamily: 'DMSans_500Medium',
    fontSize: 13,
    color: theme.text.secondary,
  },
  dropZone: {
    flex: 1,
    minHeight: 220,
    borderRadius: 16,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: theme.border,
    backgroundColor: theme.bg.card,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
    gap: 10,
  },
  dropZoneBusy: {
    borderColor: theme.accent.primary,
    backgroundColor: theme.bg.elevated,
  },
  dropZoneEmoji: {
    fontSize: 36,
    color: theme.accent.primary,
  },
  dropZoneTitle: {
    fontFamily: 'DMSans_600SemiBold',
    fontSize: 16,
    color: theme.text.primary,
    textAlign: 'center',
  },
  dropZoneBody: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 13,
    lineHeight: 19,
    color: theme.text.secondary,
    textAlign: 'center',
  },
  cell: {
    width: SIZE,
    height: SIZE,
    marginBottom: GAP,
    backgroundColor: theme.bg.elevated,
  },
  thumb: { width: '100%', height: '100%' },
  addMoreRow: {
    marginTop: 8,
    paddingVertical: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: theme.border,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: theme.bg.card,
    flexDirection: 'row',
    gap: 10,
  },
  addMoreRowDisabled: {
    borderColor: theme.accent.primary,
    opacity: 0.9,
  },
  addMoreText: {
    fontFamily: 'DMSans_600SemiBold',
    fontSize: 14,
    color: theme.accent.primary,
  },
  addMoreBusyText: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 13,
    color: theme.text.secondary,
  },
  hint: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 12,
    color: theme.text.muted,
    textAlign: 'center',
    marginTop: 4,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.65)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalCard: {
    padding: 24,
    borderRadius: 16,
    backgroundColor: theme.bg.card,
    alignItems: 'center',
    gap: 12,
    minWidth: 240,
    marginHorizontal: 32,
  },
  modalTitle: {
    fontFamily: 'DMSans_600SemiBold',
    fontSize: 16,
    color: theme.text.primary,
  },
  modalText: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 14,
    color: theme.text.secondary,
    textAlign: 'center',
  },
});
