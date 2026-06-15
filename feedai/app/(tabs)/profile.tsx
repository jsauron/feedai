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
import { getAppleAuthorizationCodeForAccountDeletion, signOut } from '@/lib/auth-oauth';
import { getFeedDisplayName } from '@/lib/feed-display-name';
import { getLanguagePreferenceLabel, useTranslation, type LanguagePreference } from '@/lib/language';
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
  const publishPlans = usePublishStore((s) => s.plans);
  const [signingOut, setSigningOut] = useState(false);
  const [avatarOverrideUri, setAvatarOverrideUri] = useState<string | null>(null);
  const [avatarBusy, setAvatarBusy] = useState(false);
  const [renameTarget, setRenameTarget] = useState<{ id: string; name: string } | null>(null);
  const [marketingConsent, setMarketingConsentState] = useState(false);
  const [savingMarketing, setSavingMarketing] = useState(false);
  const [deletingAccount, setDeletingAccount] = useState(false);
  const [complianceOpen, setComplianceOpen] = useState(false);
  const { locale, preference: languagePreference, setLanguagePreference, t } = useTranslation();

  const accountUser = user ?? session?.user ?? null;
  const account = getConnectedUserProfile(accountUser, avatarOverrideUri);
  const hasCustomAvatar = Boolean(avatarOverrideUri);
  const hasAvatar = Boolean(account.avatarUrl);
  const metadataMarketingConsent =
    (accountUser?.user_metadata as Record<string, unknown> | undefined)?.marketing_consent === true ||
    (accountUser?.user_metadata as Record<string, unknown> | undefined)?.marketing_consent === 'true';
  const languageSummary =
    languagePreference === 'auto'
      ? `${getLanguagePreferenceLabel(languagePreference)} - ${t('profile_languageHint')}`
      : getLanguagePreferenceLabel(languagePreference);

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
          const enabled = Boolean(profile.marketing_consent || metadataMarketingConsent);
          setMarketingConsentState(enabled);
          if (metadataMarketingConsent && !profile.marketing_consent) {
            void setMarketingConsent(true).catch(() => {
              /* best effort: l'état profil reste cohérent à l'écran */
            });
          }
        } else if (!cancelled) {
          setMarketingConsentState(metadataMarketingConsent);
        }
      })
      .catch(() => {
        /* profile peut être absent en local/dev */
      });
    return () => {
      cancelled = true;
    };
  }, [metadataMarketingConsent, session]);

  const confirmDeleteFeed = (feedId: string, label: string) => {
    Alert.alert(
      t('profile_deleteFeedTitle'),
      t('profile_deleteFeedMessage', { label }),
      [
        { text: t('common_cancel'), style: 'cancel' },
        {
          text: t('common_delete'),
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
      Alert.alert(t('common_error'), e instanceof Error ? e.message : t('profile_signOutError'));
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
      Alert.alert(
        t('profile_marketingErrorTitle'),
        e instanceof Error ? e.message : t('profile_marketingError'),
      );
    } finally {
      setSavingMarketing(false);
    }
  };

  const onSelectLanguage = async (preference: LanguagePreference) => {
    try {
      await setLanguagePreference(preference);
    } catch {
      Alert.alert(t('profile_language'), t('profile_languageError'));
    }
  };

  const confirmDeleteAccount = () => {
    Alert.alert(
      t('profile_deleteAccountTitle'),
      t('profile_deleteAccountMessage'),
      [
        { text: t('common_cancel'), style: 'cancel' },
        {
          text: t('common_continue'),
          style: 'destructive',
          onPress: () => {
            Alert.alert(
              t('profile_finalConfirmTitle'),
              t('profile_finalConfirmMessage'),
              [
                { text: t('common_cancel'), style: 'cancel' },
                {
                  text: t('profile_deleteForever'),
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
      const appleAuthorizationCode = await getAppleAuthorizationCodeForAccountDeletion(accountUser);
      await deleteMyAccount({ appleAuthorizationCode });
      await cancelAllScheduledLocalNotifications();
      clearLocalUserData();
      clearUser();
      Alert.alert(t('profile_accountDeletedTitle'), t('profile_accountDeletedMessage'));
      router.replace('/(auth)/login');
    } catch (e) {
      Alert.alert(t('profile_deleteImpossible'), e instanceof Error ? e.message : t('common_unknownError'));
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
      Alert.alert(t('profile_avatarTitle'), e instanceof Error ? e.message : t('profile_avatarError'));
    } finally {
      setAvatarBusy(false);
    }
  };

  const confirmResetAvatar = () => {
    if (!accountUser?.id || !hasCustomAvatar) return;
    Alert.alert(
      t('profile_resetAvatarTitle'),
      t('profile_resetAvatarMessage'),
      [
        { text: t('common_cancel'), style: 'cancel' },
        {
          text: t('common_remove'),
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
        <Text style={styles.title}>{t('profile_title')}</Text>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>{t('profile_account')}</Text>
          {session ? (
            <View style={styles.accountRow}>
              <ProfileAvatar uri={account.avatarUrl} initials={account.initials} />
              <View style={styles.accountCopy}>
                <Text style={styles.accountName}>
                  {account.displayName ?? account.email ?? t('profile_defaultAccount')}
                </Text>
                {account.email ? <Text style={styles.email}>{account.email}</Text> : null}
                {account.providerLabel ? (
                  <Text style={styles.provider}>
                    {t('profile_connectedWith', { provider: account.providerLabel })}
                  </Text>
                ) : null}
              </View>
            </View>
          ) : (
            <Text style={styles.body}>
              {t('profile_loginHint')}
            </Text>
          )}

          {!session ? (
            <>
              <SocialAuthButtons />
              <Button
                title={t('profile_loginEmail')}
                variant="ghost"
                onPress={() => router.push('/(auth)/login')}
              />
              <Button
                title={t('profile_registerEmail')}
                variant="ghost"
                onPress={() => router.push('/(auth)/register')}
              />
            </>
          ) : (
            <View style={styles.avatarActions}>
              <Button
                title={
                  avatarBusy
                    ? t('profile_opening')
                    : hasAvatar
                      ? t('profile_editPhoto')
                      : t('profile_addPhoto')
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
                  <Text style={styles.resetAvatarText}>{t('profile_useConnectedPhoto')}</Text>
                </Pressable>
              ) : null}
              <Button
                title={signingOut ? t('profile_signingOut') : t('profile_signOut')}
                variant="ghost"
                disabled={signingOut}
                onPress={() => void handleSignOut()}
              />
            </View>
          )}
        </View>

        <View style={styles.card}>
          <View style={styles.settingsCopy}>
            <Text style={styles.cardTitle}>{t('profile_language')}</Text>
            <Text style={styles.settingsHint}>
              {languageSummary}
            </Text>
          </View>
          <View style={styles.segmentedControl} accessibilityRole="tablist">
            {(['auto', 'fr', 'en'] as LanguagePreference[]).map((preference) => {
              const selected = languagePreference === preference;
              const label =
                preference === 'auto' ? 'Auto' : preference === 'fr' ? 'FR' : 'EN';
              return (
                <Pressable
                  key={preference}
                  style={[styles.segmentButton, selected && styles.segmentButtonActive]}
                  onPress={() => void onSelectLanguage(preference)}
                  accessibilityRole="tab"
                  accessibilityState={{ selected }}>
                  <Text style={[styles.segmentText, selected && styles.segmentTextActive]}>
                    {label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        {session ? (
          <View style={styles.card}>
            <Pressable
              style={styles.complianceHeader}
              onPress={() => setComplianceOpen((prev) => !prev)}
              accessibilityRole="button"
              accessibilityLabel={t('profile_settingsA11y')}>
              <Text style={styles.cardTitle}>{t('profile_settings')}</Text>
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
                    <Text style={styles.settingsTitle}>{t('profile_marketing')}</Text>
                    <Text style={styles.settingsHint}>
                      {t('profile_marketingHint')}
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
                    <Text style={styles.link}>{t('profile_privacy')}</Text>
                  </Pressable>
                  <Pressable style={styles.legalLinkChip} onPress={() => router.push('/terms' as never)}>
                    <Text style={styles.link}>{t('profile_terms')}</Text>
                  </Pressable>
                </View>
                <Pressable
                  style={styles.settingsAction}
                  onPress={confirmDeleteAccount}
                  disabled={deletingAccount}>
                  <Text style={styles.linkDanger}>
                    {deletingAccount ? t('profile_deletingAccount') : t('profile_deleteAccount')}
                  </Text>
                </Pressable>
              </>
            ) : null}
          </View>
        ) : null}

        <Text style={styles.section}>{t('profile_feedsTitle', { count: feeds.length })}</Text>
        {feeds.length === 0 ? (
          <Text style={styles.empty}>{t('profile_noFeeds')}</Text>
        ) : (
          <View style={styles.list}>
            {feeds.map((feed, index) => {
              const style = getStyleById(feed.styleId);
              const styleLabel = style?.name ?? feed.styleId;
              const displayName = getFeedDisplayName(feed, feeds.length - index);
              const feedPlan = publishPlans[feed.id];
              const isScheduled = Boolean(
                feedPlan?.autoScheduledAt ||
                  Object.values(feedPlan?.schedules ?? {}).some((schedule) => schedule.scheduledAt),
              );
              return (
                <View key={feed.id} style={styles.row}>
                  <Pressable
                    style={styles.rowMain}
                    onPress={() => router.push(`/(tabs)/feed/${feed.id}`)}
                    onLongPress={() =>
                      setRenameTarget({ id: feed.id, name: feed.name ?? '' })
                    }
                    delayLongPress={400}
                    accessibilityHint={t('profile_longPressRename')}>
                    <View style={styles.rowTitleLine}>
                      <Text style={styles.rowTitle}>
                        {style?.emoji} {displayName}
                      </Text>
                      {isScheduled ? (
                        <View style={styles.plannedBadge}>
                          <Text style={styles.plannedBadgeText}>{t('profile_feedPlanned')}</Text>
                        </View>
                      ) : null}
                    </View>
                    <Text style={styles.rowMeta}>
                      {styleLabel} · {feed.photos.length}{' '}
                      {t(feed.photos.length > 1 ? 'common_photos' : 'common_photo')} ·{' '}
                      {new Date(feed.createdAt).toLocaleDateString(locale)}
                    </Text>
                  </Pressable>
                  <View style={styles.rowActions}>
                    <Pressable
                      style={styles.rowAction}
                      onPress={() => router.push(`/(tabs)/feed/${feed.id}`)}>
                      <Text style={styles.link}>{t('common_open')}</Text>
                    </Pressable>
                    <Pressable
                      style={styles.rowAction}
                      onPress={() =>
                        setRenameTarget({ id: feed.id, name: feed.name ?? '' })
                      }>
                      <Text style={styles.link}>{t('common_rename')}</Text>
                    </Pressable>
                    <Pressable
                      style={styles.rowAction}
                      onPress={() => router.push(`/(tabs)/feed/publish?id=${feed.id}`)}>
                      <Text style={styles.link}>
                        {isScheduled ? t('profile_feedPlanning') : t('profile_feedPlan')}
                      </Text>
                    </Pressable>
                    <Pressable
                      style={styles.rowAction}
                      onPress={() => router.push(`/(tabs)/styles?feedId=${feed.id}`)}>
                      <Text style={styles.link}>{t('common_style')}</Text>
                    </Pressable>
                    <Pressable
                      style={styles.rowAction}
                      onPress={() => confirmDeleteFeed(feed.id, displayName)}>
                      <Text style={styles.linkDanger}>{t('common_delete')}</Text>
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
  rowTitleLine: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
  },
  rowTitle: {
    flexShrink: 1,
    fontFamily: 'DMSans_600SemiBold',
    fontSize: 15,
    color: theme.text.primary,
  },
  plannedBadge: {
    minHeight: 24,
    justifyContent: 'center',
    borderRadius: 999,
    paddingHorizontal: 8,
    backgroundColor: 'rgba(50, 185, 110, 0.16)',
    borderWidth: 1,
    borderColor: theme.success,
  },
  plannedBadgeText: {
    fontFamily: 'DMSans_600SemiBold',
    fontSize: 11,
    color: theme.success,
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
  segmentedControl: {
    minHeight: 44,
    flexDirection: 'row',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: theme.border,
    backgroundColor: theme.bg.elevated,
    padding: 3,
    gap: 3,
  },
  segmentButton: {
    flex: 1,
    minHeight: 36,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 9,
  },
  segmentButtonActive: {
    backgroundColor: theme.accent.primary,
  },
  segmentText: {
    fontFamily: 'DMSans_600SemiBold',
    fontSize: 13,
    color: theme.text.secondary,
  },
  segmentTextActive: {
    color: theme.bg.primary,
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
