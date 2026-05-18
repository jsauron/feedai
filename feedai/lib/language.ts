import AsyncStorage from '@react-native-async-storage/async-storage';
import { useCallback, useEffect } from 'react';
import { create } from 'zustand';

export type AppLanguage = 'fr' | 'en';
export type LanguagePreference = 'auto' | AppLanguage;

type Primitive = string | number | boolean;
type TranslationParams = Record<string, Primitive>;

const LANGUAGE_STORAGE_KEY = 'feedai.languagePreference';
const FRENCH_REGIONS = new Set(['FR', 'BE', 'CH', 'LU', 'MC', 'CA']);

function readDeviceLocale(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().locale || 'en';
  } catch {
    return 'en';
  }
}

export function getDeviceLanguage(): AppLanguage {
  const locale = readDeviceLocale();
  const [language, region] = locale.replace('_', '-').split('-');
  if (language?.toLowerCase() === 'fr') return 'fr';
  if (language?.toLowerCase() === 'en') return 'en';
  if (region && FRENCH_REGIONS.has(region.toUpperCase())) return 'fr';
  return 'en';
}

export function resolveLanguage(preference: LanguagePreference): AppLanguage {
  return preference === 'auto' ? getDeviceLanguage() : preference;
}

export async function getLanguagePreference(): Promise<LanguagePreference> {
  const stored = await AsyncStorage.getItem(LANGUAGE_STORAGE_KEY);
  if (stored === 'fr' || stored === 'en' || stored === 'auto') return stored;
  return 'auto';
}

export async function saveLanguagePreference(preference: LanguagePreference): Promise<void> {
  await AsyncStorage.setItem(LANGUAGE_STORAGE_KEY, preference);
}

export function getLanguagePreferenceLabel(preference: LanguagePreference): string {
  if (preference === 'fr') return 'Français';
  if (preference === 'en') return 'English';
  return resolveLanguage('auto') === 'fr' ? 'Auto · Français' : 'Auto · English';
}

type LanguageState = {
  hydrated: boolean;
  preference: LanguagePreference;
  language: AppLanguage;
  load: () => Promise<void>;
  setPreference: (preference: LanguagePreference) => Promise<void>;
};

export const useLanguageStore = create<LanguageState>((set) => ({
  hydrated: false,
  preference: 'auto',
  language: getDeviceLanguage(),
  load: async () => {
    const preference = await getLanguagePreference();
    set({ hydrated: true, preference, language: resolveLanguage(preference) });
  },
  setPreference: async (preference) => {
    set({ preference, language: resolveLanguage(preference) });
    await saveLanguagePreference(preference);
  },
}));

