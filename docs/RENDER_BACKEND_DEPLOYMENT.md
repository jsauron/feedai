# Deployer le backend FeedAI sur Render

Ce guide explique comment mettre en production le backend FastAPI `backend/` sur Render, puis comment relier l'app Expo `feedai/` a cette API.

## Ce que Render va lancer

Le blueprint `render.yaml` cree un Web Service Render :

- service : `feedai-backend`
- runtime : Python 3.12.7
- dossier racine : `backend`
- build : `pip install --upgrade pip && pip install -r requirements.txt`
- start : `uvicorn main:app --host 0.0.0.0 --port $PORT --workers 1`
- healthcheck : `/health`

Le backend expose notamment :

- `GET /health` : etat API + presence de la cle OpenAI
- `GET /health/ai` : test actif OpenAI
- `POST /api/analyze`
- `POST /analyze` : alias compatible avec les prompts/outils externes
- `POST /api/preview-grade`
- `POST /api/generate-feed`
- `POST /api/captions`
- `POST /api/hashtags`
- `POST /api/account/delete`
- `GET /api/feature-flags`

## 1. Preparer Supabase

Avant Render, verifie Supabase :

1. `SUPABASE_URL` : Project Settings -> API -> Project URL.
2. `SUPABASE_ANON_KEY` : Project Settings -> API -> anon public key.
3. `SUPABASE_SERVICE_ROLE_KEY` : Project Settings -> API -> service_role secret key.
4. Les migrations RLS doivent etre appliquees.
5. Les buckets utilises par l'app doivent exister, au minimum selon le projet actuel : `photos`, `feeds`, `avatars`.

Important : la `SUPABASE_SERVICE_ROLE_KEY` ne va jamais dans l'app mobile. Elle doit rester uniquement dans Render.

## 2. Creer le service Render avec le blueprint

Dans Render :

1. Va dans **Dashboard -> New -> Blueprint**.
2. Connecte le repo GitHub `jsauron/feedai`.
3. Selectionne la branche de production, generalement `main`.
4. Render detecte `render.yaml`.
5. Cree le service.

Render va demander les variables marquees `sync: false`. Renseigne-les sans les mettre dans Git :

```text
OPENAI_API_KEY=sk-...
SUPABASE_URL=https://YOUR_PROJECT.supabase.co
SUPABASE_ANON_KEY=...
SUPABASE_SERVICE_ROLE_KEY=...
```

## 3. Verifier toutes les variables Render

Dans **Render -> feedai-backend -> Environment**, garde cette base :

```text
OPENAI_API_KEY=sk-...
ENVIRONMENT=production
REQUIRE_API_AUTH=true
SUPABASE_URL=https://YOUR_PROJECT.supabase.co
SUPABASE_ANON_KEY=...
SUPABASE_SERVICE_ROLE_KEY=...

CORS_ORIGINS=https://feedai.app
CORS_ALLOW_CREDENTIALS=false

ANALYZE_MAX_REQUESTS_PER_HOUR=120
CAPTIONS_MAX_REQUESTS_PER_HOUR=80
ANALYZE_RATE_LIMIT_WINDOW_SEC=3600
CAPTIONS_RATE_LIMIT_WINDOW_SEC=3600
OPENAI_MAX_CALLS_PER_DAY=500

FEEDAI_LOCAL_FIRST=true
CAPTIONS_PREFER_AI=false
SCORING_LOCAL_ONLY=false
OPENAI_REFINE_CAROUSELS=false
OPENAI_CURATE_FEED=false
RETOUCH_AI_ADVISOR=false

FEATURE_AI_ENABLED=true
FEATURE_NOTIFICATIONS_ENABLED=true
FEATURE_UPLOADS_ENABLED=true
FEATURE_PUBLISHING_ENABLED=true
FEATURE_BETA_ENABLED=false
```

Pour une app React Native native, CORS n'est pas le controle principal, mais il faut quand meme eviter `*` en production pour les usages web, docs et futures surfaces navigateur. Si tu n'as pas encore de domaine web, mets temporairement le domaine Render ou ton futur domaine public, puis remplace-le par `https://feedai.app`.

## 4. Deployer et tester le backend

Une fois le deploy termine, Render donne une URL du type :

```text
https://feedai-backend.onrender.com
```

Teste :

```bash
curl https://feedai-backend.onrender.com/health
curl https://feedai-backend.onrender.com/health/ai
```

Resultat attendu pour `/health` :

