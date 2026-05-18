import { Image } from 'expo-image';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button } from '@/components/ui/Button';
import { theme } from '@/constants/theme';
import {
  copyPublicationOrder,
  exportFeedZip,
  saveAllToLibrary,
  savePhotoToLibrary,
  shareSinglePhoto,
} from '@/lib/export';
import { getPhotosForSlot, getVariantSlots } from '@/lib/feed-utils';
import { useTranslation } from '@/lib/language';
import { useFeedStore } from '@/stores/feedStore';

export default function ExportScreen() {
  const router = useRouter();
  const { t } = useTranslation();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const feed = useFeedStore((s) => s.getFeed(id ?? s.currentFeedId ?? ''));

  const [busy, setBusy] = useState(false);
  const [watermark, setWatermark] = useState(true);

  if (!feed) {
    return (
      <SafeAreaView style={styles.safe}>
        <Text style={styles.title}>{t('export_noFeed')}</Text>
        <Button title={t('common_back')} onPress={() => router.back()} />
      </SafeAreaView>
    );
  }

  const variant = feed.variants[feed.activeVariantIndex];
  if (!variant) {
    return (
      <SafeAreaView style={styles.safe}>
        <Text style={styles.title}>{t('export_noVariant')}</Text>
        <Button title={t('common_back')} onPress={() => router.back()} />
      </SafeAreaView>
    );
  }
  const slots = getVariantSlots(variant, feed.photos);
  const ordered = slots.flatMap((slot) => getPhotosForSlot(feed.photos, slot));

  const run = async (action: () => Promise<void>, successMessage?: string) => {
    setBusy(true);
    try {
      await action();
      if (successMessage) Alert.alert(t('common_ok'), successMessage);
    } catch (e) {
      Alert.alert(t('common_error'), e instanceof Error ? e.message : t('export_impossible'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe} edges={['bottom']}>
      <ScrollView contentContainerStyle={styles.container}>
        <Text style={styles.sub}>
          {t('export_summary', {
            count: ordered.length,
            variant: feed.activeVariantIndex + 1,
          })}
        </Text>

        <View style={styles.watermarkRow}>
          <View style={styles.watermarkText}>
            <Text style={styles.watermarkLabel}>{t('export_watermarkLabel')}</Text>
            <Text style={styles.watermarkHint}>
              {t('export_watermarkHint')}
            </Text>
          </View>
          <Switch
            value={watermark}
            onValueChange={setWatermark}
            trackColor={{ false: theme.border, true: theme.accent.muted }}
            thumbColor={watermark ? theme.accent.primary : theme.text.muted}
          />
        </View>

        <View style={styles.actions}>
          <Button
            title={t('feed_publishPlan')}
            onPress={() => router.push(`/(tabs)/feed/publish?id=${feed.id}`)}
          />
          <Button
            title={t('export_zip')}
            onPress={() =>
              void run(() =>
                exportFeedZip(feed.photos, variant, feed.id, { includeWatermark: watermark }),
              )
            }
            disabled={busy}
          />
          <Button
            title={t('export_copyOrder')}
            variant="ghost"
            onPress={() =>
              void run(
                () => copyPublicationOrder(feed.photos, variant),
                t('export_orderCopied'),
              )
            }
            disabled={busy}
          />
          <Button
            title={t('export_saveAll')}
            variant="ghost"
            onPress={() =>
              void run(
                () => saveAllToLibrary(feed.photos, variant),
                t('export_savedAll', { count: ordered.length }),
              )
            }
            disabled={busy}
          />
        </View>

        <Text style={styles.section}>{t('export_individualPhotos')}</Text>
        <View style={styles.photoList}>
          {ordered.map((photo, index) => (
            <View key={photo.id} style={styles.photoRow}>
              <Image source={{ uri: photo.uri }} style={styles.thumb} contentFit="cover" />
              <View style={styles.photoMeta}>
                <Text style={styles.photoTitle}>{t('export_photoTitle', { index: index + 1 })}</Text>
                <Text style={styles.photoScore}>
                  {t('export_score', { score: photo.scores.overall })}
                </Text>
              </View>
              <View style={styles.photoActions}>
                <Pressable
                  style={styles.photoAction}
                  onPress={() => void run(() => shareSinglePhoto(photo, index))}
                  disabled={busy}>
                  <Text style={styles.link}>{t('export_openInstagram')}</Text>
                </Pressable>
                <Pressable
                  style={styles.photoAction}
                  onPress={() =>
                    void run(() => savePhotoToLibrary(photo), t('export_photoSaved'))
                  }
                  disabled={busy}>
                  <Text style={styles.link}>{t('export_gallery')}</Text>
                </Pressable>
              </View>
            </View>
          ))}
        </View>

        {busy ? <ActivityIndicator color={theme.accent.primary} style={styles.loader} /> : null}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: theme.bg.primary,
  },
  container: {
    padding: 24,
    gap: 16,
    paddingBottom: 40,
  },
  title: {
    fontFamily: 'PlayfairDisplay_700Bold',
    fontSize: 26,
    color: theme.text.primary,
  },
  sub: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 15,
    lineHeight: 22,
    color: theme.text.secondary,
  },
  watermarkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 14,
    borderRadius: 12,
    backgroundColor: theme.bg.card,
    borderWidth: 1,
    borderColor: theme.border,
  },
  watermarkText: {
    flex: 1,
    paddingRight: 12,
    gap: 4,
  },
  watermarkLabel: {
    fontFamily: 'DMSans_600SemiBold',
    fontSize: 15,
    color: theme.text.primary,
  },
  watermarkHint: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 12,
    color: theme.text.muted,
  },
  actions: {
    gap: 12,
  },
  section: {
    fontFamily: 'DMSans_600SemiBold',
    fontSize: 14,
    color: theme.text.secondary,
    marginTop: 8,
  },
  photoList: {
    gap: 10,
  },
  photoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 10,
    borderRadius: 12,
    backgroundColor: theme.bg.card,
    borderWidth: 1,
    borderColor: theme.border,
  },
  thumb: {
    width: 52,
    height: 65,
    borderRadius: 6,
  },
  photoMeta: {
    flex: 1,
    gap: 2,
  },
  photoTitle: {
    fontFamily: 'DMSans_600SemiBold',
    fontSize: 14,
    color: theme.text.primary,
  },
  photoScore: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 12,
    color: theme.text.secondary,
  },
  photoActions: {
    alignItems: 'flex-end',
    gap: 2,
  },
  photoAction: {
    minHeight: 44,
    justifyContent: 'center',
  },
  link: {
    fontFamily: 'DMSans_500Medium',
    fontSize: 13,
    color: theme.accent.primary,
  },
  loader: {
    marginTop: 8,
  },
});