const fr = {
  common_ok: 'OK',
  common_cancel: 'Annuler',
  common_retry: 'Réessayer',
  common_delete: 'Supprimer',
  common_remove: 'Retirer',
  common_continue: 'Continuer',
  common_open: 'Ouvrir',
  common_rename: 'Renommer',
  common_style: 'Style',
  common_photo: 'photo',
  common_photos: 'photos',
  common_loading: 'Chargement…',
  common_error: 'Erreur',
  common_unknownError: 'Erreur inconnue',
  common_unavailable: 'Indisponible',
  common_save: 'Enregistrer',
  common_copied: 'Copié',
  common_done: 'Terminé',
  common_back: 'Retour',
  common_close: 'Fermer',
  common_skip: 'Passer',
  common_regenerate: 'Regénérer',

  tabs_import: 'Importer',
  tabs_styles: 'Styles',
  tabs_profile: 'Profil',

  home_kicker: 'FeedAI Studio',
  home_title: 'Ton feed, en harmonie',
  home_stepImport: 'Importer',
  home_stepStyle: 'Style',
  home_stepFeed: 'Feed',
  home_lastFeedReady:
    'Ton dernier feed est prêt. Ouvre-le pour éditer l’ordre, créer des carrousels et préparer la publication.',
  home_empty:
    'Importe des photos, choisis un style, puis lance l’analyse IA. Utilise les onglets Importer et Styles en bas de l’écran.',
  home_openFeed: 'Ouvrir ce feed',
  home_reapplyStyle: 'Ré-appliquer un style',
  home_newFeed: 'Nouveau feed',
  home_start: 'Commencer',

  import_title: 'Importer',
  import_subtitle:
    'Choisis tes photos depuis la galerie. FeedAI Studio les prépare avant l’analyse.',
  import_disabledTitle: 'Import désactivé',
  import_disabledMessage: 'L’import est temporairement indisponible.',
  import_noPhotoTitle: 'Aucune photo',
  import_noPhotoMessage: 'Ajoute au moins une image avant de continuer.',
  import_clearTitle: 'Vider la grille ?',
  import_clearMessage:
    'Les photos seront retirées de la sélection FeedAI Studio (elles restent dans ta galerie).',
  import_clearConfirm: 'Vider',
  import_clearButton: 'Vider la grille',
  import_chooseStyle: 'Choisir un style',
  import_chooseStyleCount: 'Choisir un style ({count})',
  import_pickerLimitTitle: 'Limite atteinte',
  import_pickerLimitMessage: 'Maximum {count} photos par session.',
  import_pickerDeniedTitle: 'Accès refusé',
  import_pickerDeniedMessage: 'Autorise l’accès à la photothèque dans Réglages.',
  import_pickerError: 'Impossible de traiter certaines photos.',
  import_pickerPreparing: 'Préparation des photos',
  import_pickerProgress: 'Photo {current} / {total}',
  import_pickerCompressing: 'Compression et enregistrement…',
  import_pickerChoose: 'Choisir depuis la galerie',
  import_pickerLimitHint: 'Jusqu’à {count} images · sélection multiple',
  import_pickerAddMore: '+ Ajouter depuis la galerie',
  import_pickerRemoveHint: 'Appui long sur une photo pour la retirer',
  import_pickerCount: '{count} / {limit} photos',

  styles_title: 'Style visuel',
  styles_reapplyTitle: 'Ré-appliquer un style',
  styles_subtitle:
    'Un preset = retouche, scoring et ambiance. Ajuste seulement l’intensité si tu veux un rendu plus discret ou plus marqué.',
  styles_reapplySubtitle:
    '{count} photo{plural} — choisis un preset et ajuste l’intensité avant de relancer le style.',
  styles_feedMissingTitle: 'Feed introuvable',
  styles_feedMissingMessage: 'Ce feed n’existe plus sur cet appareil.',
  styles_missingPhotosTitle: 'Photos manquantes',
  styles_missingPhotosMessage: 'Importe des photos avant de choisir un style.',
  styles_recommendationLabel: 'Suggestion FeedAI Studio',
  styles_recommendationHint:
    'Basé sur les photos de ce feed. Tu peux évidemment choisir un autre rendu.',
  styles_panelHint:
    'Le style reste cohérent sur tout le feed, avec une adaptation photo par photo (lumière / contraste) pour chaque post.',
  styles_generate: 'Générer mon feed ({count} photo{plural})',
  styles_reapplyButton: 'Ré-appliquer « {style} »',

  analyze_initial: 'Analyse de tes photos…',
  analyze_warningsTitle: '{count} photo(s) ignorée(s)',
  analyze_warningsMore: '… et {count} autre(s).',
  analyze_feedMissing: 'Feed introuvable.',
  analyze_noNewPhoto: 'Aucune nouvelle photo sélectionnée.',
  analyze_noPhoto: 'Aucune photo à analyser.',
  analyze_aiDisabled: 'Analyse IA temporairement désactivée. Réessaie plus tard.',
  analyze_newPhotos: 'Analyse des nouvelles photos…',
  analyze_reanalyze: 'Ré-analyse du feed (style + carrousels)…',
  analyze_finalizing: 'Finalisation…',
  analyze_cancelled: 'Analyse annulée.',
  analyze_addTitle: 'Ajout au feed',
  analyze_reapplyTitle: 'Ré-application du style',
  analyze_createTitle: 'Création de ton feed',
  analyze_newPhotosMode: 'Nouvelles photos',
  analyze_reanalyzeMode: 'Ré-analyse IA',

  progress_remaining: '~{value} restantes',
  progress_failed: 'Échec de la connexion au serveur',
  progress_batch: 'Lot {batch}/{total} · {done}/{photos} photos envoyées et analysées',
  progress_saving: 'Enregistrement {current}/{total}',
  progress_hint:
    'L’analyse peut prendre plusieurs minutes selon le nombre de photos et la connexion.',
  pipeline_step0: 'Analyse IA et classement visuel…',
  pipeline_step1: 'Sélection des meilleures…',
  pipeline_step2: 'Retouche lumière & couleurs…',
  pipeline_step3: 'Structure du feed (carrousels & rythme)…',
  pipeline_step4: 'Finalisation…',

  profile_title: 'Profil',
  profile_account: 'Mon compte',
  profile_defaultAccount: 'Compte FeedAI Studio',
  profile_connectedWith: 'Connecté avec {provider}',
  profile_loginHint: 'Connecte-toi pour retrouver tes feeds sur tes appareils.',
  profile_loginEmail: 'Connexion email',
  profile_registerEmail: 'Créer un compte email',
  profile_opening: 'Ouverture…',
  profile_editPhoto: 'Modifier la photo',
  profile_addPhoto: 'Ajouter une photo',
  profile_useConnectedPhoto: 'Utiliser la photo du compte connecté',
  profile_signOut: 'Se déconnecter',
  profile_signingOut: 'Déconnexion…',
  profile_language: 'Langue',
  profile_languageHint: 'Suit le téléphone par défaut.',
  profile_settings: 'Paramètres & conformité',
  profile_settingsA11y: 'Afficher ou masquer paramètres et conformité',
  profile_marketing: 'Emails marketing',
  profile_marketingHint:
    'Nouveautés, conseils et offres FeedAI Studio (optionnel, désactivable à tout moment).',
  profile_privacy: 'Politique de confidentialité',
  profile_terms: 'Conditions d’utilisation',
  profile_deleteAccount: 'Supprimer mon compte',
  profile_deletingAccount: 'Suppression en cours…',
  profile_feedsTitle: 'Mes feeds ({count})',
  profile_noFeeds: 'Aucun feed. Lance une création depuis l’onglet Importer.',
  profile_open: 'Ouvrir',
  profile_deleteFeedTitle: 'Supprimer ce feed ?',
  profile_deleteFeedMessage:
    '{label} sera effacé de l’app (photos locales conservées sur l’appareil).',
  profile_signOutError: 'Déconnexion impossible.',
  profile_marketingErrorTitle: 'Consentement marketing',
  profile_marketingError: 'Mise à jour impossible.',
  profile_languageError: 'Impossible d’enregistrer la préférence.',
  profile_deleteAccountTitle: 'Supprimer mon compte ?',
  profile_deleteAccountMessage:
    'Cette action est définitive : suppression de ton compte et de tes données FeedAI Studio.',
  profile_finalConfirmTitle: 'Confirmation finale',
  profile_finalConfirmMessage: 'Confirmer la suppression définitive du compte ?',
  profile_deleteForever: 'Supprimer définitivement',
  profile_accountDeletedTitle: 'Compte supprimé',
  profile_accountDeletedMessage: 'Ton compte et tes données associées ont été supprimés.',
  profile_deleteImpossible: 'Suppression impossible',
  profile_avatarTitle: 'Photo de profil',
  profile_avatarError: 'Impossible de modifier la photo.',
  profile_resetAvatarTitle: 'Revenir à la photo du compte ?',
  profile_resetAvatarMessage:
    'La photo choisie dans FeedAI Studio sera retirée. La photo liée à ton compte sera à nouveau affichée si disponible.',
  profile_longPressRename: 'Appui long pour renommer',

  auth_login: 'Connexion',
  auth_register: 'Créer un compte',
  auth_switchToRegister: 'Pas encore de compte ? S’inscrire',
  auth_switchToLogin: 'Déjà un compte ? Connexion',
  auth_consentTitle: 'Consentement requis',
  auth_consentMessage:
    'Pour continuer, accepte les Conditions d’utilisation et la Politique de confidentialité.',
  auth_invalidFieldsTitle: 'Champs invalides',
  auth_invalidFields: 'Email requis et mot de passe d’au moins 6 caractères.',
  auth_unavailableTitle: 'Connexion indisponible',
  auth_unavailableMessage: 'La connexion est temporairement indisponible. Réessaie dans un instant.',
  auth_accountCreated: 'Compte créé',
  auth_checkEmail: 'Vérifie ta boîte mail si la confirmation est activée.',
  auth_secureReady: 'Connexion sécurisée avec Google, Apple ou email.',
  auth_securePreparing: 'Connexion sécurisée en cours de préparation.',
  auth_termsConsent: 'J’accepte les Conditions d’utilisation (obligatoire).',
  auth_privacyConsent: 'J’accepte la Politique de confidentialité (obligatoire).',
  auth_marketingConsent: 'J’accepte de recevoir des conseils et offres FeedAI Studio (optionnel).',
  auth_readTerms: 'Lire les Conditions',
  auth_readPrivacy: 'Lire la Politique de confidentialité',
  auth_termsShort: 'Conditions',
  auth_privacyShort: 'Confidentialité',
  auth_email: 'Email',
  auth_password: 'Mot de passe',
  auth_submitLogin: 'Se connecter',
  auth_submitRegister: 'Créer mon compte',
  auth_processing: 'Connexion…',
  auth_continueGoogle: 'Continuer avec Google',
  auth_continueApple: 'Continuer avec Apple',
  auth_socialUnavailable: 'La connexion Google et Apple est temporairement indisponible.',
  auth_socialFootnote:
    'Connexion sécurisée. En continuant, tu acceptes les Conditions d’utilisation et la Politique de confidentialité.',

  welcome_slide1Title: 'Un feed harmonieux',
  welcome_slide1Body:
    'Transforme une galerie désorganisée en grille Instagram cohérente, premium et lisible en un geste.',
  welcome_slide2Title: 'IA, sans dénaturer',
  welcome_slide2Body:
    'Sélection intelligente des meilleures photos et color grading — uniquement lumière, couleurs et ambiance.',
  welcome_slide3Title: 'Ton feed prêt en quelques minutes',
  welcome_slide3Body:
    'Importe jusqu’à 50 photos, choisis un style parmi 9 presets, ajuste et exporte en haute résolution.',
  welcome_tagline: 'Ton feed Instagram, stylisé',
  welcome_next: 'Suivant',
  welcome_createAccount: 'Créer mon compte',
  welcome_login: 'Déjà un compte ? Connexion',

  feed_defaultName: 'Mon feed',
  feed_missingTitle: 'Feed introuvable',
  feed_backHome: 'Retour à l’accueil',
  feed_addedTitle: 'Photos ajoutées',
  feed_addedMessage:
    '{count} photo{plural} intégrée{plural} au feed. La grille a été recalculée.',
  feed_swapTitle: 'Échanger deux photos',
  feed_swapMessage: 'Choisis la première photo à déplacer, puis la seconde.',
  feed_carouselTitle: 'Carrousel',
  feed_authorizationTitle: 'Autorisation',
  feed_authorizedTitle: 'Photo autorisée',
  feed_authorizedMessage: 'Elle a été ajoutée en fin de grille.',
  feed_offGridTitle: 'Hors grille',
  feed_offGridSplitFirst:
    'Scinde d’abord ce carrousel, puis glisse chaque photo vers la zone hors grille.',
  feed_deletePhotoTitle: 'Suppression',
  feed_captionsTitle: 'Légendes',
  feed_allCaptionsCachedMessage:
    'Toutes les publications ont déjà des légendes en cache.',
  feed_batchCaptionSuccess:
    '{count} photo{plural} mise{plural} à jour.{tagNote} Ouvre une publication pour copier.',
  feed_hashtagsIncluded: ' Hashtags ({mode}) inclus.',
  feed_batchCaptionInterrupted: 'Génération batch interrompue.',
  feed_deleteFeedTitle: 'Supprimer ce feed ?',
  feed_deleteFeedMessage:
    'Tu pourras en créer un nouveau depuis Importer. Cette action est irréversible.',
  feed_rename: 'Renommer',
  feed_styleApplied: 'Style appliqué',
  feed_reapplyAdjust: 'Ré-appliquer ou ajuster',
  feed_hint:
    'Grille 4:5 Instagram · carrousels rafale / GPS · disposition éditoriale · {summary}',
  feed_uniquePosts: 'posts uniques',
  feed_gridHintPickFirst: 'Échange : choisis la 1ʳᵉ photo à déplacer.',
  feed_gridHintPickSecond: 'Échange : choisis la 2ᵉ photo (emplacement cible).',
  feed_gridHintDefault:
    'Maintiens puis glisse pour déplacer. Un espace surligné indique l’insertion, + indique l’ajout en carrousel, et la zone “Hors grille” retire une photo du feed.',
  feed_cancelSwap: 'Annuler l’échange',
  feed_insightsSuffix: '— analyse détaillée sur chaque photo.',
  feed_publicationWord: 'publication{plural}',
  feed_carouselWord: 'carrousel{plural}',
  feed_excludedTail: '{count} exclue{plural} en fin de grille',
  feed_captionInstagram: 'Légendes Instagram',
  feed_captionVoice: 'Voix',
  feed_captionFormat: 'Format',
  feed_captionHashtags: 'Hashtags',
  feed_hashtagNone: 'Aucun',
  feed_hashtagDiscreet: 'Discrets',
  feed_hashtagDiscovery: 'Découverte',
  feed_generating: 'Génération… {progress}',
  feed_generateMissingCaptions: 'Générer les légendes manquantes ({count})',
  feed_allCaptionsCached: 'Toutes les légendes sont en cache',
  feed_addPhotos: 'Ajouter des photos',
  feed_limitReached: 'Limite atteinte ({count} photos)',
  feed_publishPlan: 'Planifier mes publications Instagram',
  feed_export: 'Exporter',
  feed_deleteFeedButton: 'Supprimer ce feed',
  feed_splitTitle: 'Scinder ce carrousel ?',
  feed_splitBody: 'Le carrousel sera séparé en publications A | B | C.',
  feed_splitButton: 'Scinder le carrousel',
  feed_slotCarousel: 'Carrousel · {count} photos',
  feed_slotPublication: 'Publication {index}',
  feed_excludedSlot: 'Photo exclue · style appliqué',
  feed_variant: 'Variante {index}',
  feed_variantEditorial: 'Éditorial',
  feed_variantVariety: 'Variété',
  feed_variantChrono: 'Chrono',
  feed_swapModalTitle: 'Échanger la position',
  feed_swapModalBody:
    'Choisis la photo avec laquelle permuter (position actuelle mise en évidence).',
  feed_renameModalTitle: 'Renommer le feed',
  feed_renamePlaceholder: 'Ex. Vacances Lisbonne',
  feed_offGridApplied: 'Hors grille · style appliqué',
  feed_offGridCount:
    '{count} photo{plural} exclue{plural} — maintenir puis glisser vers la grille (carrousel ou emplacement), ou « Autoriser ».',
  feed_offGridEmpty:
    'Aucune photo exclue. Glisse une photo de la grille dans cette zone pour la sortir du feed.',
  feed_releaseToExclude: 'Relâcher pour exclure',
  feed_excluded: 'Exclue',
  feed_authorizeInFeed: 'Autoriser dans le feed',
  feed_photoDetailA11y: 'Ouvre le détail de la photo',
  feed_authorizeA11y: 'Autoriser cette photo dans le feed',
  feed_splitCarouselA11y: 'Scinder le carrousel {index}',
  feed_shortTapDetailHint:
    'Appui court pour le détail. Maintenir pour déplacer ou fusionner en carrousel.',
  feed_tapDetailHint: 'Appui pour le détail',
  feed_addToCarousel: 'Ajouter à la fin du carrousel',
  feed_createCarouselHere: 'Créer un carrousel ici',
  feed_dropHere: 'Déposer ici',
  feed_insertion: 'Insertion',
  caption_category_ambiance: 'Ambiance',
  caption_category_minimal: 'Minimal',
  caption_category_poetic: 'Poétique',
  caption_category_decale: 'Décalé',
  caption_category_travel: 'Voyage',
  caption_category_intimate: 'Intime',
  caption_tone_short: 'Courte',
  caption_tone_mood: 'Mood',
  caption_tone_story: 'Story',

  add_title: 'Ajouter au feed',
  add_notFound: 'Feed introuvable',
  add_limitTitle: 'Limite atteinte',
  add_limitBody:
    'Ce feed contient déjà {current} photos (maximum {max}). Supprime une photo ou crée un nouveau feed.',
  add_backFeed: 'Retour au feed',
  add_noPhotoTitle: 'Aucune photo',
  add_noPhotoMessage: 'Ajoute au moins une image depuis la galerie.',
  add_header:
    '{current} photo{plural} déjà dans le feed · jusqu’à {remaining} de plus. Seules les nouvelles images seront analysées et retouchées.',
  add_launching: 'Lancement de l’analyse…',
  add_analyze: 'Analyser {count} photo{plural}',
  add_choosePhotos: 'Choisir des photos',
  add_pickerImporting: 'Import depuis la galerie…',
  add_pickerLimitMessage:
    'Tu peux ajouter au maximum {count} photo(s) pour ce feed.',
  add_pickerCount: '{current} / {max} nouvelle{plural} photo{maxPlural}',

  export_noFeed: 'Aucun feed à exporter',
  export_noVariant: 'Aucune variante',
  export_impossible: 'Export impossible.',
  export_summary:
    '{count} photo(s) — format portrait 4:5 (1080×1350) pour Instagram · variante {variant}.',
  export_watermarkLabel: 'Watermark FeedAI Studio',
  export_watermarkHint: 'Ajoute le préfixe « feedai- » aux fichiers du ZIP exporté.',
  export_zip: 'Exporter tout (ZIP)',
  export_copyOrder: 'Copier l’ordre de publication',
  export_orderCopied: 'Ordre copié dans le presse-papiers.',
  export_saveAll: 'Enregistrer toutes dans la galerie',
  export_savedAll: '{count} photo(s) enregistrée(s).',
  export_individualPhotos: 'Photos individuelles',
  export_photoTitle: 'Photo {index}',
  export_score: 'Score {score}',
  export_openInstagram: 'Ouvrir dans Instagram',
  export_gallery: 'Galerie',
  export_photoSaved: 'Photo enregistrée.',

  viewer_deleteTitle: 'Supprimer cette photo ?',
  viewer_deleteMessage:
    'Elle sera retirée du feed (toutes les variantes). Cette action est irréversible.',
  viewer_copiedCaption: 'Légende copiée dans le presse-papiers.',
  viewer_copiedCaptionHashtags: 'Légende et hashtags copiés.',
  viewer_headerPhoto: 'Photo',
  viewer_headerPhotoCount: 'Photo {index} / {total}',
  viewer_save: 'Enregistrer',
  viewer_originalGallery: 'Original galerie',
  viewer_holdOriginal: 'Maintenir pour voir l’original',
  viewer_reload: '↻ Regénérer',
  viewer_carouselCaptionHint:
    'Une légende pour tout le carrousel — basée sur la 1ʳᵉ photo.',
  viewer_noCompareHint:
    'Avant/après indisponible sur ce feed — relance une analyse complète depuis Importer.',
  viewer_hashtagTitle: 'Hashtags (optionnel)',
  viewer_hashtagHint: 'Tags niche pour la découverte — pas un boost garanti.',
  viewer_copyCaption: 'Copier la légende',
  viewer_copyCaptionHashtags: 'Copier légende + hashtags',
  viewer_deleteFromFeed: 'Supprimer du feed',
  viewer_hashtagError: 'Impossible de suggérer des hashtags.',
  viewer_captionError: 'Impossible de générer les légendes.',

  analysis_title: 'Analyse & publication',
  analysis_overallScore: 'Score global',
  analysis_sharpness: 'Netteté',
  analysis_exposure: 'Exposition',
  analysis_composition: 'Composition',
  analysis_aesthetic: 'Esthétique',
  analysis_naturalness: 'Naturel',
  analysis_rejected: 'Sous le seuil feed',
  analysis_selected: 'Retenue',
  analysis_style: 'Style · ',
  analysis_publication: 'Publication · ',
  analysis_organization: 'Organisation · ',
  analysis_dimensions: 'Dimensions · ',
  category_portrait: 'Portrait',
  category_selfie: 'Selfie',
  category_animal: 'Animal',
  category_landscape: 'Paysage',
  category_lifestyle: 'Lifestyle',
  category_sport: 'Sport',
  category_detail: 'Détail',

  grade_intensity: 'Intensité de la retouche',
  grade_light: 'Léger',
  grade_strong: 'Fort',
  grade_unavailable: 'Aperçu indisponible pour le moment.',
  grade_holdOriginal: 'Maintenir pour original',
  grade_holdCompare: 'Retouche FeedAI Studio · maintenir = aperçu rapide',
  grade_loadingPreview: 'Calcul de l’aperçu…',
  grade_captionOriginal: 'Maintenir la photo pour voir l’original',
  grade_captionPreparing: 'Préparation de l’aperçu…',
  grade_captionUnavailable: 'L’aperçu est indisponible pour le moment.',
  grade_noPreview: 'Importe des photos pour voir l’aperçu avant / après.',

  legal_termsTitle: 'Conditions d’utilisation',
  legal_privacyTitle: 'Politique de confidentialité',
  legal_updated: 'Mise à jour : mai 2026',
  legal_privacyDataTitle: 'Données collectées',
  legal_privacyDataBody:
    'FeedAI Studio peut traiter : email, nom éventuel, avatar, photos importées, analyses IA, feeds générés, préférences de style/publication et consentement marketing.',
  legal_privacyPurposeTitle: 'Finalités',
  legal_privacyPurposeBody:
    'Ces données servent à fournir l’analyse IA, sauvegarder tes projets, améliorer la stabilité du service et envoyer des emails uniquement si tu as donné un consentement explicite.',
  legal_privacyStorageTitle: 'Stockage',
  legal_privacyStorageBody:
    'Les données sont stockées de façon sécurisée. Certaines analyses peuvent utiliser des services partenaires strictement pour exécuter les fonctionnalités demandées.',
  legal_privacyRetentionTitle: 'Durée de conservation',
  legal_privacyRetentionBody:
    'Les données sont conservées tant que le compte est actif, puis supprimées ou anonymisées selon les obligations légales applicables.',
  legal_privacyRightsTitle: 'Tes droits (RGPD)',
  legal_privacyRightsBody:
    'Tu peux demander l’accès, la rectification, la suppression, l’opposition, et retirer ton consentement marketing à tout moment depuis l’app.',
  legal_privacyContactTitle: 'Contact',
  legal_privacyContactBody: 'Pour toute demande RGPD ou support : support@feedai.app',
  legal_openTerms: 'Ouvrir les Conditions d’utilisation',
  legal_termsServiceTitle: 'Objet du service',
  legal_termsServiceBody:
    'FeedAI Studio aide à organiser un feed Instagram harmonieux (import, analyse, suggestions, légendes, planning). FeedAI Studio ne publie pas automatiquement sur Instagram.',
  legal_termsAccountTitle: 'Compte utilisateur',
  legal_termsAccountBody:
    'La connexion est requise pour utiliser et sauvegarder les fonctionnalités. Tu es responsable de la confidentialité de ton accès.',
  legal_termsUsageTitle: 'Usage autorisé',
  legal_termsUsageBody:
    'Tu garantis disposer des droits nécessaires sur les photos importées. Tu t’engages à ne pas utiliser le service pour du contenu illégal.',
  legal_termsAvailabilityTitle: 'Disponibilité',
  legal_termsAvailabilityBody:
    'Le service peut évoluer, être interrompu ou limité temporairement pour maintenance, sécurité ou amélioration.',
  legal_termsDeleteTitle: 'Suppression de compte',
  legal_termsDeleteBody:
    'Tu peux supprimer ton compte directement dans l’app (Profil > Paramètres > Supprimer mon compte).',
  legal_termsContactBody: 'Questions légales ou support : support@feedai.app',
  legal_openPrivacy: 'Voir la politique de confidentialité',
  notFound_title: 'Introuvable',
  notFound_message: 'Cette page n’existe pas.',
  splash_preparing: 'Préparation de ton studio photo',

  publish_intro:
    'FeedAI Studio planifie automatiquement tes publications au meilleur rythme. Tu peux ajuster chaque créneau à tout moment.',
  publish_remindersTitle: 'Rappels de publication',
  publish_remindersHint:
    'Active ou coupe les notifications locales (1 h avant + à l’heure exacte) pour ce feed.',
  publish_previewLabel: 'Aperçu notification {state}',
  publish_disabledState: '(désactivée)',
  publish_previewInHour: 'FeedAI Studio - Publication {index} ({kind}) dans 1 h',
  publish_previewScheduled: 'Prévu à {time}. Prépare ta légende et tes visuels.',
  publish_previewNow: 'FeedAI Studio - C’est l’heure - publication {index}',
  publish_previewNowBody: '{kind} - publie maintenant sur Instagram ({time}).',
  publish_photoKind: 'Photo',
  publish_carouselKind: 'Carrousel',
  publish_notificationsDisabled: 'Notifications désactivées',
  publish_tapAuthorize: 'Appuyer pour autoriser',
  publish_openSystemSettings: 'Ouvrir les Réglages système',
  publish_remindersUnavailable:
    'Les rappels de publication sont temporairement indisponibles.',
  publish_autoRunning: 'Optimisation du calendrier…',
  publish_autoError: 'Calendrier auto — échec',
  publish_autoTitle: 'Calendrier automatique',
  publish_autoRunningBody: 'Calcul des meilleurs créneaux (plan, audience, Insights)…',
  publish_autoErrorBody:
    'Le recalcul automatique a échoué. Utilise « Recalculer le calendrier » ci-dessous.',
  publish_lastOptimization: 'Dernière optimisation : {time} · {plan} · {audience}',
  publish_planAudience: 'Plan {plan} · audience {audience}',
  publish_manualMuted: '{count} créneau(x) personnalisé(s) — non modifiés par l’auto',
  publish_progress: 'Progression',
  publish_publicationCount: '{done} / {total} publication(s)',
  publish_cadenceTitle: 'Rythme de publication',
  publish_cadenceHint:
    'Le calendrier se met à jour tout seul quand tu changes de plan ou d’heures Insights. Les créneaux que tu modifies restent inchangés.',
  publish_recommended: 'Recommandé',
  publish_estimate: '~{weeks} sem. pour {count} publication(s) restante(s)',
  publish_recalculate: 'Recalculer tout le calendrier',
  publish_openCarousel: 'Ouvrir le carrousel {index} dans Instagram ({count} photos)',
  publish_openPublication: 'Ouvrir la publication {index} dans Instagram',
  publish_allDone: 'Toutes les publications sont cochées — bravo.',
  publish_howTo: 'Comment faire',
  publish_guide1:
    'FeedAI Studio génère un calendrier optimal (plan + audience + Insights). Tu peux modifier chaque créneau.',
  publish_guide2:
    '« Ouvrir dans Instagram » copie la légende puis ouvre la feuille de partage.',
  publish_guide3: 'Coche chaque publication une fois qu’elle est en ligne.',
  publish_guide4:
    'Rappels optionnels : {hours} h avant + à l’heure exacte quand le toggle est activé.',
  publish_calendarTitle: 'Calendrier publications',
  publish_rowTitleCarousel: 'Carrousel {index}',
  publish_rowTitlePublication: 'Publication {index}',
  publish_manualBadge: 'Perso',
  publish_posted: 'Publiée sur Instagram',
  publish_toPublish: 'À publier',
  publish_publicationAt: 'Publication : {time}',
  publish_pushBefore: 'Push {hours} h avant : {time}',
  publish_pushAtTime: 'Push à l’heure : {time}',
  publish_pushBeforeUnscheduled: 'Push {hours} h avant : non planifié',
  publish_pushAtTimeUnscheduled: 'Push à l’heure : non planifié',
  publish_pushDisabled: 'Rappels push : désactivés via le toggle.',
  publish_notificationsNotScheduled:
    'Notifications non planifiées — autorise-les dans Réglages.',
  publish_slotNotAutoModified:
    'Ce créneau ne sera plus modifié par le recalcul auto.',
  publish_postedShort: 'Publiée',
  publish_scheduledShort: 'Planifiée',
  publish_edit: 'Modifier',
  publish_editA11y: 'Modifier l’horaire de publication {index}',
  publish_pickerHint:
    'Ajuste l’heure de publication — ce créneau sera marqué comme personnalisé (hors recalcul auto).',
  publish_saveSlot: 'Enregistrer ce créneau',
  publish_noFeed: 'Aucun feed',
  publish_actionImpossible: 'Action impossible.',
  publish_optimizedTitle: 'Calendrier optimisé',
  publish_optimizedBody:
    '{count} publication(s) planifiée(s) · {plan} · {audience}{manualNote}',
  publish_manualNote: ' · {count} créneau(x) personnalisé(s) conservé(s)',
  publish_launchTitle: 'Plan Lancement',
  publish_launchBody:
    'Rythme dense (jusqu’à 5 posts / semaine). Le calendrier sera recalculé automatiquement.',
  publish_notificationsUnavailableTitle: 'Rappels indisponibles',
  publish_notificationsUnavailableBody:
    'Les notifications sont temporairement désactivées.',
  publish_notificationsBlockedSettings:
    'Les notifications sont bloquées au niveau système. Ouvrir Réglages ?',
  publish_openSettings: 'Ouvrir Réglages',
  publish_customSlotTitle: 'Créneau personnalisé',

  insights_title: 'Heures Instagram Insights',
  insights_custom: 'Créneaux personnalisés',
  insights_recommendedHours: 'Meilleures heures recommandées',
  insights_edit: 'Modifier les heures',
  insights_hint:
    'Heures préremplies selon les créneaux types pour {audience} (fuseau {timezone}). Ajuste-les si tes Insights Instagram diffèrent. {tzNote}',
  insights_tzConverted:
    'FeedAI Studio les convertit automatiquement en {deviceTzLabel} ({deviceTz}) pour tes rappels.',
  insights_tzSame: 'Tes rappels utilisent le même fuseau ({deviceTzLabel}).',
  insights_audienceCountry: 'Audience Insights (pays)',
  insights_clear: 'Réinitialiser aux heures recommandées',
} as const;

