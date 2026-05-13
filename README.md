# FeedAI (insta_app)

Application mobile **FeedAI** — styliste visuel IA pour Instagram (React Native + Expo).

La spécification complète du produit et de la stack se trouve dans [`CURSOR_PROMPT_FEEDAI.md`](./CURSOR_PROMPT_FEEDAI.md).

## Démarrage

```bash
cd feedai
npm install
npx expo start
```

### Tester sur iPhone (important)

1. Installe **Expo Go** depuis l’App Store.
2. Lance `npx expo start` sur ton Mac (dans `feedai/`).
3. **Ouvre Expo Go**, puis scanne le QR **depuis Expo Go** (onglet *Home* → *Scan QR code*).
4. Ne scanne **pas** le QR avec l’app **Appareil photo** d’iOS : iOS peut ouvrir une autre app (ex. Doctolib) si un lien universel est intercepté.
5. Mac et iPhone sur le **même Wi‑Fi**. Si ça échoue : `npx expo start --tunnel`.
6. Simulateur iOS sur Mac : touche `i` dans le terminal Expo (nécessite Xcode).

## Publier sur GitHub

Dépôt : [github.com/jsauron/feedai](https://github.com/jsauron/feedai)

```bash
cd /Users/jeannesauron/code/jsauron/web_project/insta_app
git add .
git commit -m "Votre message"
git push origin main
```
