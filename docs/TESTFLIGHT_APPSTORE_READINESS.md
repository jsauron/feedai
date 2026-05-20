# FeedAI - TestFlight / App Store Readiness

## Ready for TestFlight

- [x] Auth requise pour accéder aux écrans principaux (`/(tabs)` guard).
- [x] Session restaurée au lancement via Supabase SecureStore.
- [x] Purge des données locales au logout / switch de compte.
- [x] Consentements légaux au register (terms + privacy obligatoires, marketing optionnel).
- [x] Gestion du consentement marketing dans Profil > Paramètres.
- [x] Suppression compte in-app (backend sécurisé + nettoyage données).
- [x] Endpoints backend protégés par JWT Supabase (`REQUIRE_API_AUTH=true` par défaut).
- [x] Feature flags runtime backend (`/api/feature-flags`) pour couper AI / uploads / notifications / publishing.
- [x] Migrations Supabase versionnées (profiles + RLS + policies strictes).
- [x] Typecheck frontend + tests backend passent localement.

## Ready for App Store Review

- [x] Écran Privacy Policy in-app (`/privacy`).
- [x] Écran Terms of Service in-app (`/terms`).
- [x] Liens légaux visibles onboarding, auth et settings.
- [x] Suppression compte disponible directement dans l’app (exigence Apple), avec révocation Apple configurée côté backend.
- [x] Descriptions iOS permissions explicites dans `app.json`.
- [x] Aucun secret service role côté mobile.
- [x] Flux OAuth Apple/Google conservé + callback deep link.
- [x] Notifications locales dédiées aux rappels publication.
- [x] Pages légales publiques prévues sur `https://www.feedaistudio.app/privacy`, `/terms`, `/legal`, `/support`.

## Review Notes (template)

1. FeedAI aide à organiser un feed Instagram harmonieux (import, analyse IA, génération feed, captions, planning).
2. L’app **ne publie pas directement** sur Instagram : elle prépare les contenus et rappels.
3. Auth requise pour usage et sauvegarde; suppression compte disponible dans Profil > Paramètres.
4. Permissions demandées: Photos (import/export), Notifications (rappels).
5. Compte test reviewer:
   - Email et mot de passe à renseigner dans App Store Connect avant soumission.
