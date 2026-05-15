import { Image } from 'expo-image';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { theme } from '@/constants/theme';
import type { FeedPhoto } from '@/stores/feedStore';

type Props = {
  visible: boolean;
  sourcePhoto: FeedPhoto | null;
  candidates: FeedPhoto[];
  onClose: () => void;
  onSwap: (targetPhotoId: string) => void;
};

export function SwapModal({ visible, sourcePhoto, candidates, onClose, onSwap }: Props) {
  if (!sourcePhoto) return null;

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.sheet}>
          <Text style={styles.title}>Échanger la position</Text>
          <Text style={styles.sub}>
            Choisis la photo avec laquelle permuter (position actuelle mise en évidence).
          </Text>

          <View style={styles.previewRow}>
            <Image source={{ uri: sourcePhoto.uri }} style={styles.preview} contentFit="cover" />
            <Text style={styles.arrow}>⇄</Text>
            <View style={styles.previewPlaceholder}>
              <Text style={styles.placeholderText}>?</Text>
            </View>
          </View>

          <ScrollView contentContainerStyle={styles.grid} showsVerticalScrollIndicator={false}>
            {candidates.map((photo) => (
              <Pressable key={photo.id} style={styles.thumbWrap} onPress={() => onSwap(photo.id)}>
                <Image source={{ uri: photo.uri }} style={styles.thumb} contentFit="cover" />
              </Pressable>
            ))}
          </ScrollView>

          <Pressable onPress={onClose} style={styles.cancel}>
            <Text style={styles.cancelText}>Annuler</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.6)',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: theme.bg.secondary,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 24,
    maxHeight: '78%',
    gap: 12,
  },
  title: {
    fontFamily: 'PlayfairDisplay_700Bold',
    fontSize: 22,
    color: theme.text.primary,
  },
  sub: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 14,
    lineHeight: 20,
    color: theme.text.secondary,
  },
  previewRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 16,
    marginVertical: 8,
  },
  preview: {
    width: 72,
    height: 72,
    borderRadius: 8,
    borderWidth: 2,
    borderColor: theme.accent.primary,
  },
  arrow: {
    fontSize: 22,
    color: theme.accent.primary,
  },
  previewPlaceholder: {
    width: 72,
    height: 72,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: theme.border,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: theme.bg.card,
  },
  placeholderText: {
    fontFamily: 'DMSans_600SemiBold',
    fontSize: 24,
    color: theme.text.muted,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    paddingBottom: 8,
  },
  thumbWrap: {
    width: '30%',
    aspectRatio: 4 / 5,
    borderRadius: 6,
    overflow: 'hidden',
    backgroundColor: theme.bg.elevated,
  },
  thumb: {
    width: '100%',
    height: '100%',
  },
  cancel: {
    alignItems: 'center',
    paddingVertical: 12,
  },
  cancelText: {
    fontFamily: 'DMSans_500Medium',
    fontSize: 15,
    color: theme.text.secondary,
  },
});