```json
{
  "status": "ok",
  "openai": {
    "configured": true,
    "test_url": "/health/ai"
  }
}
```

`/health/ai` doit renvoyer `200` si la cle OpenAI est valide, `503` si la connexion OpenAI echoue.

## 5. Relier l'app mobile au backend Render

Dans `feedai/.env`, remplace l'URL locale par l'URL Render :

```text
EXPO_PUBLIC_API_BASE_URL=https://feedai-backend.onrender.com
```

Puis relance Expo :

```bash
cd feedai
npx expo start --clear
```

Pour un build EAS/TestFlight, ajoute aussi la variable dans EAS Secrets ou dans ton profil d'environnement EAS :

```bash
eas secret:create --scope project --name EXPO_PUBLIC_API_BASE_URL --value https://feedai-backend.onrender.com
```

Variables EAS/Expo exactes a configurer pour TestFlight/App Store :

```text
EXPO_PUBLIC_API_BASE_URL=https://feedai-backend.onrender.com
EXPO_PUBLIC_SUPABASE_URL=https://YOUR_PROJECT.supabase.co
EXPO_PUBLIC_SUPABASE_ANON_KEY=your_anon_key
EXPO_PUBLIC_PRIVACY_POLICY_URL=https://feedai.app/privacy
EXPO_PUBLIC_TERMS_URL=https://feedai.app/terms
```

Les variables `EXPO_PUBLIC_*` sont embarquees cote app. C'est normal pour `SUPABASE_ANON_KEY`, mais ne jamais y mettre `OPENAI_API_KEY` ni `SUPABASE_SERVICE_ROLE_KEY`.

## 6. Checklist avant production

- Render deploy vert.
- `GET /health` renvoie `status: ok`.
- `GET /health/ai` renvoie `ok: true`.
- `ENVIRONMENT=production` sur Render.
- `REQUIRE_API_AUTH=true` sur Render.
- `SUPABASE_URL` et `SUPABASE_ANON_KEY` presents sur Render.
- `SUPABASE_SERVICE_ROLE_KEY` presente uniquement sur Render.
- `OPENAI_API_KEY` presente uniquement sur Render.
- `EXPO_PUBLIC_API_BASE_URL` pointe vers `https://...onrender.com` ou ton domaine API.
- Les migrations Supabase/RLS sont appliquees.
- Les buckets Supabase existent.
- Les quotas Render sont adaptes a l'usage reel.
- Les quotas OpenAI sont surveilles.
- Aucun `.env` n'est committe.

## 7. Points a ne pas oublier

Render fournit la variable `$PORT`. Ne mets pas un port fixe dans la commande de demarrage.

Le blueprint utilise `--workers 1` volontairement. Les limites d'usage actuelles sont en memoire par process ; plusieurs workers auraient chacun leur compteur. Quand l'app grossira, il faudra passer ces quotas dans Redis, Supabase ou une autre persistence centrale avant de scaler horizontalement.

Les instances gratuites Render peuvent s'endormir. Pour une app mobile en beta TestFlight, prefere au minimum un plan payant/starter afin d'eviter un premier appel tres lent.

Les endpoints d'analyse manipulent des images. Garde les limites de taille, type et lot : 5 images max par requete, validation Pillow, 8 a 12 MB max selon endpoint.

`/api/account/delete` utilise la service role key Supabase. C'est normal cote backend, mais cette route doit rester protegee par `REQUIRE_API_AUTH=true`.

`/health/ai` appelle OpenAI. Ne l'appelle pas toutes les secondes depuis un monitoring agressif, sinon tu ajoutes du bruit inutile. Le healthcheck Render doit rester sur `/health`.

Pour un domaine custom, ajoute par exemple `api.feedai.app` dans Render, configure le DNS, puis remplace :

```text
EXPO_PUBLIC_API_BASE_URL=https://api.feedai.app
CORS_ORIGINS=https://feedai.app
```

## 8. Rollback

Si un deploy Render casse :

1. Render -> service -> **Events** ou **Deploys**.
2. Ouvre le dernier deploy stable.
3. Clique **Rollback**.
4. Si le probleme vient d'une variable d'environnement, corrige-la puis **Manual Deploy -> Clear build cache & deploy**.

Si l'app mobile est deja publiee avec une mauvaise `EXPO_PUBLIC_API_BASE_URL`, il faut refaire un build EAS, car les variables `EXPO_PUBLIC_*` sont integrees au bundle au moment du build.
