# CURSOR PROMPT — FeedAI : Styliste Visuel IA pour Instagram

## Contexte du projet

Développe une application mobile cross-platform (iOS + Android) avec **React Native + Expo** appelée **FeedAI**. C'est un "styliste visuel IA personnel" qui transforme automatiquement une galerie de photos désorganisée en un feed Instagram harmonieux, premium et cohérent — sans compétences en retouche.

---

## Stack technique

```
Frontend mobile : React Native + Expo (SDK 51+)
Navigation      : Expo Router (file-based routing)
State           : Zustand
UI Components   : custom + NativeWind (Tailwind pour RN)
Animations      : React Native Reanimated 3 + Moti
Images          : expo-image + expo-image-manipulator
Media picker    : expo-image-picker + expo-media-library
Backend API     : FastAPI (Python 3.11)
IA Vision       : OpenAI Vision API (GPT-4o) + CLIP embeddings
Color grading   : Pillow + OpenCV (Python)
Stockage        : Supabase (DB + Storage + Auth)
Cache           : React Query (TanStack Query)
```

---

## Architecture des fichiers (Expo Router)

```
feedai/
├── app/
│   ├── (auth)/
│   │   ├── welcome.tsx          # Onboarding 3 slides
│   │   ├── login.tsx
│   │   └── register.tsx
│   ├── (tabs)/
│   │   ├── _layout.tsx          # Tab bar custom
│   │   ├── index.tsx            # Home / Feed Preview
│   │   ├── import.tsx           # Import photos
│   │   ├── styles.tsx           # Choix du style visuel
│   │   └── profile.tsx
│   ├── feed/
│   │   ├── [id].tsx             # Feed généré détail
│   │   └── export.tsx           # Export + partage
│   └── _layout.tsx
├── components/
│   ├── ui/
│   │   ├── Button.tsx
│   │   ├── Card.tsx
│   │   ├── ProgressBar.tsx
│   │   └── Badge.tsx
│   ├── feed/
│   │   ├── FeedGrid.tsx         # Grille 3x preview Instagram
│   │   ├── FeedVariant.tsx      # Carte variante de feed
│   │   ├── PhotoCard.tsx        # Miniature avec score IA
│   │   └── StyleCard.tsx        # Carte style visuel
│   └── import/
│       ├── PhotoPicker.tsx
│       └── AnalysisProgress.tsx
├── lib/
│   ├── api.ts                   # Appels FastAPI
│   ├── supabase.ts
│   └── utils.ts
├── stores/
│   ├── photoStore.ts            # Photos importées
│   ├── feedStore.ts             # Feeds générés
│   └── userStore.ts
└── constants/
    ├── styles.ts                # 9 styles visuels définis
    └── theme.ts                 # Design tokens
```

---

## Fonctionnalités à développer (dans l'ordre)

### 1. Onboarding & Auth

- 3 slides animés présentant la valeur produit (Reanimated)
- Login / Register avec Supabase Auth (email + Apple Sign In + Google)
- Stockage session avec SecureStore

---

### 2. Import de photos

**Écran `import.tsx`**

```tsx
// Permettre la sélection multiple depuis la galerie
// Limite : 50 photos max par session
// Afficher thumbnails en grille 3 colonnes avec animation d'apparition staggered
// Bouton "Analyser avec l'IA" qui démarre le pipeline
```

Utiliser `expo-image-picker` avec `allowsMultipleSelection: true`.  
Compresser les images côté client avant upload (`expo-image-manipulator`, qualité 0.7, max 1200px).

---

### 3. Pipeline IA (Backend FastAPI)

**Endpoint principal : `POST /api/analyze`**

