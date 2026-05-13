import { Image } from 'expo-image';
import { Dimensions, StyleSheet, View } from 'react-native';

import { theme } from '@/constants/theme';
import type { FeedPhoto } from '@/stores/feedStore';

const GAP = 2;
const COLS = 3;
const H_PADDING = 24;
const SIZE = (Dimensions.get('window').width - H_PADDING * 2 - GAP * (COLS - 1)) / COLS;

type Props = {
  photos: FeedPhoto[];
  photoIds: string[];
};

export function FeedGrid({ photos, photoIds }: Props) {
  const byId = new Map(photos.map((p) => [p.id, p]));
  const ordered = photoIds.map((id) => byId.get(id)).filter(Boolean) as FeedPhoto[];

  return (
    <View style={styles.grid}>
      {ordered.map((photo) => (
        <View key={photo.id} style={styles.cell}>
          <Image source={{ uri: photo.uri }} style={styles.image} contentFit="cover" />
        </View>
      ))}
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
    width: SIZE,
    height: SIZE,
    backgroundColor: theme.bg.elevated,
    overflow: 'hidden',
  },
  image: {
    width: '100%',
    height: '100%',
  },
});