const en: Record<keyof typeof fr, string> = {
  common_ok: 'OK',
  common_cancel: 'Cancel',
  common_retry: 'Try again',
  common_delete: 'Delete',
  common_remove: 'Remove',
  common_continue: 'Continue',
  common_open: 'Open',
  common_rename: 'Rename',
  common_style: 'Style',
  common_photo: 'photo',
  common_photos: 'photos',
  common_loading: 'Loading…',
  common_error: 'Error',
  common_unknownError: 'Unknown error',
  common_unavailable: 'Unavailable',
  common_save: 'Save',
  common_copied: 'Copied',
  common_done: 'Done',
  common_back: 'Back',
  common_close: 'Close',
  common_skip: 'Skip',
  common_regenerate: 'Regenerate',

  tabs_import: 'Import',
  tabs_styles: 'Styles',
  tabs_profile: 'Profile',

  home_kicker: 'FeedAI Studio',
  home_title: 'Your feed, in harmony',
  home_stepImport: 'Import',
  home_stepStyle: 'Style',
  home_stepFeed: 'Feed',
  home_lastFeedReady:
    'Your latest feed is ready. Open it to edit the order, create carousels, and prepare publishing.',
  home_empty:
    'Import photos, choose a style, then start the AI analysis. Use the Import and Styles tabs at the bottom.',
  home_openFeed: 'Open this feed',
  home_reapplyStyle: 'Reapply a style',
  home_newFeed: 'New feed',
  home_start: 'Start',

  import_title: 'Import',
  import_subtitle: 'Choose photos from your gallery. FeedAI Studio prepares them before analysis.',
  import_disabledTitle: 'Import disabled',
  import_disabledMessage: 'Photo import is temporarily unavailable.',
  import_noPhotoTitle: 'No photo',
  import_noPhotoMessage: 'Add at least one image before continuing.',
  import_clearTitle: 'Clear the grid?',
  import_clearMessage:
    'Photos will be removed from your FeedAI Studio selection. They stay in your gallery.',
  import_clearConfirm: 'Clear',
  import_clearButton: 'Clear grid',
  import_chooseStyle: 'Choose a style',
  import_chooseStyleCount: 'Choose a style ({count})',
  import_pickerLimitTitle: 'Limit reached',
  import_pickerLimitMessage: 'Maximum {count} photos per session.',
  import_pickerDeniedTitle: 'Access denied',
  import_pickerDeniedMessage: 'Allow photo library access in Settings.',
  import_pickerError: 'Some photos could not be processed.',
  import_pickerPreparing: 'Preparing photos',
  import_pickerProgress: 'Photo {current} / {total}',
  import_pickerCompressing: 'Compressing and saving…',
  import_pickerChoose: 'Choose from gallery',
  import_pickerLimitHint: 'Up to {count} images · multiple selection',
  import_pickerAddMore: '+ Add from gallery',
  import_pickerRemoveHint: 'Long-press a photo to remove it',
  import_pickerCount: '{count} / {limit} photos',

  styles_title: 'Visual style',
  styles_reapplyTitle: 'Reapply a style',
  styles_subtitle:
    'One preset controls retouching, scoring, and mood. Adjust intensity only if you want a softer or stronger look.',
  styles_reapplySubtitle:
    '{count} photo{plural} — choose a preset and adjust intensity before reapplying the style.',
  styles_feedMissingTitle: 'Feed not found',
  styles_feedMissingMessage: 'This feed no longer exists on this device.',
  styles_missingPhotosTitle: 'Missing photos',
  styles_missingPhotosMessage: 'Import photos before choosing a style.',
  styles_recommendationLabel: 'FeedAI Studio suggestion',
  styles_recommendationHint: 'Based on this feed’s photos. You can still choose another look.',
  styles_panelHint:
    'The style stays coherent across the feed, with per-photo adaptation for light and contrast.',
  styles_generate: 'Generate my feed ({count} photo{plural})',
  styles_reapplyButton: 'Reapply “{style}”',

  analyze_initial: 'Analyzing your photos…',
  analyze_warningsTitle: '{count} photo(s) skipped',
  analyze_warningsMore: '… and {count} more.',
  analyze_feedMissing: 'Feed not found.',
  analyze_noNewPhoto: 'No new photo selected.',
  analyze_noPhoto: 'No photo to analyze.',
  analyze_aiDisabled: 'AI analysis is temporarily disabled. Try again later.',
  analyze_newPhotos: 'Analyzing new photos…',
  analyze_reanalyze: 'Re-analyzing feed style and carousels…',
  analyze_finalizing: 'Finalizing…',
  analyze_cancelled: 'Analysis cancelled.',
  analyze_addTitle: 'Adding to feed',
  analyze_reapplyTitle: 'Reapplying style',
  analyze_createTitle: 'Creating your feed',
  analyze_newPhotosMode: 'New photos',
  analyze_reanalyzeMode: 'AI re-analysis',

  progress_remaining: '~{value} remaining',
  progress_failed: 'Server connection failed',
  progress_batch: 'Batch {batch}/{total} · {done}/{photos} photos uploaded and analyzed',
  progress_saving: 'Saving {current}/{total}',
  progress_hint:
    'Analysis can take several minutes depending on the number of photos and your connection.',
  pipeline_step0: 'AI analysis and visual ranking…',
  pipeline_step1: 'Selecting the best photos…',
  pipeline_step2: 'Light and color retouching…',
  pipeline_step3: 'Building the feed structure…',
  pipeline_step4: 'Finalizing…',

  profile_title: 'Profile',
  profile_account: 'My account',
  profile_defaultAccount: 'FeedAI Studio account',
  profile_connectedWith: 'Connected with {provider}',
  profile_loginHint: 'Sign in to access your feeds across devices.',
  profile_loginEmail: 'Email login',
  profile_registerEmail: 'Create email account',
  profile_opening: 'Opening…',
  profile_editPhoto: 'Edit photo',
  profile_addPhoto: 'Add photo',
  profile_useConnectedPhoto: 'Use connected account photo',
  profile_signOut: 'Sign out',
  profile_signingOut: 'Signing out…',
  profile_language: 'Language',
  profile_languageHint: 'Follows the phone by default.',
  profile_settings: 'Settings & compliance',
  profile_settingsA11y: 'Show or hide settings and compliance',
  profile_marketing: 'Marketing emails',
  profile_marketingHint:
    'FeedAI Studio news, tips, and offers. Optional and can be turned off anytime.',
  profile_privacy: 'Privacy policy',
  profile_terms: 'Terms of use',
  profile_deleteAccount: 'Delete my account',
  profile_deletingAccount: 'Deleting…',
  profile_feedsTitle: 'My feeds ({count})',
  profile_noFeeds: 'No feed yet. Start one from the Import tab.',
  profile_open: 'Open',
  profile_deleteFeedTitle: 'Delete this feed?',
  profile_deleteFeedMessage:
    '{label} will be removed from the app. Local photos stay on your device.',
  profile_signOutError: 'Could not sign out.',
  profile_marketingErrorTitle: 'Marketing consent',
  profile_marketingError: 'Could not update.',
  profile_languageError: 'Could not save language preference.',
  profile_deleteAccountTitle: 'Delete my account?',
  profile_deleteAccountMessage:
    'This is permanent: your account and FeedAI Studio data will be deleted.',
  profile_finalConfirmTitle: 'Final confirmation',
  profile_finalConfirmMessage: 'Confirm permanent account deletion?',
  profile_deleteForever: 'Delete permanently',
  profile_accountDeletedTitle: 'Account deleted',
  profile_accountDeletedMessage: 'Your account and related data have been deleted.',
  profile_deleteImpossible: 'Could not delete account',
  profile_avatarTitle: 'Profile photo',
  profile_avatarError: 'Could not update the photo.',
  profile_resetAvatarTitle: 'Use the account photo again?',
  profile_resetAvatarMessage:
    'The photo chosen in FeedAI Studio will be removed. The photo linked to your account will be shown again if available.',
  profile_longPressRename: 'Long-press to rename',

  auth_login: 'Log in',
  auth_register: 'Create account',
  auth_switchToRegister: 'No account yet? Sign up',
  auth_switchToLogin: 'Already have an account? Log in',
  auth_consentTitle: 'Consent required',
  auth_consentMessage: 'To continue, accept the Terms of use and Privacy policy.',
  auth_invalidFieldsTitle: 'Invalid fields',
  auth_invalidFields: 'Email is required and password must be at least 6 characters.',
  auth_unavailableTitle: 'Login unavailable',
  auth_unavailableMessage: 'Login is temporarily unavailable. Try again in a moment.',
  auth_accountCreated: 'Account created',
  auth_checkEmail: 'Check your inbox if email confirmation is enabled.',
  auth_secureReady: 'Secure login with Google, Apple, or email.',
  auth_securePreparing: 'Secure login is being prepared.',
  auth_termsConsent: 'I accept the Terms of use (required).',
  auth_privacyConsent: 'I accept the Privacy policy (required).',
  auth_marketingConsent: 'I agree to receive FeedAI Studio tips and offers (optional).',
  auth_readTerms: 'Read Terms',
  auth_readPrivacy: 'Read Privacy policy',
  auth_termsShort: 'Terms',
  auth_privacyShort: 'Privacy',
  auth_email: 'Email',
  auth_password: 'Password',
  auth_submitLogin: 'Log in',
  auth_submitRegister: 'Create my account',
  auth_processing: 'Signing in…',
  auth_continueGoogle: 'Continue with Google',
  auth_continueApple: 'Continue with Apple',
  auth_socialUnavailable: 'Google and Apple login are temporarily unavailable.',
  auth_socialFootnote:
    'Secure login. By continuing, you accept the Terms of use and Privacy policy.',

  welcome_slide1Title: 'A harmonious feed',
  welcome_slide1Body:
    'Turn a messy gallery into a coherent, premium Instagram grid in one tap.',
  welcome_slide2Title: 'AI, without distorting you',
  welcome_slide2Body:
    'Smart photo selection and color grading — only light, colors, and ambience.',
  welcome_slide3Title: 'Your feed ready in minutes',
  welcome_slide3Body:
    'Import up to 50 photos, choose from 9 style presets, adjust, and export in high resolution.',
  welcome_tagline: 'Your Instagram feed, styled',
  welcome_next: 'Next',
  welcome_createAccount: 'Create my account',
  welcome_login: 'Already have an account? Log in',

  feed_defaultName: 'My feed',
  feed_missingTitle: 'Feed not found',
  feed_backHome: 'Back to home',
  feed_addedTitle: 'Photos added',
  feed_addedMessage:
    '{count} photo{plural} added to the feed. The grid was recalculated.',
  feed_swapTitle: 'Swap two photos',
  feed_swapMessage: 'Choose the first photo to move, then the second one.',
  feed_carouselTitle: 'Carousel',
  feed_authorizationTitle: 'Authorization',
  feed_authorizedTitle: 'Photo authorized',
  feed_authorizedMessage: 'It was added at the end of the grid.',
  feed_offGridTitle: 'Off-grid',
  feed_offGridSplitFirst:
    'Split this carousel first, then drag each photo into the off-grid area.',
  feed_deletePhotoTitle: 'Deletion',
  feed_captionsTitle: 'Captions',
  feed_allCaptionsCachedMessage:
    'All publications already have cached captions.',
  feed_batchCaptionSuccess:
    '{count} photo{plural} updated.{tagNote} Open a publication to copy.',
  feed_hashtagsIncluded: ' Hashtags ({mode}) included.',
  feed_batchCaptionInterrupted: 'Batch generation was interrupted.',
  feed_deleteFeedTitle: 'Delete this feed?',
  feed_deleteFeedMessage:
    'You can create a new one from Import. This action cannot be undone.',
  feed_rename: 'Rename',
  feed_styleApplied: 'Applied style',
  feed_reapplyAdjust: 'Reapply or adjust',
  feed_hint:
    'Instagram 4:5 grid · burst / GPS carousels · editorial layout · {summary}',
  feed_uniquePosts: 'single posts',
  feed_gridHintPickFirst: 'Swap: choose the 1st photo to move.',
  feed_gridHintPickSecond: 'Swap: choose the 2nd photo (target position).',
  feed_gridHintDefault:
    'Hold then drag to move. A highlighted gap shows insertion, + adds to a carousel, and “Off-grid” removes a photo from the feed.',
  feed_cancelSwap: 'Cancel swap',
  feed_insightsSuffix: '— detailed analysis on each photo.',
  feed_publicationWord: 'publication{plural}',
  feed_carouselWord: 'carousel{plural}',
  feed_excludedTail: '{count} excluded at the end of the grid',
  feed_captionInstagram: 'Instagram captions',
  feed_captionVoice: 'Voice',
  feed_captionFormat: 'Format',
  feed_captionHashtags: 'Hashtags',
  feed_hashtagNone: 'None',
  feed_hashtagDiscreet: 'Discreet',
  feed_hashtagDiscovery: 'Discovery',
  feed_generating: 'Generating… {progress}',
  feed_generateMissingCaptions: 'Generate missing captions ({count})',
  feed_allCaptionsCached: 'All captions are cached',
  feed_addPhotos: 'Add photos',
  feed_limitReached: 'Limit reached ({count} photos)',
  feed_publishPlan: 'Plan my Instagram publications',
  feed_export: 'Export',
  feed_deleteFeedButton: 'Delete this feed',
  feed_splitTitle: 'Split this carousel?',
  feed_splitBody: 'The carousel will be separated into publications A | B | C.',
  feed_splitButton: 'Split carousel',
  feed_slotCarousel: 'Carousel · {count} photos',
  feed_slotPublication: 'Publication {index}',
  feed_excludedSlot: 'Excluded photo · style applied',
  feed_variant: 'Variant {index}',
  feed_variantEditorial: 'Editorial',
  feed_variantVariety: 'Variety',
  feed_variantChrono: 'Chrono',
  feed_swapModalTitle: 'Swap position',
  feed_swapModalBody:
    'Choose the photo to swap with. The current position is highlighted.',
  feed_renameModalTitle: 'Rename feed',
  feed_renamePlaceholder: 'E.g. Lisbon vacation',
  feed_offGridApplied: 'Off-grid · style applied',
  feed_offGridCount:
    '{count} excluded photo{plural} — hold then drag to the grid (carousel or position), or tap “Authorize”.',
  feed_offGridEmpty:
    'No excluded photo. Drag a photo from the grid into this area to remove it from the feed.',
  feed_releaseToExclude: 'Release to exclude',
  feed_excluded: 'Excluded',
  feed_authorizeInFeed: 'Authorize in feed',
  feed_photoDetailA11y: 'Open photo details',
  feed_authorizeA11y: 'Authorize this photo in the feed',
  feed_splitCarouselA11y: 'Split carousel {index}',
  feed_shortTapDetailHint:
    'Short tap for details. Hold to move or merge into a carousel.',
  feed_tapDetailHint: 'Tap for details',
  feed_addToCarousel: 'Add to the end of the carousel',
  feed_createCarouselHere: 'Create a carousel here',
  feed_dropHere: 'Drop here',
  feed_insertion: 'Insertion',
  caption_category_ambiance: 'Mood',
  caption_category_minimal: 'Minimal',
  caption_category_poetic: 'Poetic',
  caption_category_decale: 'Witty',
  caption_category_travel: 'Travel',
  caption_category_intimate: 'Intimate',
  caption_tone_short: 'Short',
  caption_tone_mood: 'Mood',
  caption_tone_story: 'Story',

  add_title: 'Add to feed',
  add_notFound: 'Feed not found',
  add_limitTitle: 'Limit reached',
  add_limitBody:
    'This feed already contains {current} photos (maximum {max}). Delete a photo or create a new feed.',
  add_backFeed: 'Back to feed',
  add_noPhotoTitle: 'No photo',
  add_noPhotoMessage: 'Add at least one image from your gallery.',
  add_header:
    '{current} photo{plural} already in the feed · up to {remaining} more. Only new images will be analyzed and retouched.',
  add_launching: 'Starting analysis…',
  add_analyze: 'Analyze {count} photo{plural}',
  add_choosePhotos: 'Choose photos',
  add_pickerImporting: 'Importing from gallery…',
  add_pickerLimitMessage:
    'You can add up to {count} photo(s) to this feed.',
  add_pickerCount: '{current} / {max} new photo{maxPlural}',

  export_noFeed: 'No feed to export',
  export_noVariant: 'No variant',
  export_impossible: 'Export failed.',
  export_summary:
    '{count} photo(s) — 4:5 portrait format (1080×1350) for Instagram · variant {variant}.',
  export_watermarkLabel: 'FeedAI Studio watermark',
  export_watermarkHint: 'Adds the “feedai-” prefix to exported ZIP files.',
  export_zip: 'Export all (ZIP)',
  export_copyOrder: 'Copy publication order',
  export_orderCopied: 'Order copied to the clipboard.',
  export_saveAll: 'Save all to gallery',
  export_savedAll: '{count} photo(s) saved.',
  export_individualPhotos: 'Individual photos',
  export_photoTitle: 'Photo {index}',
  export_score: 'Score {score}',
  export_openInstagram: 'Open in Instagram',
  export_gallery: 'Gallery',
  export_photoSaved: 'Photo saved.',

  viewer_deleteTitle: 'Delete this photo?',
  viewer_deleteMessage:
    'It will be removed from the feed (all variants). This action cannot be undone.',
  viewer_copiedCaption: 'Caption copied to the clipboard.',
  viewer_copiedCaptionHashtags: 'Caption and hashtags copied.',
  viewer_headerPhoto: 'Photo',
  viewer_headerPhotoCount: 'Photo {index} / {total}',
  viewer_save: 'Save',
  viewer_originalGallery: 'Original from gallery',
  viewer_holdOriginal: 'Hold to view original',
  viewer_reload: '↻ Regenerate',
  viewer_carouselCaptionHint:
    'One caption for the whole carousel — based on the 1st photo.',
  viewer_noCompareHint:
    'Before/after is unavailable on this feed — run a full analysis again from Import.',
  viewer_hashtagTitle: 'Hashtags (optional)',
  viewer_hashtagHint: 'Niche tags for discovery — not a guaranteed boost.',
  viewer_copyCaption: 'Copy caption',
  viewer_copyCaptionHashtags: 'Copy caption + hashtags',
  viewer_deleteFromFeed: 'Remove from feed',
  viewer_hashtagError: 'Could not suggest hashtags.',
  viewer_captionError: 'Could not generate captions.',

  analysis_title: 'Analysis & publishing',
  analysis_overallScore: 'Overall score',
  analysis_sharpness: 'Sharpness',
  analysis_exposure: 'Exposure',
  analysis_composition: 'Composition',
  analysis_aesthetic: 'Aesthetic',
  analysis_naturalness: 'Natural',
  analysis_rejected: 'Below feed threshold',
  analysis_selected: 'Selected',
  analysis_style: 'Style · ',
  analysis_publication: 'Publication · ',
  analysis_organization: 'Organization · ',
  analysis_dimensions: 'Dimensions · ',
  category_portrait: 'Portrait',
  category_selfie: 'Selfie',
  category_animal: 'Animal',
  category_landscape: 'Landscape',
  category_lifestyle: 'Lifestyle',
  category_sport: 'Sport',
  category_detail: 'Detail',

  grade_intensity: 'Retouch intensity',
  grade_light: 'Light',
  grade_strong: 'Strong',
  grade_unavailable: 'Preview is unavailable right now.',
  grade_holdOriginal: 'Hold for original',
  grade_holdCompare: 'FeedAI Studio retouch · hold = quick preview',
  grade_loadingPreview: 'Calculating preview…',
  grade_captionOriginal: 'Hold the photo to view the original',
  grade_captionPreparing: 'Preparing preview…',
  grade_captionUnavailable: 'Preview is unavailable right now.',
  grade_noPreview: 'Import photos to see the before / after preview.',

  legal_termsTitle: 'Terms of use',
  legal_privacyTitle: 'Privacy policy',
  legal_updated: 'Updated: May 2026',
  legal_privacyDataTitle: 'Collected data',
  legal_privacyDataBody:
    'FeedAI Studio may process: email, optional name, avatar, imported photos, AI analyses, generated feeds, style/publishing preferences, and marketing consent.',
  legal_privacyPurposeTitle: 'Purposes',
  legal_privacyPurposeBody:
    'This data is used to provide AI analysis, save your projects, improve service stability, and send emails only when you gave explicit consent.',
  legal_privacyStorageTitle: 'Storage',
  legal_privacyStorageBody:
    'Data is stored securely. Some analyses may use partner services strictly to run the requested features.',
  legal_privacyRetentionTitle: 'Retention period',
  legal_privacyRetentionBody:
    'Data is kept while the account is active, then deleted or anonymized according to applicable legal obligations.',
  legal_privacyRightsTitle: 'Your rights (GDPR)',
  legal_privacyRightsBody:
    'You can request access, correction, deletion, objection, and withdraw marketing consent at any time from the app.',
  legal_privacyContactTitle: 'Contact',
  legal_privacyContactBody: 'For any GDPR or support request: support@feedai.app',
  legal_openTerms: 'Open Terms of use',
  legal_termsServiceTitle: 'Service purpose',
  legal_termsServiceBody:
    'FeedAI Studio helps organize a harmonious Instagram feed (import, analysis, suggestions, captions, planning). FeedAI Studio does not automatically publish on Instagram.',
  legal_termsAccountTitle: 'User account',
  legal_termsAccountBody:
    'Login is required to use and save features. You are responsible for keeping your access secure.',
  legal_termsUsageTitle: 'Allowed use',
  legal_termsUsageBody:
    'You confirm that you have the necessary rights for imported photos. You agree not to use the service for illegal content.',
  legal_termsAvailabilityTitle: 'Availability',
  legal_termsAvailabilityBody:
    'The service may evolve, be interrupted, or be temporarily limited for maintenance, security, or improvement.',
  legal_termsDeleteTitle: 'Account deletion',
  legal_termsDeleteBody:
    'You can delete your account directly in the app (Profile > Settings > Delete my account).',
  legal_termsContactBody: 'Legal questions or support: support@feedai.app',
  legal_openPrivacy: 'View the privacy policy',
  notFound_title: 'Not found',
  notFound_message: 'This page does not exist.',
  splash_preparing: 'Preparing your photo studio',

  publish_intro:
    'FeedAI Studio automatically schedules your publications at the best pace. You can adjust each slot anytime.',
  publish_remindersTitle: 'Publication reminders',
  publish_remindersHint:
    'Turn local notifications on or off (1 hour before + exact time) for this feed.',
  publish_previewLabel: 'Notification preview {state}',
  publish_disabledState: '(disabled)',
  publish_previewInHour: 'FeedAI Studio - Publication {index} ({kind}) in 1 h',
  publish_previewScheduled: 'Scheduled at {time}. Prepare your caption and visuals.',
  publish_previewNow: 'FeedAI Studio - It’s time - publication {index}',
  publish_previewNowBody: '{kind} - publish now on Instagram ({time}).',
  publish_photoKind: 'Photo',
  publish_carouselKind: 'Carousel',
  publish_notificationsDisabled: 'Notifications disabled',
  publish_tapAuthorize: 'Tap to allow',
  publish_openSystemSettings: 'Open system Settings',
  publish_remindersUnavailable: 'Publication reminders are temporarily unavailable.',
  publish_autoRunning: 'Optimizing calendar…',
  publish_autoError: 'Auto calendar failed',
  publish_autoTitle: 'Automatic calendar',
  publish_autoRunningBody: 'Calculating the best slots (plan, audience, Insights)…',
  publish_autoErrorBody:
    'Automatic recalculation failed. Use “Recalculate calendar” below.',
  publish_lastOptimization: 'Last optimization: {time} · {plan} · {audience}',
  publish_planAudience: 'Plan {plan} · audience {audience}',
  publish_manualMuted: '{count} custom slot(s) — not changed by auto',
  publish_progress: 'Progress',
  publish_publicationCount: '{done} / {total} publication(s)',
  publish_cadenceTitle: 'Publishing cadence',
  publish_cadenceHint:
    'The calendar updates automatically when you change the plan or Insights hours. Slots you edit stay unchanged.',
  publish_recommended: 'Recommended',
  publish_estimate: '~{weeks} wk. for {count} remaining publication(s)',
  publish_recalculate: 'Recalculate the whole calendar',
  publish_openCarousel: 'Open carousel {index} in Instagram ({count} photos)',
  publish_openPublication: 'Open publication {index} in Instagram',
  publish_allDone: 'All publications are checked — done.',
  publish_howTo: 'How to do it',
  publish_guide1:
    'FeedAI Studio creates an optimal calendar (plan + audience + Insights). You can edit each slot.',
  publish_guide2:
    '“Open in Instagram” copies the caption, then opens the share sheet.',
  publish_guide3: 'Check each publication once it is live.',
  publish_guide4:
    'Optional reminders: {hours} h before + at the exact time when the toggle is enabled.',
  publish_calendarTitle: 'Publication calendar',
  publish_rowTitleCarousel: 'Carousel {index}',
  publish_rowTitlePublication: 'Publication {index}',
  publish_manualBadge: 'Custom',
  publish_posted: 'Published on Instagram',
  publish_toPublish: 'To publish',
  publish_publicationAt: 'Publication: {time}',
  publish_pushBefore: 'Push {hours} h before: {time}',
  publish_pushAtTime: 'Push at time: {time}',
  publish_pushBeforeUnscheduled: 'Push {hours} h before: not scheduled',
  publish_pushAtTimeUnscheduled: 'Push at time: not scheduled',
  publish_pushDisabled: 'Push reminders: disabled by the toggle.',
  publish_notificationsNotScheduled: 'Notifications not scheduled — allow them in Settings.',
  publish_slotNotAutoModified: 'This slot will no longer be changed by auto recalculation.',
  publish_postedShort: 'Published',
  publish_scheduledShort: 'Scheduled',
  publish_edit: 'Edit',
  publish_editA11y: 'Edit publication time {index}',
  publish_pickerHint:
    'Adjust the publication time — this slot will be marked as custom (outside auto recalculation).',
  publish_saveSlot: 'Save this slot',
  publish_noFeed: 'No feed',
  publish_actionImpossible: 'Action failed.',
  publish_optimizedTitle: 'Calendar optimized',
  publish_optimizedBody:
    '{count} publication(s) scheduled · {plan} · {audience}{manualNote}',
  publish_manualNote: ' · {count} custom slot(s) kept',
  publish_launchTitle: 'Launch plan',
  publish_launchBody:
    'Dense pace (up to 5 posts / week). The calendar will be recalculated automatically.',
  publish_notificationsUnavailableTitle: 'Reminders unavailable',
  publish_notificationsUnavailableBody: 'Notifications are temporarily disabled.',
  publish_notificationsBlockedSettings:
    'Notifications are blocked at system level. Open Settings?',
  publish_openSettings: 'Open Settings',
  publish_customSlotTitle: 'Custom slot',

  insights_title: 'Instagram Insights hours',
  insights_custom: 'Custom slots',
  insights_recommendedHours: 'Recommended best hours',
  insights_edit: 'Edit hours',
  insights_hint:
    'Hours are prefilled from common slots for {audience} (timezone {timezone}). Adjust them if your Instagram Insights differ. {tzNote}',
  insights_tzConverted:
    'FeedAI Studio automatically converts them to {deviceTzLabel} ({deviceTz}) for your reminders.',
  insights_tzSame: 'Your reminders use the same timezone ({deviceTzLabel}).',
  insights_audienceCountry: 'Insights audience (country)',
  insights_clear: 'Reset to recommended hours',
};

export type TranslationKey = keyof typeof fr;

const dictionaries: Record<AppLanguage, Record<TranslationKey, string>> = { fr, en };

function interpolate(template: string, params?: TranslationParams): string {
  if (!params) return template;
  return template.replace(/\{(\w+)\}/g, (_, key: string) => String(params[key] ?? ''));
}

export function translate(
  language: AppLanguage,
  key: TranslationKey,
  params?: TranslationParams,
): string {
  return interpolate(dictionaries[language][key] ?? dictionaries.fr[key] ?? key, params);
}

export function useTranslation() {
  const language = useLanguageStore((state) => state.language);
  const preference = useLanguageStore((state) => state.preference);
  const hydrated = useLanguageStore((state) => state.hydrated);
  const load = useLanguageStore((state) => state.load);
  const setPreference = useLanguageStore((state) => state.setPreference);

  useEffect(() => {
    if (!hydrated) {
      void load();
    }
  }, [hydrated, load]);

  const t = useCallback(
    (key: TranslationKey, params?: TranslationParams) => translate(language, key, params),
    [language],
  );

  return {
    language,
    locale: language === 'fr' ? 'fr-FR' : 'en-US',
    preference,
    setLanguagePreference: setPreference,
    t,
  };
}
