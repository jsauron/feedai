import { useEffect, useState } from 'react';
import {
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { Button } from '@/components/ui/Button';
import { theme } from '@/constants/theme';
import { normalizeFeedName } from '@/lib/feed-display-name';

type Props = {
  visible: boolean;
  initialName: string;
  onSave: (name: string) => void;
  onClose: () => void;
};

export function RenameFeedModal({ visible, initialName, onSave, onClose }: Props) {
  const [draft, setDraft] = useState(initialName);

  useEffect(() => {
    if (visible) setDraft(initialName);
  }, [visible, initialName]);

  const save = () => {
    onSave(normalizeFeedName(draft));
    onClose();
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable style={styles.sheet} onPress={(e) => e.stopPropagation()}>
          <Text style={styles.title}>Renommer le feed</Text>
          <TextInput
            style={styles.input}
            value={draft}
            onChangeText={setDraft}
            placeholder="Ex. Vacances Lisbonne"
            placeholderTextColor={theme.text.muted}
            maxLength={48}
            autoFocus
            selectTextOnFocus
            returnKeyType="done"
            onSubmitEditing={save}
          />
          <View style={styles.actions}>
            <Button title="Enregistrer" onPress={save} />
            <Button title="Annuler" variant="ghost" onPress={onClose} />
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.55)',
    justifyContent: 'center',
    padding: 24,
  },
  sheet: {
    borderRadius: 14,
    padding: 20,
    gap: 14,
    backgroundColor: theme.bg.card,
    borderWidth: 1,
    borderColor: theme.border,
  },
  title: {
    fontFamily: 'DMSans_600SemiBold',
    fontSize: 17,
    color: theme.text.primary,
  },
  input: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 16,
    color: theme.text.primary,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: theme.border,
    backgroundColor: theme.bg.elevated,
  },
  actions: {
    gap: 8,
  },
});