```python
# Recevoir les images (multipart/form-data)
# Pipeline séquentiel :

# ÉTAPE 1 — Scoring esthétique
# Pour chaque photo, appeler GPT-4o Vision avec ce prompt système :
SCORING_PROMPT = """
Tu es un directeur artistique expert en photographie Instagram.
Analyse cette photo et retourne UNIQUEMENT un JSON avec ces scores (0-100) :
{
  "sharpness": int,        # netteté
  "exposure": int,         # exposition équilibrée
  "composition": int,      # règle des tiers, cadrage
  "aesthetic": int,        # qualité esthétique globale
  "naturalness": int,      # apparence naturelle et authentique
  "overall": int,          # score global
  "category": string,      # "portrait" | "landscape" | "lifestyle" | "sport" | "detail" | "selfie"
  "reject": boolean,       # true si photo floue, sous-exposée, ou mauvaise qualité
  "reason": string         # explication courte
}
Ne modifie JAMAIS l'apparence physique des personnes dans tes analyses.
"""

# ÉTAPE 2 — Détection de doublons
# Calculer embeddings CLIP pour chaque image
# Clustering par similarité cosine > 0.92 → garder seulement la meilleure du cluster

# ÉTAPE 3 — Sélection intelligente
# Filtrer reject=True
# Trier par overall score
# Équilibrer les catégories (max 40% d'une même catégorie)
# Retourner top 9, top 20 selon la demande

# ÉTAPE 4 — Color grading (Pillow + OpenCV)
# Appliquer le style choisi par l'utilisateur
# Retourner les photos traitées
```

**Endpoint : `POST /api/generate-feed`**

```python
# Recevoir les photos sélectionnées + analysées
# Algorithme de disposition grille :
# - Alterner plans rapprochés / larges
# - Éviter 2 couleurs dominantes similaires côte à côte
# - Maintenir équilibre luminosité ligne par ligne
# - Générer 3 variantes différentes
# Retourner l'ordre optimal des photos pour chaque variante
```

---

### 4. Styles visuels (9 presets)

Définir dans `constants/styles.ts` :

```typescript
export const VISUAL_STYLES = [
  {
    id: "soft_luxury",
    name: "Soft Luxury",
    description: "Tons crème, lumière dorée, élégance douce",
    emoji: "🤍",
    colorGrading: {
      brightness: +0.05,
      contrast: +0.1,
      saturation: -0.15,
      warmth: +0.2,
      highlights: -0.1,
      shadows: +0.05,
      grain: 0.02
    }
  },
  {
    id: "clean_girl",
    name: "Clean Girl",
    description: "Minimal, naturel, peau lumineuse",
    emoji: "🫧",
    colorGrading: { brightness: +0.1, contrast: +0.05, saturation: -0.1, warmth: +0.1, highlights: -0.05, shadows: 0, grain: 0 }
  },
  {
    id: "sport_minimal",
    name: "Sport Minimal",
    description: "Contraste élevé, couleurs vives, énergie",
    emoji: "⚡️",
    colorGrading: { brightness: 0, contrast: +0.25, saturation: +0.15, warmth: -0.05, highlights: -0.15, shadows: -0.1, grain: 0.01 }
  },
  {
    id: "summer_europe",
    name: "Summer Europe",
    description: "Méditerranéen, chaud, ensoleillé",
    emoji: "🌊",
    colorGrading: { brightness: +0.08, contrast: +0.05, saturation: +0.2, warmth: +0.25, highlights: -0.05, shadows: +0.1, grain: 0.01 }
  },
  {
    id: "cinematic",
    name: "Cinematic",
    description: "Letterbox, teal & orange, cinéma",
    emoji: "🎬",
    colorGrading: { brightness: -0.05, contrast: +0.2, saturation: -0.05, warmth: +0.1, highlights: -0.2, shadows: -0.15, grain: 0.03, tealOrange: true }
  },
  {
    id: "warm_vintage",
    name: "Warm Vintage",
    description: "Film granuleux, teintes fades, nostalgie",
    emoji: "🎞️",
    colorGrading: { brightness: 0, contrast: -0.1, saturation: -0.2, warmth: +0.3, highlights: -0.1, shadows: +0.15, grain: 0.06, fade: 0.1 }
  },
  {
    id: "minimal_parisian",
    name: "Minimal Parisian",
    description: "Noir et blanc doux, sobre, raffiné",
    emoji: "🗼",
    colorGrading: { brightness: +0.05, contrast: +0.15, saturation: -0.9, warmth: 0, highlights: -0.05, shadows: +0.05, grain: 0.02 }
  },
  {
    id: "moody",
    name: "Moody",
    description: "Sombres, ombres profondes, dramatique",
    emoji: "🌑",
    colorGrading: { brightness: -0.15, contrast: +0.3, saturation: -0.1, warmth: -0.1, highlights: -0.25, shadows: -0.2, grain: 0.04 }
  },
  {
    id: "natural_editorial",
    name: "Natural Editorial",
    description: "Editorial magazine, couleurs vraies",
    emoji: "📷",
    colorGrading: { brightness: +0.02, contrast: +0.1, saturation: +0.05, warmth: +0.05, highlights: -0.08, shadows: +0.03, grain: 0.01 }
  }
]
```

