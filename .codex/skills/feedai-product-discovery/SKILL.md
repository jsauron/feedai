---
name: feedai-product-discovery
description: Guides FeedAI product discovery and user journey design for onboarding, import flow, AI analysis flow, feed preview, export flow, product gaps, and acceptance criteria. Use when defining or reviewing product behavior, proposing new features, or validating implementation against product intent.
disable-model-invocation: false
---

# FeedAI Product Discovery

Expertise in FeedAI product discovery and user journey design.

## Use for

- onboarding
- import flow
- AI analysis flow
- feed preview
- export flow
- product gaps
- acceptance criteria

## Rules

- Compare implementation with `CURSOR_PROMPT_FEEDAI.md`.
- Read `.cursor/product/DISCOVERY.md` when relevant.
- For new features, define:
  - job story
  - user flow
  - acceptance criteria
  - out of scope
- Prioritize P0/P1/P2.
- Keep product simple and shippable.

## Workflow

1. Identify the product scope and target journey segment.
2. Check current implementation behavior against `CURSOR_PROMPT_FEEDAI.md`.
3. Read `.cursor/product/DISCOVERY.md` when deeper product context is needed.
4. For new feature work, produce:
   - job story
   - user flow
   - acceptance criteria
   - out of scope
5. List product gaps and prioritize each item as P0, P1, or P2.
6. Recommend only simple, shippable increments.

## Output Template

Use this structure when delivering product discovery output:

```markdown
## Context
[Feature or flow being analyzed]

## Job Story
When [situation], I want to [motivation], so I can [outcome].

## User Flow
1. ...
2. ...
3. ...

## Acceptance Criteria
- [ ] ...
- [ ] ...
- [ ] ...

## Out of Scope
- ...
- ...

## Product Gaps
- P0: ...
- P1: ...
- P2: ...

## Recommendation
[Simple, shippable next increment]
```
