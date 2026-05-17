import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { SocialAuthButtons } from '@/components/auth/SocialAuthButtons';
import { RenameFeedModal } from '@/components/feed/RenameFeedModal';
import { Button } from '@/components/ui/Button';
import { getStyleById } from '@/constants/styles';
import { theme } from '@/constants/theme';
import { signOut } from '@/lib/auth-oauth';
import { getFeedDisplayName } from '@/lib/feed-display-name';
import { isSupabaseConfigured } from '@/lib/supabase';
import { clearPublishPlanForFeed } from '@/lib/publish-plan-cleanup';
import { useFeedStore } from '@/stores/feedStore';
import { usePublishStore } from '@/stores/publishStore';
import { useUserStore } from '@/stores/userStore';

export default function ProfileScreen() {
  const router = useRouter();
  const user = useUserStore((s) => s.user);
  const session = useUserStore((s) => s.session);
  const clearUser = useUserStore((s) => s.clear);
  const feeds = useFeedStore((s) => s.feeds);
  const removeFeed = useFeedStore((s) => s.removeFeed);
  const renameFeed = useFeedStore((s) => s.renameFeed);
  const [signingOut, setSigningOut] = useState(false);
  const [renameTarget, setRenameTarget] = useState<{ id: string; name: string } | null>(null);

  const email = user?.email ?? session?.user?.email;

  const confirmDeleteFeed = (feedId: string, label: string) => {
    Alert.alert(
      'Supprimer ce feed ?',
      `${label} sera effacé de l’app (photos locales conservées sur l’appareil).`,
      [
        { text: 'Annuler', style: 'cancel' },
        {
          text: 'Supprimer',
          style: 'destructive',
          onPress: () => {
            const publishStore = usePublishStore.getState();
            void clearPublishPlanForFeed(
              feedId,
              publishStore.getPlan,
              publishStore.clearPlanForFeed,
            );
            removeFeed(feedId);
          },
        },
      ],
    );
  };

  const handleSignOut = async () => {
    setSigningOut(true);
    try {
      await signOut();
      clearUser();
    } catch (e) {
      Alert.alert('Erreur', e instanceof Error ? e.message : 'Déconnexion impossible.');
    } finally {
      setSigningOut(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView contentContainerStyle={styles.container}>
        <Text style={styles.title}>Profil</Text>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>Mon compte</Text>
          {email ? (
            <Text style={styles.email}>{email}</Text>
          ) : (
            <Text style={styles.body}>
              Connecte-toi pour synchroniser tes feeds plus tard (cloud Supabase).
            </Text>
          )}

          {!session ? (
            <>
              <SocialAuthButtons />
              <Button
                title="Connexion email"
                variant="ghost"
                onPress={() => router.push('/(auth)/login')}
              />
              <Button
                title="Créer un compte email"
                variant="ghost"
                onPress={() => router.push('/(auth)/register')}
              />
            </>
          ) : (
            <Button
              title={signingOut ? 'Déconnexion…' : 'Se déconnecter'}
              variant="ghost"
              disabled={signingOut}
              onPress={() => void handleSignOut()}
            />
          )}

          {!isSupabaseConfigured ? (
            <Text style={styles.devNote}>
              Mode local : les feeds sont stockés sur cet appareil sans compte obligatoire.
            </Text>
          ) : null}
        </View>

        <Text style={styles.section}>Mes feeds ({feeds.length})</Text>
        {feeds.length === 0 ? (
          <Text style={styles.empty}>Aucun feed. Lance une création depuis l’onglet Importer.</Text>
        ) : (
          <View style={styles.list}>
            {feeds.map((feed, index) => {
              const style = getStyleById(feed.styleId);
              const styleLabel = style?.name ?? feed.styleId;
              const displayName = getFeedDisplayName(feed, feeds.length - index);
              return (
                <View key={feed.id} style={styles.row}>
                  <Pressable
                    style={styles.rowMain}
                    onPress={() => router.push(`/(tabs)/feed/${feed.id}`)}
                    onLongPress={() =>
                      setRenameTarget({ id: feed.id, name: feed.name ?? '' })
                    }
                    delayLongPress={400}
                    accessibilityHint="Appui long pour renommer">
                    <Text style={styles.rowTitle}>
                      {style?.emoji} {displayName}
                    </Text>
                    <Text style={styles.rowMeta}>
                      {styleLabel} · {feed.photos.length} photos ·{' '}
                      {new Date(feed.createdAt).toLocaleDateString('fr-FR')}
                    </Text>
                  </Pressable>
                  <View style={styles.rowActions}>
                    <Pressable onPress={() => router.push(`/(tabs)/feed/${feed.id}`)}>
                      <Text style={styles.link}>Ouvrir</Text>
                    </Pressable>
                    <Pressable
                      onPress={() =>
                        setRenameTarget({ id: feed.id, name: feed.name ?? '' })
                      }>
                      <Text style={styles.link}>Renommer</Text>
                    </Pressable>
                    <Pressable onPress={() => router.push(`/(tabs)/styles?feedId=${feed.id}`)}>
                      <Text style={styles.link}>Style</Text>
                    </Pressable>
                    <Pressable
                      onPress={() => confirmDeleteFeed(feed.id, displayName)}>
                      <Text style={styles.linkDanger}>Supprimer</Text>
                    </Pressable>
                  </View>
                </View>
              );
            })}
          </View>
        )}
      </ScrollView>

      <RenameFeedModal
        visible={renameTarget != null}
        initialName={renameTarget?.name ?? ''}
        onSave={(name) => {
          if (renameTarget) renameFeed(renameTarget.id, name);
        }}
        onClose={() => setRenameTarget(null)}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: theme.bg.primary },
  container: { padding: 24, gap: 16, paddingBottom: 48 },
  title: {
    fontFamily: 'PlayfairDisplay_700Bold',
    fontSize: 26,
    color: theme.text.primary,
  },
  card: {
    padding: 16,
    borderRadius: 12,
    backgroundColor: theme.bg.card,
    borderWidth: 1,
    borderColor: theme.border,
    gap: 12,
  },
  cardTitle: {
    fontFamily: 'DMSans_600SemiBold',
    fontSize: 15,
    color: theme.text.primary,
  },
  email: {
    fontFamily: 'DMSans_500Medium',
    fontSize: 14,
    color: theme.accent.secondary,
  },
  body: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 14,
    lineHeight: 20,
    color: theme.text.secondary,
  },
  devNote: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 12,
    lineHeight: 18,
    color: theme.text.muted,
  },
  section: {
    fontFamily: 'DMSans_600SemiBold',
    fontSize: 14,
    color: theme.text.secondary,
    marginTop: 8,
  },
  empty: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 14,
    color: theme.text.muted,
  },
  list: { gap: 10 },
  row: {
    padding: 12,
    borderRadius: 12,
    backgroundColor: theme.bg.card,
    borderWidth: 1,
    borderColor: theme.border,
    gap: 10,
  },
  rowMain: { gap: 4 },
  rowTitle: {
    fontFamily: 'DMSans_600SemiBold',
    fontSize: 15,
    color: theme.text.primary,
  },
  rowMeta: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 12,
    color: theme.text.muted,
  },
  rowActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  link: {
    fontFamily: 'DMSans_600SemiBold',
    fontSize: 13,
    color: theme.accent.primary,
  },
  linkDanger: {
    fontFamily: 'DMSans_600SemiBold',
    fontSize: 13,
    color: theme.error,
  },
});
