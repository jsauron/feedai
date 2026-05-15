# FeedAI — Intelligence feed (référence)

Prompts centralisés : `backend/services/feed_prompts.py`  
Curation grille : `backend/services/feed_curator.py`  
Pipeline : analyse → grading → generate-feed → variante 1 curator.

## Variables optionnelles

| Variable | Défaut | Effet |
|----------|--------|--------|
| `OPENAI_REFINE_CAROUSELS` | false | Raffinement carrousels par IA |
| `OPENAI_CURATE_FEED` | false | Réordonnancement grille par IA (1 appel) |

## Variantes feed

1. **Pinterest** — rythme portrait/selfie/animal/paysage + accroche + carrousels espacés  
2. **Score** — meilleurs overall en premier  
3. **Exposition** — alternance clair/sombre sur base curator  

## Règle éthique

Uniquement lumière, contraste, couleurs, grain — jamais visage/corps.
