# Audit production FeedAI Studio - 2026-05-20

## Domaine et contact officiels

- Site canonique : `https://www.feedaistudio.app`
- Email officiel : `contact@feedaistudio.app`
- Pages publiques attendues :
  - `https://www.feedaistudio.app/`
  - `https://www.feedaistudio.app/privacy`
  - `https://www.feedaistudio.app/terms`
  - `https://www.feedaistudio.app/legal`
  - `https://www.feedaistudio.app/support`

## Corrections appliquées

- Site statique : ajout de `/support`, navigation mise à jour, SEO/Open Graph/canonical alignés sur `https://www.feedaistudio.app`.
- Vercel : redirection permanente de `feedaistudio.app/*` vers `https://www.feedaistudio.app/*`.
- App Expo : ajout des URLs publiques dans `app.json` (`websiteUrl`, `supportUrl`, `privacyPolicyUrl`, `termsUrl`).
- App Expo : suppression de l'exception iOS `NSAllowsLocalNetworking` de la configuration de production.
- App Expo : fallback API par défaut aligné sur `https://feedai-backend-hztk.onrender.com`, plus de fallback API local.
- OAuth mobile : suppression des messages dev mentionnant explicitement les URLs locales dans le chemin utilisateur.
- Render blueprint : `CORS_ORIGINS=https://www.feedaistudio.app`.
- `.env.example` mobile/backend et docs de déploiement : URLs légales et valeurs publiques alignées.
- EAS production : `EXPO_PUBLIC_PRIVACY_POLICY_URL` et `EXPO_PUBLIC_TERMS_URL` mis à jour ; `EXPO_PUBLIC_SUPPORT_URL` et `EXPO_PUBLIC_WEBSITE_URL` créés.
- Site build : `site/public` régénéré avec `support.html`.

## Scans réalisés

Recherche globale sur `site`, `feedai`, `backend`, `docs`, `render.yaml`, `supabase`, hors dépendances et builds générés :

- Aucun ancien domaine `feedai.app`.
- Aucun ancien domaine Vercel.
- Aucune URL locale de dev.
- Aucun ancien email de support, Gmail ou email temporaire.
- Aucun faux texte latin.
- Aucun marqueur de tâche temporaire.

Restent volontairement présents :

- URLs backend Render : `https://feedai-backend-hztk.onrender.com`.
- URLs Apple/Supabase/OpenAI nécessaires aux intégrations.
- Placeholders de formulaire utilisateur dans l'app (`toi@exemple.com`, mot de passe masqué), non visibles dans les pages légales.

## Vérifications techniques

- `site`: `npm run build` OK.
- Pages locales générées : `/privacy.html`, `/terms.html`, `/legal.html`, `/support.html` répondent 200 via serveur statique local.
- Site live avant déploiement du commit :
  - `/` : 200 HTTPS.
  - `/privacy` : 200 HTTPS.
  - `/terms` : 200 HTTPS.
  - `/legal` : 200 HTTPS.
  - `/support` : 404 tant que ce commit n'est pas déployé.
  - Le domaine apex redirige vers le domaine canonique `www`.
- Mobile : `npx tsc --noEmit` OK.
- Backend : `PYTHONPYCACHEPREFIX=/private/tmp/feedai-pycache python3 -m compileall -q backend` OK.
- Backend live : `GET https://feedai-backend-hztk.onrender.com/health` renvoie `status: ok` et OpenAI configuré.

## Variables attendues

### Expo / EAS production

```text
EXPO_PUBLIC_API_BASE_URL=https://feedai-backend-hztk.onrender.com
EXPO_PUBLIC_PRIVACY_POLICY_URL=https://www.feedaistudio.app/privacy
EXPO_PUBLIC_TERMS_URL=https://www.feedaistudio.app/terms
EXPO_PUBLIC_SUPPORT_URL=https://www.feedaistudio.app
EXPO_PUBLIC_WEBSITE_URL=https://www.feedaistudio.app
```

### Render backend

