# FeedAI (insta_app)

Application mobile **FeedAI** — styliste visuel IA pour Instagram (React Native + Expo).

La spécification complète du produit et de la stack se trouve dans [`CURSOR_PROMPT_FEEDAI.md`](./CURSOR_PROMPT_FEEDAI.md).

## Démarrage

```bash
cd feedai
npm install
npx expo start
```

## Publier sur GitHub

Après `gh auth login` :

```bash
gh repo create feedai --private --source=. --remote=origin --push
```

(Adapte le nom du dépôt si besoin ; le dépôt Git est à la racine de ce dossier `insta_app`.)
