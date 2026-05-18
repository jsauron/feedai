# FeedAI — Retouche professionnelle

## Moteur

`backend/services/retouch_engine.py` — local, déterministe (Pillow/NumPy).

## Doctrine

`backend/services/retouch_prompts.py` — règles mode / design / éditorial / N&B.

## Pipeline

1. Preset style (`style_presets.py` ↔ `feedai/constants/styles.ts`)
2. Direction artistique (mots-clés : « noir et blanc », « grain », « Kinfolk »…)
3. Option `RETOUCH_AI_ADVISOR=true` — affine les deltas (1 appel OpenAI / photo)

## Styles N&B

- `minimal_parisian` — N&B doux parisien
- `editorial_bw` — N&B magazine, contraste + vignette

## Éthique

Lumière, couleur, grain uniquement — jamais visage/corps.