---

### 5. Générateur de Feed (composant clé)

**`components/feed/FeedGrid.tsx`**

```tsx
// Afficher une grille 3 colonnes qui imite exactement Instagram
// Chaque cellule : ratio carré 1:1
// Espacement inter-cellules : 2px (identique Instagram)
// Afficher les photos dans l'ordre généré par l'IA
// Tappable : appuyer sur une photo ouvre un swap modal
// Drag & drop pour réorganiser manuellement (react-native-draggable-flatlist)
// Bouton "Régénérer" relance l'algorithme pour une nouvelle variante
```

---

### 6. Direction artistique naturelle

**Dans l'écran Home, ajouter un champ texte libre :**

```tsx
// Placeholder : "Ex: feed vacances Grèce, ambiance dorée et légère..."
// Envoyer ce texte au backend avec les photos
// Backend appelle GPT-4o pour mapper ce texte vers le style + paramètres les plus proches
// L'IA sélectionne et ajuste automatiquement
```

---

### 7. Export

**`app/feed/export.tsx`**

- Télécharger les photos traitées individuellement (haute résolution)
- Bouton "Exporter tout" → ZIP via `expo-file-system` + share sheet
- Bouton "Copier l'ordre" → note les numéros de l'ordre de publication
- Watermark optionnel (désactivable en premium)

---

## Design System

### Couleurs (thème sombre premium)

```typescript
export const theme = {
  bg: {
    primary: '#0A0A0A',
    secondary: '#141414',
    card: '#1A1A1A',
    elevated: '#222222',
  },
  accent: {
    primary: '#C9A96E',    // or chaud — couleur signature
    secondary: '#E8D5B0',
    muted: '#6B5A3E',
  },
  text: {
    primary: '#F5F5F0',
    secondary: '#A0A0A0',
    muted: '#505050',
  },
  border: '#2A2A2A',
  error: '#E05252',
  success: '#52C4A0',
}
```

### Typographie

```typescript
// Utiliser expo-google-fonts
// Display : Playfair Display (titres, headers)
// Body    : DM Sans (texte courant, UI)
// Mono    : DM Mono (scores, stats)
```

### Composants UI

Créer tous les composants avec :

- Coins arrondis `borderRadius: 12` (cards), `16` (modals), `100` (boutons pill)
- Ombres subtiles avec `shadowColor: '#C9A96E', shadowOpacity: 0.08`
- Haptic feedback sur chaque action principale (`expo-haptics`)
- Loading states avec skeleton screens (Moti)
- Animations d'entrée staggerées sur les listes

---

## Backend FastAPI — Structure

```
backend/
├── main.py
├── routers/
│   ├── analyze.py        # POST /api/analyze
│   ├── feed.py           # POST /api/generate-feed
│   └── export.py         # POST /api/export
├── services/
│   ├── ai_scorer.py      # Scoring GPT-4o Vision
│   ├── clip_embeddings.py # Déduplication CLIP
│   ├── color_grading.py  # Pillow color transforms
│   ├── feed_algorithm.py # Algorithme disposition grille
│   └── style_mapper.py   # NL → style params (GPT-4o)
├── models/
│   ├── photo.py          # Pydantic schemas
│   └── feed.py
└── requirements.txt
```

**`requirements.txt`**

```
fastapi
uvicorn
python-multipart
openai
Pillow
opencv-python
numpy
supabase
torch
transformers   # CLIP
scikit-learn   # clustering
httpx
```

*(Complément : ajouter `slowapi` ou middleware custom pour le rate limiting, et `pytest` / `pytest-asyncio` en dev pour les tests.)*

---

## Règles absolues (à ne jamais violer)

```
❌ NE JAMAIS modifier l'apparence physique des personnes
❌ NE JAMAIS amincir, modifier le visage, ou lisser la peau
❌ NE JAMAIS intégrer de fonctionnalité FaceTune-like
✅ Uniquement : lumière, contraste, couleurs, grain, ambiance
✅ Le mot d'ordre : améliorer sans dénaturer
```

Ajouter ce commentaire dans chaque service de traitement d'image :