```text
ENVIRONMENT=production
REQUIRE_API_AUTH=true
CORS_ORIGINS=https://www.feedaistudio.app
CORS_ALLOW_CREDENTIALS=false
ANALYZE_RETURN_BASE64=false
SCORING_LOCAL_ONLY=true
FEEDAI_LOCAL_FIRST=true
CAPTIONS_PREFER_AI=false
RETENTION_INACTIVE_MONTHS=24
RETENTION_DRY_RUN=false
APPLE_CLIENT_ID=com.jsauron.feedai
APPLE_TEAM_ID=489Y4A3XVR
APPLE_KEY_ID=<configured in Render>
APPLE_PRIVATE_KEY=<configured in Render>
```

## Supabase Auth redirects

Valeurs attendues dans Supabase Dashboard > Authentication > URL Configuration :

```text
Site URL:
https://www.feedaistudio.app

Redirect URLs:
https://www.feedaistudio.app
https://www.feedaistudio.app/*
feedai://auth/callback
```

Statut : documenté dans `feedai/.env.example`. Non vérifié automatiquement via CLI, car Supabase CLI ne permet pas de lire cette configuration sans passer par le dashboard ou une API de gestion authentifiée.

## Apple Review

Points conformes côté code :

- Suppression de compte in-app présente dans Profil > Paramètres.
- Backend protégé par JWT pour `/api/account/delete`.
- Révocation Sign in with Apple implémentée côté backend via l'API Apple de révocation.
- Sign in with Apple activé dans `app.json`.
- L'app ne publie pas automatiquement sur Instagram ; elle prépare les contenus et ouvre le partage manuel.
- Les textes publics indiquent que FeedAI Studio n'est pas affilié à Instagram ou Meta.
- Garde-fou produit/IA : pas de modification visage, corps, proportions ou identité.

Notes App Review recommandées :

```text
FeedAI Studio aide l'utilisateur à organiser un feed Instagram harmonieux à partir de ses propres photos.
L'app ne publie pas automatiquement sur Instagram et n'est pas affiliée à Instagram ou Meta.
Les retouches sont limitées à la lumière, couleur, contraste, grain, ambiance et cadrage.
FeedAI Studio ne modifie pas les visages, corps, proportions, traits ou identité.
La suppression de compte est disponible dans Profil > Paramètres.
```

## App Store Privacy Label

À déclarer dans App Store Connect selon les données réellement transmises :

- Contact Info : email si l'utilisateur crée un compte email.
- User ID : identifiant Supabase/Auth.
- Photos or Videos : photos importées/analysées/stylisées.
- User Content : feeds, légendes, planning et contenus générés par l'utilisateur.
- Diagnostics / Usage Data : seulement si un outil analytics/crash reporting est activé.
- Precise Location : point à trancher. Le code extrait et transmet parfois `latitude` / `longitude` EXIF pour grouper les photos. Si cette donnée est conservée ou considérée collectée par Apple, il faut la déclarer, ou retirer l'envoi GPS du payload de production.

## Risques restants

- Supabase redirects : à confirmer manuellement dans le dashboard avant soumission.
- `/support` : sera live après déploiement Vercel du commit contenant cette page.
- App Store Connect : Privacy Label, URL support, URL marketing, URL privacy et compte reviewer doivent être remplis manuellement.
- TestFlight : refaire un build après ce commit, sinon le build actuel n'embarque pas les dernières URLs/configs.
- Données EXIF GPS : décider entre déclaration App Store explicite ou suppression/coarsening de l'envoi latitude/longitude.

## Checklist pré-TestFlight

- Pull `main` après push.
- Vérifier Vercel : `/support` en 200 HTTPS.
- Vérifier Supabase redirects ci-dessus.
- Vérifier App Store Connect :
  - Privacy Policy URL : `https://www.feedaistudio.app/privacy`
  - Terms URL si champ disponible : `https://www.feedaistudio.app/terms`
  - Support URL : `https://www.feedaistudio.app`
  - Marketing URL : `https://www.feedaistudio.app`
  - App name : `FeedAI Studio`
  - Review notes ajoutées.
- Lancer build EAS production.
- Soumettre à TestFlight puis App Review.

## Sources officielles consultées

- Apple App Store Review Guidelines : https://developer.apple.com/app-store/review/guidelines/
- Apple Sign in with Apple token revocation technote : https://developer.apple.com/documentation/technotes/tn3194-handling-account-deletions-and-revoking-tokens-for-sign-in-with-apple
- Supabase Auth redirect URLs : https://supabase.com/docs/guides/auth/redirect-urls
