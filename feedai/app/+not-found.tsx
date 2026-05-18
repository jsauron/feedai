import { Link, Stack } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';

import { theme } from '@/constants/theme';
import { useTranslation } from '@/lib/language';

export default function NotFoundScreen() {
  const { t } = useTranslation();

  return (
    <>
      <Stack.Screen options={{ title: t('notFound_title') }} />
      <View style={styles.container}>
        <Text style={styles.title}>{t('notFound_message')}</Text>
        <Link href="/">
          <Text style={styles.link}>{t('feed_backHome')}</Text>
        </Link>
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
    backgroundColor: theme.bg.primary,
  },
  title: {
    fontFamily: 'DMSans_600SemiBold',
    fontSize: 18,
    color: theme.text.primary,
  },
  link: {
    marginTop: 16,
    fontFamily: 'DMSans_500Medium',
    fontSize: 15,
    color: theme.accent.primary,
  },
});