```python
# RÈGLE ÉTHIQUE FONDAMENTALE :
# Ce service traite UNIQUEMENT la lumière, les couleurs et l'ambiance.
# Toute modification du corps ou du visage est strictement interdite.
```

---

## Flux utilisateur complet à implémenter

```
1. Onboarding (3 slides) → Register/Login
2. Home : Feed preview vide + CTA "Créer mon feed"
3. Import : Sélection photos (galerie) → Upload
4. Style : Choisir parmi 9 styles (ou écrire librement)
5. Analyse : Progress screen animé (4 étapes visuelles)
   - "Analyse de tes photos..."
   - "Détection des meilleures..."
   - "Application du style..."
   - "Génération du feed..."
6. Résultat : Feed preview + 3 variantes
7. Ajustement : Swap / drag & drop manuel
8. Export : Téléchargement haute résolution
```

---

## Priorités de développement (sprints suggérés)

**Sprint 1 — Fondations**

- Setup Expo + Supabase Auth + Navigation
- Design system complet (thème, composants de base)
- Écran import + galerie picker
- Fichiers `.env.example` (mobile + backend) et doc des variables

**Sprint 2 — Pipeline IA**

- Backend FastAPI + scoring GPT-4o Vision
- CLIP deduplication
- Color grading Pillow (3 styles d'abord)
- Validation des uploads (type MIME, magic bytes, taille max) + rate limiting API

**Sprint 3 — Feed Generator**

- Algorithme de disposition grille
- FeedGrid component + drag & drop
- 3 variantes automatiques
- Gestion erreurs / retry (upload par batch, timeouts OpenAI)

**Sprint 4 — Polish**

- Les 9 styles visuels complets
- Direction artistique texte libre
- Export ZIP
- Animations + haptics
- Tests iPhone 15 + Pixel 8
- Écran chargement IA détaillé (étapes + estimation de temps)
- Notifications push (`expo-notifications`) quand le feed est prêt (job async ou webhook)

**Sprint 5 — Monétisation, conformité & release**

- Freemium (ex. gratuit : 1 feed/mois, 9 photos max, watermark ; premium : limites levées)
- Politique de rétention : suppression automatique des originaux / dérivés après X heures (cron + Supabase Storage lifecycle)
- Mode offline : message clair, désactivation des actions nécessitant le réseau, file d'upload reportée si possible
- CI : Jest (RN) + Pytest (FastAPI) ; EAS Build (`eas.json`) pour `.ipa` / `.apk`
- Metadata stores + textes de permissions (voir section dédiée)

---

## Points d'attention performance

- Upload des images en batch de 5 (éviter timeout)
- Cache des résultats d'analyse dans Supabase (éviter re-scoring)
- Afficher des thumbnails compressées dans l'UI, exporter en haute résolution
- Traitement IA côté backend uniquement (jamais sur device)
- Timeout API : 60s max par lot de 5 photos

---

## Compléments — Robustesse, tests & infra

### Gestion des erreurs & retry

- **OpenAI / GPT-4o** : retry exponentiel (ex. 3 tentatives), distinction timeout vs erreur 429 vs erreur serveur ; message utilisateur actionnable ("Réessayer", "Réduire le nombre de photos").
- **Upload multipart** : reprendre le batch suivant en cas d'échec partiel ; idempotency key par session d'analyse pour éviter doubles traitements.
- **TanStack Query** : `retry` configuré par endpoint ; état global "échec réseau" avec bouton rafraîchir.

### Tests

- **Mobile** : Jest + `@testing-library/react-native` ; smoke tests sur écrans critiques (onboarding, import vide, erreur API).
- **Backend** : Pytest + `httpx.AsyncClient` pour les routes ; mocks OpenAI/CLIP en CI pour ne pas consommer de quota.

### Variables d'environnement

Créer **`.env.example`** à la racine `feedai/` et **`backend/.env.example`** avec au minimum :

- `EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_ANON_KEY`
- `SUPABASE_SERVICE_ROLE_KEY` (backend uniquement, jamais dans l'app)
- `OPENAI_API_KEY`
- `API_BASE_URL` (app → FastAPI)
- `RATE_LIMIT_PER_MINUTE` (backend)
- `RETENTION_HOURS` (suppression médias)
- Clés EAS / identifiants si nécessaire pour les builds (sans secrets réels dans le repo)

### CI/CD — EAS Build

- Fichier **`eas.json`** : profils `development`, `preview`, `production` (iOS + Android).
- Pipeline (GitHub Actions ou équivalent) : lint + tests → `eas build` sur tags ou branche `main`.
- Ne pas committer les keystores ; utiliser les credentials EAS.

### Gestion offline

- Détecter la connectivité (`@react-native-community/netinfo` ou équivalent Expo).
- **Sans réseau** : bannière ou écran dédié ; lecture du cache React Query si disponible ; pas de lancement d'analyse ; uploads en pause avec reprise automatique au retour en ligne.

---

## Compléments — Produit

### Freemium

- Définir explicitement les limites **gratuit** vs **premium** (ex. gratuit : 1 feed/mois, max 9 photos export, watermark obligatoire ; premium : plus de photos, pas de watermark, variantes illimitées ou quota mensuel).
- Porter les limites côté **backend** (source de vérité) + reflet UI (badges, paywall).

### Notifications push

- `expo-notifications` : demander la permission au bon moment (après valeur perçue, ex. fin d'onboarding).
- Notification **"Ton feed est prêt !"** lorsque le traitement long se termine (nécessite jobs async côté backend ou polling avec push trigger).

### Onboarding personnalisé

- Après les 3 slides (ou en 4e étape) : question **type de contenu** (sport, voyage, lifestyle, etc.) pour **pré-sélectionner** un style visuel et pré-remplir le champ "direction artistique".

### Écran de chargement IA détaillé

- Afficher les **4 étapes réelles** du pipeline avec progression (pourcentage ou segments), **temps estimé** dynamique (basé sur nombre de photos / batches), et possibilité de **quitter** avec notification à la fin.

---

## Compléments — Sécurité

### Rate limiting

- Limiter par **IP** et/ou **user_id** (après auth) les routes coûteuses (`/api/analyze`, appels OpenAI) pour limiter les abus et les coûts.

### Validation des images

- Vérifier **Content-Type**, **magic bytes**, dimensions max, taille fichier max ; rejeter tout non-image avant stockage ou appel modèle.

### Politique de rétention des données

- Documenter et implémenter : suppression des **originaux** et **rendus** après **X heures** (configurable), sauf si l'utilisateur a explicitement sauvegardé un projet (selon produit).
- Traces en base : date de suppression prévue, job de nettoyage.

---

## Compléments — Publication (stores & permissions)

### App Store / Play Store — metadata (checklist)

- **Nom**, **sous-titre**, **description courte/longue** (mettre en avant : harmonisation du feed, styles, sans retouche visage).
- **Mots-clés** (App Store) : Instagram, feed, photo, aesthetic, grid, etc.
- **Captures** : onboarding, import, grille 3×3, choix de style, export.
- **Politique de confidentialité** URL + mention traitement IA et durée de conservation des médias.

### Permissions — textes à prévoir

**iOS (`Info.plist` / `app.config` Expo)**

- `NSPhotoLibraryUsageDescription` : expliquer que l'app accède à la photothèque pour **sélectionner** les photos à styliser et générer le feed (pas de collecte cachée).
- `NSPhotoLibraryAddUsageDescription` si sauvegarde dans l'album : expliquer l'**export** des images traitées.
- `NSCameraUsageDescription` uniquement si capture caméra activée (sinon omettre ou ne pas demander).

**Android (`AndroidManifest` / plugins Expo)**

- `READ_MEDIA_IMAGES` / `READ_EXTERNAL_STORAGE` (selon SDK) avec justification utilisateur alignée sur la sélection et l'export.
- Notifications : canal et permission `POST_NOTIFICATIONS` (Android 13+).

### Configuration EAS

- Fichier **`eas.json`** versionné avec profils de build, `cli.version` cohérente, et variables sensibles injectées via **EAS Secrets** plutôt que fichiers locaux.

---

## Démarrage immédiat (ordre d'exécution pour Cursor)

1. Créer la structure du projet Expo avec `npx create-expo-app feedai --template tabs`.
2. Installer les dépendances (Expo Router, Zustand, NativeWind, Reanimated, Moti, etc.).
3. Configurer le thème (`constants/theme.ts`) et les polices Google.
4. Implémenter l'**onboarding animé** (3 slides + navigation vers auth).
