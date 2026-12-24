# FeedAI Studio

**Prépare ta prochaine grille Instagram à partir de tes propres photos.** FeedAI compare la lumière, les couleurs et la composition des images, puis propose une sélection et un ordre de publication. Tu peux prévisualiser le résultat avant d’exporter tes photos.

## Été en Sicile

Neuf photos passent de la galerie à une grille de trois colonnes. Pour la photo du voilier, on choisit une légende parmi trois propositions. Le calendrier indique ensuite quand publier chaque photo. FeedAI envoie un rappel et tu finalises la publication dans Instagram.

<p align="center">
  <img src="docs/screens/import.jpg" width="47%" alt="Sélection de neuf photos dans la galerie">
  <img src="docs/screens/feed.jpg" width="47%" alt="Grille Instagram réorganisée autour du voilier">
</p>
<p align="center">
  <img src="docs/screens/captions.jpg" width="47%" alt="Choix entre trois légendes pour le voilier">
  <img src="docs/screens/planning.jpg" width="47%" alt="Trois publications planifiées avec rappels">
</p>

*Maquettes illustratives avec des photos générées par IA et un calendrier fictif.*

## De la galerie à la grille

1. **Importe jusqu’à 50 photos** depuis ta galerie. Tu peux mélanger portraits, paysages et photos de détails.
2. **Choisis une direction visuelle.** Sélectionne un style ou conserve le rendu d’origine.
3. **Compare les images.** FeedAI analyse les tons, le contraste et le cadrage pour repérer les photos qui fonctionnent ensemble.
4. **Prévisualise la grille.** Vérifie par exemple comment une photo claire s’intègre entre deux scènes plus sombres. Les retouches portent sur la lumière, les couleurs, le contraste et le grain. Elles préservent les visages et les corps.
5. **Prépare tes publications.** Consulte les suggestions de légendes et de hashtags, puis exporte les images que tu souhaites publier.

## Applied AI & Multimodal Intelligence

Pourquoi placer le voilier entre deux portraits de Sicile ? Une photo peut être réussie et pourtant répéter celle qui la précède. FeedAI évalue chaque image, puis compose la grille en tenant compte des photos déjà placées.

```mermaid
flowchart TD
    A["Photos et direction artistique · Expo"] --> B["Analyse par photo · FastAPI"]
    B -->|Si activée et disponible| C["Vision multimodale · image et consignes"]
    B -->|Sans appel externe| D["Mesures visuelles · NumPy et Pillow"]
    C -->|En cas d’échec| D
    C --> E["Scores et catégorie"]
    D --> E
    E --> F["Sélection et regroupement en carrousels"]
    F --> G["Ordre recommandé, rythme visuel ou chronologie"]
    G --> H["Prévisualisation et choix de la grille"]
    H --> I["Légendes selon le ton et suggestions de hashtags"]
```

### De la photo à la recommandation

| Étape | Méthode |
|---|---|
| [Analyse multimodale](backend/services/ai_scorer.py) | Le modèle reçoit l’image et la direction artistique. Si l’appel est désactivé, indisponible ou échoue, le [calcul sur le serveur](backend/services/local_vision.py) estime notamment la netteté par la variance du laplacien, le contraste par la dispersion de la luminance et la saturation par les écarts entre canaux. |
| [Sélection](backend/services/photo_selection.py) | Le filtre combine qualité globale et netteté. Il garde au moins 90 % du lot pour laisser du choix. Les [regroupements](backend/services/photo_clustering.py) identifient les séries qui peuvent partager un carrousel. |
| [Classement](backend/services/feed_curator.py) | À chaque position, l’algorithme glouton favorise la variété des catégories et pénalise deux carrousels consécutifs. Une variante conserve la chronologie. Une autre alterne les sujets. |
| [Personnalisation](backend/services/caption_generator.py) | Le style, la catégorie et le ton guident les propositions de légendes. Par défaut, le serveur utilise des formulations locales. Le mode multimodal peut aussi prendre en compte la photo. Les [hashtags](backend/services/hashtag_suggest.py) sont sélectionnés séparément. |

### Maîtrise des appels IA et tests

L’application [envoie les photos par lots de cinq](feedai/lib/api.ts) et [réutilise les aperçus de style](feedai/lib/style-preview-cache.ts). Un lot peut entraîner plusieurs appels au modèle. Pour limiter leur coût, le serveur [réduit les images](backend/services/image_tokens.py) à 512 pixels maximum sur le grand côté avant l’analyse multimodale. Le [routage par tâche](backend/services/ai_router.py) tient compte du [plafond quotidien configurable](backend/services/usage_limits.py), comptabilisé en mémoire par processus.

Les tests vérifient notamment [la sélection](backend/tests/test_photo_selection.py), [le rythme de la grille](backend/tests/test_feed_rhythm.py), [le respect du ton en cas de repli](backend/tests/test_caption_generator.py) et [les limites de requêtes](backend/tests/test_usage_limits.py). Le choix esthétique final reste entre tes mains.

## Lancer le projet en local

Prévois Python 3.12, Node.js avec npm et un projet Supabase de développement. Vérifie les prérequis des [migrations SQL](supabase/migrations) avant de les appliquer dans l’ordre chronologique.

### API FastAPI

Depuis la racine du dépôt, prépare l’environnement Python.

```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
```

Dans `backend/.env`, renseigne `SUPABASE_URL` et `SUPABASE_ANON_KEY`. Garde `REQUIRE_API_AUTH=true`. Configure `OPENAI_API_KEY` pour les fonctions IA et réserve `SUPABASE_SERVICE_ROLE_KEY` aux opérations serveur qui en ont besoin.

```bash
uvicorn main:app --reload --host 0.0.0.0 --port 8000
```

Vérifie [la santé de l’API](http://localhost:8000/health) et consulte [les routes disponibles](http://localhost:8000/docs).

### Application Expo

Dans un second terminal, depuis la racine du dépôt, prépare le client React Native.

```bash
cd feedai
npm ci
cp .env.example .env
```

Renseigne `EXPO_PUBLIC_SUPABASE_URL` et `EXPO_PUBLIC_SUPABASE_ANON_KEY` pour le même projet Supabase. Sur un téléphone connecté au même Wi-Fi, donne à `EXPO_PUBLIC_API_BASE_URL` l’adresse locale du Mac avec le port 8000, par exemple `http://192.168.1.42:8000`.

```bash
npx expo start
```

**Toute variable Expo préfixée par `EXPO_PUBLIC_` est lisible dans l’application.** Conserve les secrets dans l’environnement serveur et vérifie les politiques RLS de Supabase avant toute mise en production.

## Ressources

- [Tests sur iPhone](TESTING_IPHONE.md)
- [Déploiement du backend sur Render](docs/RENDER_BACKEND_DEPLOYMENT.md) et [configuration des services](render.yaml)
- [Préparation de TestFlight et de l’App Store](docs/TESTFLIGHT_APPSTORE_READINESS.md)
- [Site et pages légales](site)

<p align="center">Made with 🤍 by Jeanne Sauron</p>
