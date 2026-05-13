import { Image } from 'expo-image';
import { Dimensions, Pressable, StyleSheet, Text, View } from 'react-native';

import { theme } from '@/constants/theme';
import type { FeedPhoto } from '@/stores/feedStore';

const GAP = 2;
const COLS = 3;

type Props = {
  photos: FeedPhoto[];
  photoIds: string[];
  onPhotoPress?: (photoId: string) => void;
  selectedPhotoId?: string | null;
  showOrder?: boolean;
  horizontalPadding?: number;
};

export function FeedGrid({
  photos,
  photoIds,
  onPhotoPress,
  selectedPhotoId,
  showOrder = false,
  horizontalPadding = 24,
}: Props) {
  const size = (Dimensions.get('window').width - horizontalPadding * 2 - GAP * (COLS - 1)) / COLS;
  const byId = new Map(photos.map((p) => [p.id, p]));
  const ordered = photoIds.map((id) => byId.get(id)).filter(Boolean) as FeedPhoto[];

  return (
    <View style={styles.grid}>
      {ordered.map((photo, index) => {
        const selected = selectedPhotoId === photo.id;
        return (
          <Pressable
            key={photo.id}
            onPress={onPhotoPress ? () => onPhotoPress(photo.id) : undefined}
            style={[
              styles.cell,
              { width: size, height: size },
              selected && styles.cellSelected,
            ]}>
            <Image source={{ uri: photo.uri }} style={styles.image} contentFit="cover" />
            {showOrder ? (
              <View style={styles.badge}>
                <Text style={styles.badgeText}>{index + 1}</Text>
              </View>
            ) : null}
            {selected ? <View style={styles.selectedOverlay} /> : null}
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: GAP,
  },
  cell: {
    backgroundColor: theme.bg.elevated,
    overflow: 'hidden',
    position: 'relative',
  },
  cellSelected: {
    borderWidth: 2,
    borderColor: theme.accent.primary,
  },
  image: {
    width: '100%',
    height: '100%',
  },
  badge: {
    position: 'absolute',
    top: 6,
    left: 6,
    backgroundColor: 'rgba(10,10,10,0.72)',
    borderRadius: 6,
    paddingHorizontal: 7,
    paddingVertical: 3,
  },
  badgeText: {
    fontFamily: 'DMSans_600SemiBold',
    fontSize: 11,
    color: theme.accent.primary,
  },
  selectedOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(201, 169, 110, 0.22)',
  },
});
