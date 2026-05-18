---
name: feedai-ai-imaging
description: Provides expertise in ethical AI image analysis and Instagram feed harmony for FeedAI, including visual harmony scoring, palette and mood analysis, grid coherence, ranking, export consistency, and transformation boundaries. Use when implementing, reviewing, or guiding AI imaging, feed curation, analysis outputs, or export decisions.
disable-model-invocation: false
---

# FeedAI AI Imaging

Expertise in ethical AI image analysis and feed harmony.

## Focus on

- visual harmony scoring
- color palette analysis
- light/contrast/mood analysis
- feed grid coherence
- image ranking
- export consistency
- ethical transformation boundaries

## Rules

- Never modify bodies, faces, identity, skin shape, or physical appearance.
- Only suggest or apply light, colors, contrast, grain, ambience, and feed composition.
- Be transparent about what is being adjusted.
- Optimize for Instagram feed harmony, not beauty correction.

## Workflow

1. Define the task scope: analysis, ranking, feed ordering, or export.
2. Extract visual signals for each image:
   - palette compatibility and dominant tones
   - exposure, contrast, and lighting quality
   - mood consistency (warm/cool, soft/hard, vivid/muted)
3. Score harmony at two levels:
   - per-image quality and style fit
   - cross-image coherence in a 3xN feed context
4. Rank or reorder images to maximize grid coherence while preserving variety.
5. If adjustments are suggested/applied, keep them within ethical boundaries:
   - light, colors, contrast, grain, ambience, composition only
   - no body/face/identity or physical appearance edits
6. Verify export consistency:
   - stable look across selected images
   - no outlier color casts or contrast jumps
   - transparent summary of applied adjustments

## Output Template

Use this structure when delivering FeedAI AI imaging analysis or implementation guidance:

```markdown
## Scope
[Analysis, ranking, feed curation, or export workflow]

## Visual Signals
- Palette:
- Light/contrast:
- Mood:
- Composition:

## Harmony Assessment
- Per-image notes:
- Grid coherence notes:
- Outliers:

## Ranking / Ordering
1. ...
2. ...
3. ...

## Allowed Adjustments
- [ ] Light
- [ ] Colors
- [ ] Contrast
- [ ] Grain
- [ ] Ambience
- [ ] Feed composition

## Ethical Guardrails Check
- [ ] No body modifications
- [ ] No face modifications
- [ ] No identity changes
- [ ] No skin shape/physical appearance edits

## Export Consistency Check
- [ ] Palette continuity across feed
- [ ] Consistent mood and contrast profile
- [ ] Transparent adjustment summary included
```
