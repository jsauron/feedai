---
name: feedai-mobile-ux
description: Provides expertise in premium mobile UX for FeedAI, including dark premium interface, Instagram-like grid previews, hierarchy, mobile-first screens, robust loading/empty/error states, haptics, and theme consistency. Use when designing, reviewing, or implementing FeedAI mobile screens and components.
disable-model-invocation: false
---

# FeedAI Mobile UX

Expertise in premium mobile UX for FeedAI.

## Focus on

- dark premium interface
- Instagram-like grid previews
- clear hierarchy
- mobile-first screens
- loading states
- empty states
- error states
- haptics on key actions
- theme consistency

## Rules

- Use `constants/theme.ts`.
- Avoid hardcoded colors.
- Reuse components from `components/ui/`.
- Avoid unnecessary animations.
- Keep UI elegant, simple, and reassuring.

## Workflow

1. Identify whether the request is for a new screen, a component update, or a UX polish pass.
2. Start from `constants/theme.ts` tokens before choosing colors, spacing, and emphasis.
3. Build with reusable primitives from `components/ui/` first, and only add new UI components when needed.
4. Validate hierarchy and readability on mobile-first layouts (priority content first, clear CTA emphasis).
5. Ensure robust state coverage:
   - loading state
   - empty state
   - error state
6. Add haptics only on key actions (confirm, success, important toggles), and avoid noisy feedback.
7. Keep motion minimal and purposeful; remove decorative animations that do not improve clarity.

## Output Template

Use this structure when proposing or reviewing FeedAI mobile UX:

```markdown
## UX Intent
[What user outcome this screen/component supports]

## Visual Direction
- Dark premium interface choices:
- Hierarchy decisions:
- Theme consistency checks:

## Mobile Behavior
- Layout (mobile-first):
- Grid/preview behavior:
- Key interactions + haptics:

## State Coverage
- Loading:
- Empty:
- Error:

## Component Reuse
- Existing `components/ui/` used:
- New component needed (if any) and why:

## Validation Checklist
- [ ] Uses `constants/theme.ts`
- [ ] No hardcoded colors
- [ ] Reuses `components/ui/`
- [ ] Avoids unnecessary animations
- [ ] Keeps UI elegant, simple, and reassuring
```
