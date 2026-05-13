import { StyleSheet, Text, View } from 'react-native';

import { theme } from '@/constants/theme';

export default function StylesScreen() {
  return (
    <View style={styles.container}>
      <Text style={styles.title}>Styles</Text>
      <Text style={styles.body}>Les 9 presets (constants/styles.ts) et la direction artistique libre seront listés ici.</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: theme.bg.primary,
    padding: 24,
    gap: 12,
  },
  title: {
    fontFamily: 'PlayfairDisplay_700Bold',
    fontSize: 26,
    color: theme.text.primary,
  },
  body: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 16,
    color: theme.text.secondary,
    lineHeight: 24,
  },
});
