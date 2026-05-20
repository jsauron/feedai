# FeedAI (insta_app)

Application mobile **FeedAI** — styliste visuel IA pour Instagram (React Native + Expo + FastAPI).

Spécification produit : [`CURSOR_PROMPT_FEEDAI.md`](./CURSOR_PROMPT_FEEDAI.md)  
**Tests iPhone** : [`TESTING_IPHONE.md`](./TESTING_IPHONE.md)

## Structure du projet

```
insta_app/
├── backend/                 # API FastAPI (Python)
│   ├── main.py              # Point d'entrée + CORS + /health
│   ├── core/                # Configuration env centralisée
│   ├── routers/
│   │   ├── analyze.py       # POST /api/analyze
│   │   └── feed.py          # POST /api/generate-feed
│   ├── services/            # IA, color grading, limites
│   ├── models/              # Schémas Pydantic
│   ├── requirements.txt
│   └── .env.example         # OPENAI_API_KEY (backend uniquement)
│
├── feedai/                  # App Expo (React Native)
│   ├── app/                 # Routes Expo Router
│   │   ├── (auth)/          # Onboarding, login, register
│   │   ├── (tabs)/          # Home, import, styles, profile
│   │   ├── feed/            # Détail feed, export, publish
│   │   └── analyze.tsx      # Pipeline IA (écran chargement)
│   ├── components/          # UI, feed, import, auth
│   ├── stores/              # Zustand (photos, feeds, styles, publish)
│   ├── lib/                 # api, supabase, export, images
│   ├── constants/           # theme, styles visuels
│   └── .env.example         # Supabase + URL API (mobile)
│
├── TESTING_IPHONE.md        # Protocole de test iPhone
└── CURSOR_PROMPT_FEEDAI.md
```

## Backend API

```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
uvicorn main:app --reload --host 0.0.0.0 --port 8000
```

- Health local : `<LOCAL_API_URL>/health`
- Docs locales : `<LOCAL_API_URL>/docs`
- Sans `OPENAI_API_KEY` → scoring mock (suffisant pour tester)

## Déploiement Render

Le backend est prêt pour Render via [`render.yaml`](./render.yaml).

- Guide complet : [`docs/RENDER_BACKEND_DEPLOYMENT.md`](./docs/RENDER_BACKEND_DEPLOYMENT.md)
- Service : `feedai-backend`
- Root directory : `backend`
- Healthcheck : `/health`
- Start command : `uvicorn main:app --host 0.0.0.0 --port $PORT --workers 1`

Après déploiement, l’app mobile doit pointer vers l’URL Render :

```bash
EXPO_PUBLIC_API_BASE_URL=https://feedai-backend-hztk.onrender.com
```

Ne mets jamais `OPENAI_API_KEY` ni `SUPABASE_SERVICE_ROLE_KEY` dans `feedai/.env` ou dans une variable publique Expo.

## App mobile

```bash
cd feedai
cp .env.example .env   # puis éditer EXPO_PUBLIC_API_BASE_URL
npm install
npx expo start
```

**iPhone physique en dev** : utilise l'IP réseau du Mac dans `EXPO_PUBLIC_API_BASE_URL`, puis relance Expo.

## Parcours utilisateur

```
Onboarding → Auth → Import → Styles → Analyse → Feed → Export / Publier
```

## GitHub

https://github.com/jsauron/feedai
