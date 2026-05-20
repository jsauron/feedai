# Protocole de test FeedAI — iPhone (Expo Go)

## Prérequis

- Mac + iPhone sur le **même Wi‑Fi**
- **Expo Go** installé (App Store)
- Fichiers configurés :
  - `feedai/.env` → `EXPO_PUBLIC_API_BASE_URL=<URL_API_LOCALE_MAC>`
  - `backend/.env` → `OPENAI_API_KEY` (optionnel)

Trouver l’IP du Mac :

```bash
ipconfig getifaddr en0
```

---

## Démarrage (2 terminaux)

### Terminal A — Backend

```bash
cd insta_app/backend
source .venv/bin/activate
uvicorn main:app --reload --host 0.0.0.0 --port 8000
```

Attendu : `Application startup complete.`

### Terminal B — App

```bash
cd insta_app/feedai
npx expo start
```

Ouvre **Expo Go** → scan QR **dans Expo Go** (pas l’app Appareil photo).

Si échec réseau : `npx expo start --tunnel`

---

## Vérifications rapides (Mac)

```bash
curl <URL_API_LOCALE_MAC>/health
curl <URL_API_LOCALE_IPHONE>/health
```

Les deux doivent renvoyer `{"status":"ok"}`.

---

## Checklist fonctionnelle

| # | Action | Résultat attendu | ✓ |
|---|--------|------------------|---|
| 1 | Onboarding → Passer ou finir | Écran auth | |
| 2 | Connexion Supabase ou « Continuer sans compte » | Tabs visibles | |
| 3 | Importer → 5–10 photos | Grille thumbnails | |
| 4 | Styles → choisir preset → Générer | Écran analyse | |
| 5 | Analyse termine | Grille 3×3 | |
| 6 | Terminal A pendant étape 5 | `POST /api/analyze` **200** + `POST /api/generate-feed` **200** | |
| 7 | Terminal B pendant étape 5 | `health ← 200`, `analyze ← 200` | |
| 8 | Tap photo → swap | Ordre change | |
| 9 | Variantes 1/2/3 | Grille change | |
| 10 | Publier sur Instagram | Guide + partage | |
| 11 | Exporter → ZIP ou copier ordre | Fichier / presse-papiers | |
| 12 | Kill app → rouvrir | Feed toujours présent | |

---

## En cas d’erreur

| Symptôme | Cause probable | Action |
|----------|----------------|--------|
| `analyze ← 500` | Bug backend | Lire traceback **Terminal A** |
| `Internal Server Error` sans détail | Ancienne version | `git pull`, redémarrer uvicorn |
| Bloqué sur analyse | URL API locale inaccessible dans `.env` | IP Mac dans `feedai/.env`, relancer Expo |
| Rien dans Terminal A | iPhone n’atteint pas le Mac | Même Wi‑Fi, firewall, `--tunnel` |
| `Connexion impossible` | Backend arrêté | Relancer uvicorn |
| Toutes photos rejetées | Scoring strict | Réessayer avec d’autres photos |

---

## Limitations Expo Go

- Notifications planifiées : limitées
- Certaines fonctions galerie : build natif recommandé plus tard (EAS)

---

## Après les tests

Note : ce qui a bloqué, ce qui a plu, vitesse perçue. Prochaine étape dev : sync Supabase cloud.
