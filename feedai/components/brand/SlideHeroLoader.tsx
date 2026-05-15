import { MotiView } from 'moti';
import { Dimensions, StyleSheet, View } from 'react-native';

import { feedGridCellHeight, feedGridColumnWidth } from '@/constants/instagram';
import { theme } from '@/constants/theme';

const WIDTH = Dimensions.get('window').width - 56;
const GAP = 6;
const CELL_W = feedGridColumnWidth(WIDTH + 56, 28, GAP, 3);
const CELL_H = feedGridCellHeight(CELL_W);

function ShimmerBlock({
  width,
  height,
  delay = 0,
  style,
}: {
  width: number;
  height: number;
  delay?: number;
  style?: object;
}) {
  return (
    <MotiView
      from={{ opacity: 0.35 }}
      animate={{ opacity: 0.85 }}
      transition={{ type: 'timing', duration: 900, delay, loop: true }}
      style={[styles.block, { width, height }, style]}
    />
  );
}

function FeedGridPreview() {
  return (
    <View style={styles.grid}>
      {Array.from({ length: 6 }).map((_, i) => (
        <ShimmerBlock key={i} width={CELL_W} height={CELL_H} delay={i * 80} />
      ))}
    </View>
  );
}

function StylePreview() {
  return (
    <View style={styles.styleStack}>
      <ShimmerBlock width={WIDTH} height={52} delay={0} style={styles.card} />
      <ShimmerBlock width={WIDTH * 0.92} height={52} delay={120} style={styles.card} />
      <ShimmerBlock width={WIDTH * 0.84} height={52} delay={240} style={styles.card} />
    </View>
  );
}

function ReadyPreview() {
  return (
    <View style={styles.readyWrap}>
      <MotiView
        from={{ scale: 0.92, opacity: 0.5 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ type: 'timing', duration: 1200, loop: true }}
        style={styles.readyRing}>
        <View style={styles.readyInner}>
          <ShimmerBlock width={48} height={48} delay={0} style={styles.readyIcon} />
        </View>
      </MotiView>
      <ShimmerBlock width={WIDTH * 0.7} height={14} delay={200} style={styles.readyBar} />
    </View>
  );
}

type Props = {
  variant: number;
};

export function SlideHeroLoader({ variant }: Props) {
  return (
    <View style={styles.wrap}>
      {variant === 0 ? <FeedGridPreview /> : null}
      {variant === 1 ? <StylePreview /> : null}
      {variant === 2 ? <ReadyPreview /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    alignItems: 'center',
    minHeight: CELL_H * 2 + GAP + 24,
    justifyContent: 'center',
    marginBottom: 28,
  },
  grid: {
    width: WIDTH,
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: GAP,
  },
  block: {
    backgroundColor: theme.bg.card,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: theme.border,
  },
  styleStack: {
    width: WIDTH,
    gap: 10,
    alignItems: 'center',
  },
  card: {
    borderRadius: 12,
  },
  readyWrap: {
    alignItems: 'center',
    gap: 20,
  },
  readyRing: {
    width: 120,
    height: 120,
    borderRadius: 60,
    borderWidth: 2,
    borderColor: theme.accent.muted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  readyInner: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  readyIcon: {
    borderRadius: 24,
  },
  readyBar: {
    borderRadius: 7,
  },
});
