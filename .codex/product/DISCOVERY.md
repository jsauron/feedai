# FeedAI — Discovery produit

Document vivant pour l’agent **@pm** : parcours utilisateur, écarts spec/code, priorisation.
Régénérer la partie auto : `python scripts/product-discovery.py --write`

<!-- AUTO:START -->
_Généré le 2026-05-15 — lancer `python scripts/product-discovery.py --write` pour rafraîchir._

### Écrans (Expo Router)

- `/auth/callback`
- `/feed/[id]`
- `/feed/export`
- `/feed/publish`
- `/import`
- `/index`
- `/login`
- `/register`
- `/welcome`
- `/analyze`
- `/feed/[id]`
- `/feed/export`
- `/feed/publish`
- `/styles`
- `/profile`

### API (FastAPI)

- `POST /api/analyze`
- `POST /api/captions`
- `POST /api/generate-feed`

### Stores Zustand

- `feedStore.ts`
- `photoStore.ts`
- `publishStore.ts`
<!-- AUTO:END -->

## Persona principal

**Créateur Instagram occasionnel** — veut un feed cohérent sans passer des heures en Lightroom ; accepte un style global IA tant que le visage/corps ne sont pas retouchés.

## Parcours cible (happy path)

```mermaid
flowchart LR
  A[Welcome / Auth] --> B[Import photos]
  B --> C[Choix style]
  C --> D[Analyse IA]
  D --> E[Feed généré]
  E --> F[Viewer / captions]
  E --> G[Export / Publish]
  E --> H[Ré-appliquer style]
```

| Étape | Écran(s) | Statut | Notes PM |
|-------|----------|--------|----------|
| Onboarding | `welcome`, `login`, `register` | Partiel | Vérifier clarté valeur vs spec 3 slides |
| Import | `import` | OK | Batch, métadonnées EXIF carrousels |
| Style | `styles` | OK | Mode `?feedId=` ré-analyse |
| Analyse | `analyze` | OK | Progress + erreurs réseau |
| Feed | `(tabs)/feed/[id]` | OK | Variantes, swap, viewer |
| Export | `feed/export` | OK | Watermark = préfixe ZIP |
| Profil / historique | `profile` | OK | Liens ré-analyse |

## Gaps découverts (à prioriser)

| Priorité | Gap | Impact utilisateur |
|----------|-----|-------------------|
| P1 | Routes dupliquées `app/feed/*` vs `(tabs)/feed/*` | Navigation confuse, maintenance double |
| P1 | `originalUri` absent sur anciens feeds | Pas d’avant/après long press |
| P2 | Watermark visuel sur image (pas seulement nom fichier) | Attente « marque » sur export |
| P2 | Paywall / quotas premium non branchés UI | Monétisation (@ecommerce) |
| P3 | Onboarding 3 slides animés (spec) vs écran actuel | Première impression |

## Critères d’acceptation (template @pm)

Pour toute nouvelle feature, l’agent @pm doit livrer avant le code :

1. **Job utilisateur** : « En tant que… je veux… afin de… »
2. **Parcours** : écrans touchés + entrées/sorties
3. **Hors scope** : ce qu’on ne fait pas dans ce sprint
4. **Métrique succès** : ex. temps jusqu’au premier feed exporté
5. **Règle éthique** : confirmé (pas de retouche visage/corps)

## Questions discovery (checklist auto)

À chaque session feature, @pm répond :

- [ ] Le parcours est-il atteignable en &lt; 5 taps depuis l’accueil ?
- [ ] Chaque écran a-t-il un état vide, loading et erreur actionnable ?
- [ ] Le copy correspond-il à l’UI réelle (pas de « onglet ci-dessous » fantôme) ?
- [ ] La spec `CURSOR_PROMPT_FEEDAI.md` est-elle alignée avec les routes scannées ?
- [ ] Conflit Architecte vs scope MVP : trancher explicitement
