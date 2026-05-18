import { useRouter } from 'expo-router';
import { Image } from 'expo-image';
import { useEffect, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { SocialAuthButtons } from '@/components/auth/SocialAuthButtons';
import { RenameFeedModal } from '@/components/feed/RenameFeedModal';
import { Button } from '@/components/ui/Button';
import { getStyleById } from '@/constants/styles';
import { theme } from '@/constants/theme';
import { deleteMyAccount } from '@/lib/account-api';
import { signOut } from '@/lib/auth-oauth';
import { getFeedDisplayName } from '@/lib/feed-display-name';
import { clearLocalUserData } from '@/lib/local-user-data';
import { cancelAllScheduledLocalNotifications } from '@/lib/notifications';
import { clearPublishPlanForFeed } from '@/lib/publish-plan-cleanup';
import {
  clearProfileAvatarOverride,
  getProfileAvatarOverride,
  pickAndPersistProfileAvatar,
} from '@/lib/profile-avatar';
import { getConnectedUserProfile } from '@/lib/user-profile';
import { fetchMyProfileCompliance, setMarketingConsent } from '@/lib/user-compliance';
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
  const [avatarOverrideUri, setAvatarOverrideUri] = useState<string | null>(null);
  const [avatarBusy, setAvatarBusy] = useState(false);
  const [renameTarget, setRenameTarget] = useState<{ id: string; name: string } | null>(null);
  const [marketingConsent, setMarketingConsentState] = useState(false);
  const [savingMarketing, setSavingMarketing] = useState(false);
  const [deletingAccount, setDeletingAccount] = useState(false);
  const [complianceOpen, setComplianceOpen] = useState(false);

  const accountUser = user ?? session?.user ?? null;
  const account = getConnectedUserProfile(accountUser, avatarOverrideUri);
  const hasCustomAvatar = Boolean(avatarOverrideUri);
  const hasAvatar = Boolean(account.avatarUrl);

  useEffect(() => {
    let cancelled = false;
    if (!accountUser?.id) {
      setAvatarOverrideUri(null);
      return;
    }

    void getProfileAvatarOverride(accountUser.id).then((uri) => {
      if (!cancelled) setAvatarOverrideUri(uri);
    });

    return () => {
      cancelled = true;
    };
  }, [accountUser?.id]);

  useEffect(() => {
    let cancelled = false;
    if (!session) return;
    void fetchMyProfileCompliance()
      .then((profile) => {
        if (!cancelled && profile) {
          setMarketingConsentState(Boolean(profile.marketing_consent));
        }
      })
      .catch(() => {
        /* profile peut être absent en local/dev */
      });
    return () => {
      cancelled = true;
    };
  }, [session]);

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
      await cancelAllScheduledLocalNotifications();
      await signOut();
      clearLocalUserData();
      clearUser();
    } catch (e) {
      Alert.alert('Erreur', e instanceof Error ? e.message : 'Déconnexion impossible.');
    } finally {
      setSigningOut(false);
    }
  };

  const onToggleMarketingConsent = async (enabled: boolean) => {
    setSavingMarketing(true);
    try {
      await setMarketingConsent(enabled);
      setMarketingConsentState(enabled);
    } catch (e) {
      Alert.alert('Consentement marketing', e instanceof Error ? e.message : 'Mise à jour impossible.');
    } finally {
      setSavingMarketing(false);
    }
  };

  const confirmDeleteAccount = () => {
    Alert.alert(
      'Supprimer mon compte ?',
      'Cette action est définitive: suppression des données FeedAI Studio, projets, analyses et sessions.',
      [
        { text: 'Annuler', style: 'cancel' },
        {
          text: 'Continuer',
          style: 'destructive',
          onPress: () => {
            Alert.alert(
              'Confirmation finale',
              'Confirmer la suppression définitive du compte ?',
              [
                { text: 'Annuler', style: 'cancel' },
                {
                  text: 'Supprimer définitivement',
                  style: 'destructive',
                  onPress: () => void handleDeleteAccount(),
                },
              ],
            );
          },
        },
      ],
    );
  };

  const handleDeleteAccount = async () => {
    setDeletingAccount(true);
    try {
      await deleteMyAccount();
      await cancelAllScheduledLocalNotifications();
      clearLocalUserData();
      clearUser();
      Alert.alert('Compte supprimé', 'Ton compte et tes données associées ont été supprimés.');
      router.replace('/(auth)/login');
    } catch (e) {
      Alert.alert('Suppression impossible', e instanceof Error ? e.message : 'Erreur inconnue.');
    } finally {
      setDeletingAccount(false);
    }
  };

  const handlePickAvatar = async () => {
    if (!accountUser?.id || avatarBusy) return;
    setAvatarBusy(true);
    try {
      const uri = await pickAndPersistProfileAvatar(accountUser.id);
      if (uri) {
        setAvatarOverrideUri(uri);
      }
    } catch (e) {
      Alert.alert('Photo de profil', e instanceof Error ? e.message : 'Impossible de modifier la photo.');
    } finally {
      setAvatarBusy(false);
    }
  };

  const confirmResetAvatar = () => {
    if (!accountUser?.id || !hasCustomAvatar) return;
    Alert.alert(
      'Revenir à la photo du compte ?',
      'La photo choisie dans FeedAI Studio sera retirée. Si ton provider connecté fournit une photo, elle sera à nouveau affichée.',
      [
        { text: 'Annuler', style: 'cancel' },
        {
          text: 'Retirer',
          style: 'destructive',
          onPress: () => {
            void clearProfileAvatarOverride(accountUser.id).then(() => setAvatarOverrideUri(null));
          },
        },
      ],
    );
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView contentContainerStyle={styles.container}>
        <Text style={styles.title}>Profil</Text>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>Mon compte</Text>
          {session ? (
            <View style={styles.accountRow}>
              <ProfileAvatar uri={account.avatarUrl} initials={account.initials} />
              <View style={styles.accountCopy}>
                <Text style={styles.accountName}>
                  {account.displayName ?? account.email ?? 'Compte FeedAI Studio'}
                </Text>
                {account.email ? <Text style={styles.email}>{account.email}</Text> : null}
                {account.providerLabel ? (
                  <Text style={styles.provider}>Connecté avec {account.providerLabel}</Text>
                ) : null}
              </View>
            </View>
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
            <View style={styles.avatarActions}>
              <Button
                title={
                  avatarBusy
                    ? 'Ouverture…'
                    : hasAvatar
                      ? 'Modifier la photo'
                      : 'Ajouter une photo'
                }
                variant="ghost"
                disabled={avatarBusy}
                onPress={() => void handlePickAvatar()}
              />
              {hasCustomAvatar ? (
                <Pressable
                  style={styles.resetAvatarButton}
                  onPress={confirmResetAvatar}
                  disabled={avatarBusy}>
                  <Text style={styles.resetAvatarText}>Utiliser la photo du compte connecté</Text>
                </Pressable>
              ) : null}
              <Button
                title={signingOut ? 'Déconnexion…' : 'Se déconnecter'}
                variant="ghost"
                disabled={signingOut}
                onPress={() => void handleSignOut()}
              />
            </View>
          )}
        </View>

        {session ? (
          <View style={styles.card}>
            <Pressable
              style={styles.complianceHeader}
              onPress={() => setComplianceOpen((prev) => !prev)}
              accessibilityRole="button"
              accessibilityLabel="Afficher ou masquer paramètres et conformité">
              <Text style={styles.cardTitle}>Paramètres & conformité</Text>
              <View style={styles.complianceChevronWrap}>
                <Text style={[styles.complianceChevron, complianceOpen && styles.complianceChevronOpen]}>
                  ▾
                </Text>
              </View>
            </Pressable>

            {complianceOpen ? (
              <>
                <View style={styles.settingsRow}>
                  <View style={styles.settingsCopy}>
                    <Text style={styles.settingsTitle}>Emails marketing</Text>
                    <Text style={styles.settingsHint}>
                      Nouveautés, conseils et offres FeedAI Studio (optionnel, désactivable à tout moment).
                    </Text>
                  </View>
                  <Switch
                    value={marketingConsent}
                    onValueChange={(value) => void onToggleMarketingConsent(value)}
                    disabled={savingMarketing}
                    trackColor={{ false: theme.border, true: theme.accent.muted }}
                    thumbColor={marketingConsent ? theme.accent.primary : theme.text.muted}
                  />
                </View>

                <View style={styles.legalLinkRow}>
                  <Pressable style={styles.legalLinkChip} onPress={() => router.push('/privacy' as never)}>
                    <Text style={styles.link}>Politique de confidentialité</Text>
                  </Pressable>
                  <Pressable style={styles.legalLinkChip} onPress={() => router.push('/terms' as never)}>
                    <Text style={styles.link}>Conditions d’utilisation</Text>
                  </Pressable>
                </View>
                <Pressable
                  style={styles.settingsAction}
                  onPress={confirmDeleteAccount}
                  disabled={deletingAccount}>
                  <Text style={styles.linkDanger}>
                    {deletingAccount ? 'Suppression en cours…' : 'Supprimer mon compte'}
                  </Text>
                </Pressable>
              </>
            ) : null}
          </View>
        ) : null}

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
                    <Pressable
                      style={styles.rowAction}
                      onPress={() => router.push(`/(tabs)/feed/${feed.id}`)}>
                      <Text style={styles.link}>Ouvrir</Text>
                    </Pressable>
                    <Pressable
                      style={styles.rowAction}
                      onPress={() =>
                        setRenameTarget({ id: feed.id, name: feed.name ?? '' })
                      }>
                      <Text style={styles.link}>Renommer</Text>
                    </Pressable>
                    <Pressable
                      style={styles.rowAction}
                      onPress={() => router.push(`/(tabs)/styles?feedId=${feed.id}`)}>
                      <Text style={styles.link}>Style</Text>
                    </Pressable>
                    <Pressable
                      style={styles.rowAction}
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

function ProfileAvatar({ uri, initials }: { uri: string | null; initials: string }) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [uri]);

  if (uri && !failed) {
    return (
      <View style={styles.avatar}>
        <Image
          source={{ uri }}
          style={styles.avatarImage}
          contentFit="cover"
          transition={120}
          onError={() => setFailed(true)}
        />
      </View>
    );
  }

  return (
    <View style={styles.avatarFallback}>
      <Text style={styles.avatarInitials}>{initials}</Text>
    </View>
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
  accountRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  accountCopy: {
    flex: 1,
    gap: 3,
  },
  avatar: {
    width: 58,
    height: 58,
    borderRadius: 100,
    overflow: 'hidden',
    backgroundColor: theme.bg.elevated,
    borderWidth: 1,
    borderColor: theme.border,
  },
  avatarImage: {
    width: '100%',
    height: '100%',
  },
  avatarFallback: {
    width: 58,
    height: 58,
    borderRadius: 100,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: theme.bg.elevated,
    borderWidth: 1,
    borderColor: theme.accent.muted,
  },
  avatarInitials: {
    fontFamily: 'DMSans_600SemiBold',
    fontSize: 18,
    color: theme.accent.secondary,
  },
  accountName: {
    fontFamily: 'DMSans_600SemiBold',
    fontSize: 16,
    color: theme.text.primary,
  },
  email: {
    fontFamily: 'DMSans_500Medium',
    fontSize: 13,
    color: theme.accent.secondary,
  },
  provider: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 12,
    color: theme.text.muted,
  },
  avatarActions: {
    gap: 8,
  },
  resetAvatarButton: {
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 12,
  },
  resetAvatarText: {
    fontFamily: 'DMSans_500Medium',
    fontSize: 13,
    color: theme.text.muted,
    textAlign: 'center',
  },
  body: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 14,
    lineHeight: 20,
    color: theme.text.secondary,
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
    gap: 8,
  },
  rowAction: {
    minHeight: 44,
    justifyContent: 'center',
    paddingRight: 6,
  },
  settingsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  settingsCopy: {
    flex: 1,
    gap: 4,
  },
  settingsTitle: {
    fontFamily: 'DMSans_600SemiBold',
    fontSize: 14,
    color: theme.text.primary,
  },
  settingsHint: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 12,
    lineHeight: 18,
    color: theme.text.muted,
  },
  settingsAction: {
    minHeight: 44,
    justifyContent: 'center',
  },
  complianceHeader: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  complianceChevronWrap: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: theme.border,
    backgroundColor: theme.bg.elevated,
  },
  complianceChevron: {
    fontFamily: 'DMSans_600SemiBold',
    fontSize: 13,
    lineHeight: 13,
    color: theme.text.muted,
    transform: [{ rotate: '0deg' }],
  },
  complianceChevronOpen: {
    transform: [{ rotate: '180deg' }],
  },
  legalLinkRow: {
    flexDirection: 'row',
    gap: 8,
    flexWrap: 'wrap',
  },
  legalLinkChip: {
    minHeight: 36,
    justifyContent: 'center',
    paddingHorizontal: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: theme.border,
    backgroundColor: theme.bg.elevated,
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
