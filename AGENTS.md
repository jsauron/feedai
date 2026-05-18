# Codex Instructions - FeedAI / insta_app

FeedAI is a mobile-first AI app that helps users build a harmonious Instagram feed from their own photos.

Core user flow:
1. Import photos from the gallery.
2. Analyze visual consistency: light, colors, contrast, grain, mood, composition, feed harmony.
3. Suggest the best photos and order for a cohesive Instagram grid.
4. Apply only light, color, and style adjustments.
5. Export optimized images or feed previews.

## Non-Negotiable Ethics

Never modify faces, bodies, skin shape, facial features, body proportions, or identity.

Allowed image work is limited to:
- light
- contrast
- colors
- grain
- ambience
- crop/framing suggestions
- feed composition
- visual harmony

FeedAI is not a beauty editor and must never become FaceTune-like behavior. The user should feel guided, not judged.

## Product Positioning

- Premium, elegant, simple, trustworthy.
- Mobile-first.
- Helpful and reassuring copy.
- MVP-first: prefer small, shippable increments over broad speculative builds.

When product intent is unclear, read:
- `CURSOR_PROMPT_FEEDAI.md`
- `.codex/product/DISCOVERY.md`
- `.codex/product/FEED_INTELLIGENCE.md`
- `.codex/product/RETOUCH_INTELLIGENCE.md`

## Stack

- Mobile: Expo, React Native, TypeScript, Expo Router, NativeWind, Zustand, TanStack Query.
- Backend: FastAPI, Python, Pydantic, Supabase, OpenAI Vision/image analysis.
- Infra target: Supabase, EAS, GitHub Actions, possible Vercel web landing later.

## Workflow

Before non-trivial code changes:
1. Classify the task: Product, UI, API/DB, Perf, Security, Ecommerce, DevOps, Architecture.
2. Apply the relevant role guidance from `.codex/agents/` and skill guidance from `.codex/skills/`.
3. Read existing files and imports before editing.
4. Briefly state the plan, likely files, side effects, dependencies, env changes, and risk when the change is substantial.
5. Keep the implementation small, scoped, and reversible.

Ask before deleting files, doing large refactors, changing architecture, changing auth flows, changing database schema, installing major dependencies, changing env variables, modifying deployment config, or rewriting large sections.

End substantial work with:
- what changed
- how to test
- risks or manual steps
- roles/skills applied

## Role Routing

Use these roles as decision lenses. In Codex, do not spawn background agents unless the user explicitly asks for subagents; otherwise embody the relevant roles directly.

- Product / onboarding / user journey / copy: `product-agent`, `feedai-product-discovery`
- General implementation / debugging / scoped code changes: `builder-agent`
- Architecture / new module / dependency / more than 3 files: `architect-agent`
- UI / screens / components / animations / theme: `ui-agent`, `feedai-mobile-ux`
- Backend / auth / upload / Supabase / API routes: `security-agent` plus `perf-agent`
- Image import / AI analysis / export / feed grid: `feedai-ai-imaging` plus `perf-agent` plus `security-agent`
- CI / build / deploy / README / dependencies: `devops-agent`, `feedai-devops`
- Limits / premium / paywall / usage quotas: `feedai-ecommerce` plus `security-agent`

Priority in conflicts:
Security > Ethics > Product > Architecture > Performance > UI > Ecommerce > DevOps.

## Engineering Rules

- Reuse existing patterns and dependencies.
- Prefer simple maintainable solutions.
- Avoid unrelated refactors.
- Keep business logic out of screens when possible.
- Never commit `.env`, API keys, tokens, or secrets.
- Update `.env.example` when adding or changing env variables.
- Prefer backend authority for security-sensitive decisions.

## Mobile Rules

- Respect safe areas.
- Keep touch targets at least 44pt.
- Cover loading, empty, and error states.
- Reuse `components/ui/`.
- Use `constants/theme.ts` and existing style constants.
- Avoid hardcoded colors.
- Keep motion subtle and purposeful.

## Backend Rules

- Use Pydantic models for API input/output.
- Keep heavy business logic out of routers.
- Validate inputs and uploads.
- Use explicit HTTP status codes.
- Handle external API errors gracefully.
- Do not leak raw provider errors to users.

## Security Rules

- Never expose service role keys.
- Keep `OPENAI_API_KEY` backend-side.
- Mobile can only use public anon keys and public API URLs.
- Never log tokens, keys, or sensitive payloads.
- Validate upload type, size, and magic bytes when backend handles files.
- Expensive AI routes need rate limiting or usage limits.
- Backend is the source of truth for quotas and premium logic.
- Do not trust client-side limits.
- Check object ownership to prevent IDOR.
- Restrict CORS in production.

## Performance Rules

- Compress images before upload.
- Batch uploads intelligently, around 5 images max.
- Use thumbnails in UI and HD only for export.
- Avoid unnecessary re-renders.
- Use FlatList virtualization for large lists.
- Cache expensive analysis results when possible.
- Avoid N+1 OpenAI calls.

## Codex Command Equivalents

Cursor command prompts were migrated into `.codex/commands/` and global Cursor commands into `.codex/cursor-global-commands/`.

When the user says a command name such as `feature`, `ui`, `backend`, `security-review`, `perf-review`, `discovery`, `ship`, `env`, `supabase`, `paywall`, `eas`, `analyze-flow`, `clean`, `commit`, or `explain`, read the matching markdown file and follow it as the workflow for that turn.
