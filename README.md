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
