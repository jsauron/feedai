import { Image } from 'expo-image';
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
import { useTranslation } from '@/lib/language';
import { getCachedStylePreview, getStylePreview } from '@/lib/style-preview-cache';

type Props = {
  styleId: string;
  /** URI locale (galerie ou feed) pour l’aperçu */
  previewSourceUri: string | null;
  intensity: number;
  onIntensityChange: (value: number) => void;
  compact?: boolean;
};

export function GradeIntensityPanel({
  styleId,
  previewSourceUri,
  intensity,
  onIntensityChange,
  compact = false,
}: Props) {
  const { t } = useTranslation();
  const [showOriginal, setShowOriginal] = useState(false);
  const [draftIntensity, setDraftIntensity] = useState(intensity);
  const [previewUri, setPreviewUri] = useState<string | null>(null);
  const [previewError, setPreviewError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const requestId = useRef(0);
  const sourceStyleRef = useRef<string | null>(null);

  useEffect(() => {
    setDraftIntensity(intensity);
  }, [intensity]);

  const fetchPreview = useCallback(
    async (sourceUri: string, style: string, value: number) => {
      const id = ++requestId.current;
      const cached = getCachedStylePreview({
        sourceUri,
        styleId: style,
        gradeIntensity: value,
      });
      if (cached) {
        setPreviewUri(cached);
        setPreviewError(null);
        setLoading(false);
        return;
      }
      setLoading(true);
      setPreviewError(null);
      try {
        const uri = await getStylePreview({
          sourceUri,
          styleId: style,
          gradeIntensity: value,
        });
        if (id !== requestId.current) return;
        setPreviewUri(uri);
      } catch (e) {
        if (id !== requestId.current) return;
        setPreviewUri(null);
        setPreviewError(e instanceof Error ? e.message : t('grade_unavailable'));
      } finally {
        if (id === requestId.current) setLoading(false);
      }
    },
    [t],
  );

  useEffect(() => {
    if (!previewSourceUri) {
      setPreviewUri(null);
      setPreviewError(null);
      return;
    }
    const sourceStyleKey = `${previewSourceUri}|${styleId}`;
    if (sourceStyleRef.current !== sourceStyleKey) {
      sourceStyleRef.current = sourceStyleKey;
      setPreviewUri(null);
    }
    setShowOriginal(false);
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      void fetchPreview(previewSourceUri, styleId, intensity);
    }, 220);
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
  const percent = Math.round(draftIntensity * 100);

  return (
    <View style={[styles.wrap, compact && styles.wrapCompact]}>
      <View style={styles.labelRow}>
        <Text style={styles.label}>{t('grade_intensity')}</Text>
        <Text style={styles.value}>{percent}%</Text>
      </View>
      <Slider
        style={styles.slider}
        minimumValue={0.35}
        maximumValue={1}
        step={0.05}
        value={draftIntensity}
        onValueChange={setDraftIntensity}
        onSlidingComplete={onIntensityChange}
        minimumTrackTintColor={theme.accent.primary}
        maximumTrackTintColor={theme.border}
        thumbTintColor={theme.accent.secondary}
      />
      {!compact ? (
        <View style={styles.hintRow}>
          <Text style={styles.hint}>{t('grade_light')}</Text>
          <Text style={styles.hint}>{t('grade_strong')}</Text>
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
                    ? t('viewer_originalGallery')
                    : compact
                      ? t('grade_holdOriginal')
                      : t('grade_holdCompare')}
                </Text>
              </View>
            ) : null}
            {loading ? (
              <View style={styles.previewLoader}>
                <ActivityIndicator color={theme.accent.primary} />
                <Text style={styles.loaderText}>{t('grade_loadingPreview')}</Text>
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
                ? t('grade_captionOriginal')
                : loading
                  ? t('grade_captionPreparing')
                  : t('grade_captionUnavailable')}
            </Text>
          ) : null}
        </View>
      ) : (
        <Text style={[styles.noPreview, compact && styles.noPreviewCompact]}>
          {t('grade_noPreview')}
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
