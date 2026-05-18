import { Image } from 'expo-image';
import * as ImageManipulator from 'expo-image-manipulator';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import Slider from '@react-native-community/slider';

import { theme } from '@/constants/theme';
import { previewGrade } from '@/lib/api';
import { saveGradedImageBase64 } from '@/lib/graded-storage';

type Props = {
  styleId: string;
  /** URI locale (galerie ou feed) pour l’aperçu */
  previewSourceUri: string | null;
  intensity: number;
  onIntensityChange: (value: number) => void;
  compact?: boolean;
};

function previewCacheId(styleId: string, intensity: number): string {
  return `preview-${styleId}-${Math.round(intensity * 100)}`;
}

export function GradeIntensityPanel({
  styleId,
  previewSourceUri,
  intensity,
  onIntensityChange,
  compact = false,
}: Props) {
  const [showOriginal, setShowOriginal] = useState(false);
  const [previewUri, setPreviewUri] = useState<string | null>(null);
  const [previewError, setPreviewError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const requestId = useRef(0);

  const fetchPreview = useCallback(
    async (sourceUri: string, style: string, value: number) => {
      const id = ++requestId.current;
      setLoading(true);
      setPreviewError(null);
      try {
        const thumb = await ImageManipulator.manipulateAsync(
          sourceUri,
          [{ resize: { width: 720 } }],
          { compress: 0.82, format: ImageManipulator.SaveFormat.JPEG },
        );
        const b64 = await previewGrade({
          uri: thumb.uri,
          styleId: style,
          gradeIntensity: value,
        });
        if (id !== requestId.current) return;
        const cacheId = previewCacheId(style, value);
        const uri = await saveGradedImageBase64(b64, cacheId);
        setPreviewUri(uri);
      } catch (e) {
        if (id !== requestId.current) return;
        setPreviewUri(null);
        setPreviewError(
          e instanceof Error ? e.message : 'Aperçu indisponible. Vérifie que le backend tourne.',
        );
      } finally {
        if (id === requestId.current) setLoading(false);
      }
    },
    [],
  );

  useEffect(() => {
    if (!previewSourceUri) {
      setPreviewUri(null);
      setPreviewError(null);
      return;
    }
    setPreviewUri(null);
    setShowOriginal(false);
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      void fetchPreview(previewSourceUri, styleId, intensity);
    }, 400);
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, [previewSourceUri, styleId, intensity, fetchPreview]);

  const canCompare = Boolean(previewUri && previewSourceUri);
  const displayUri =
    showOriginal && previewSourceUri
      ? previewSourceUri
      : (previewUri ?? previewSourceUri ?? undefined);
  const imageKey = showOriginal
    ? `before-${previewSourceUri ?? 'none'}`
    : `${styleId}-${Math.round(intensity * 100)}-${previewUri ?? 'pending'}`;
  const percent = Math.round(intensity * 100);

  return (
    <View style={[styles.wrap, compact && styles.wrapCompact]}>
      <View style={styles.labelRow}>
        <Text style={styles.label}>Intensité de la retouche</Text>
        <Text style={styles.value}>{percent}%</Text>
      </View>
      <Slider
        style={styles.slider}
        minimumValue={0.35}
        maximumValue={1}
        step={0.05}
        value={intensity}
        onValueChange={onIntensityChange}
        minimumTrackTintColor={theme.accent.primary}
        maximumTrackTintColor={theme.border}
        thumbTintColor={theme.accent.secondary}
      />
      {!compact ? (
        <View style={styles.hintRow}>
          <Text style={styles.hint}>Léger</Text>
          <Text style={styles.hint}>Fort</Text>
        </View>
      ) : null}

      {previewSourceUri ? (
        <View style={[styles.previewBlock, compact && styles.previewBlockCompact]}>
          <Pressable
            style={[styles.previewFrame, compact && styles.previewFrameCompact]}
            onPressIn={() => {
              if (canCompare) setShowOriginal(true);
            }}
            onPressOut={() => setShowOriginal(false)}>
            {displayUri ? (
              <Image
                key={imageKey}
                source={{ uri: displayUri }}
                style={styles.previewImage}
                contentFit="cover"
                cachePolicy="none"
                transition={120}
              />
            ) : null}
            {canCompare ? (
              <View style={styles.holdHint}>
                <Text style={styles.holdHintText}>
                  {showOriginal
                    ? 'Original galerie'
                    : compact
                      ? 'Maintenir pour original'
                      : 'Retouche FeedAI Studio · maintenir = aperçu rapide'}
                </Text>
              </View>
            ) : null}
            {loading ? (
              <View style={styles.previewLoader}>
                <ActivityIndicator color={theme.accent.primary} />
                <Text style={styles.loaderText}>Calcul de l’aperçu…</Text>
              </View>
            ) : null}
            {!loading && !previewUri && previewError ? (
              <View style={styles.previewError}>
                <Text style={styles.previewErrorText}>{previewError}</Text>
              </View>
            ) : null}
          </Pressable>
          {!compact ? (
            <Text style={styles.previewCaption}>
              {previewUri
                ? 'Maintenir la photo pour voir l’original'
                : loading
                  ? 'Connexion au backend pour prévisualiser la retouche…'
                  : 'L’aperçu nécessite le backend (uvicorn).'}
            </Text>
          ) : null}
        </View>
      ) : (
        <Text style={[styles.noPreview, compact && styles.noPreviewCompact]}>
          Importe des photos pour voir l’aperçu avant / après.
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    gap: 8,
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: 12,
    backgroundColor: theme.bg.card,
    borderWidth: 1,
    borderColor: theme.border,
  },
  wrapCompact: {
    paddingVertical: 8,
    gap: 6,
  },
  labelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  label: {
    fontFamily: 'DMSans_600SemiBold',
    fontSize: 14,
    color: theme.text.primary,
  },
  value: {
    fontFamily: 'DMSans_600SemiBold',
    fontSize: 14,
    color: theme.accent.primary,
  },
  slider: {
    width: '100%',
    height: 36,
  },
  hintRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: -4,
  },
  hint: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 11,
    color: theme.text.muted,
  },
  previewBlock: {
    marginTop: 8,
    gap: 8,
  },
  previewBlockCompact: {
    marginTop: 2,
    gap: 4,
  },
  previewFrame: {
    height: 200,
    borderRadius: 10,
    overflow: 'hidden',
    backgroundColor: theme.bg.elevated,
  },
  previewFrameCompact: {
    height: 118,
  },
  holdHint: {
    position: 'absolute',
    bottom: 8,
    alignSelf: 'center',
    left: 12,
    right: 12,
    backgroundColor: 'rgba(10,10,10,0.72)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 100,
  },
  holdHintText: {
    fontFamily: 'DMSans_500Medium',
    fontSize: 12,
    color: theme.text.primary,
    textAlign: 'center',
  },
  previewImage: {
    width: '100%',
    height: '100%',
  },
  previewLoader: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: 'rgba(10,10,10,0.55)',
  },
  loaderText: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 12,
    color: theme.text.secondary,
  },
  previewError: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
    backgroundColor: 'rgba(10,10,10,0.82)',
  },
  previewErrorText: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 12,
    lineHeight: 17,
    color: theme.error,
    textAlign: 'center',
  },
  previewCaption: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 11,
    lineHeight: 16,
    color: theme.text.muted,
    textAlign: 'center',
  },
  noPreview: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 12,
    lineHeight: 17,
    color: theme.text.muted,
    marginTop: 4,
  },
  noPreviewCompact: {
    marginTop: 0,
    fontSize: 11,
  },
});
