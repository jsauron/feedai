---
name: feedai-security
description: Provides expertise in FeedAI security across Supabase auth, SecureStore, API protection, upload validation, IDOR prevention, secrets management, rate limiting, RLS, and environment variables. Use when implementing, reviewing, or hardening FeedAI backend/mobile security behaviors.
disable-model-invocation: false
---

# FeedAI Security

Expertise in FeedAI security.

## Focus on

- Supabase auth
- SecureStore
- API protection
- upload validation
- IDOR prevention
- secrets management
- rate limiting
- RLS
- environment variables

## Rules

- Never expose service role keys.
- Never expose OPENAI_API_KEY in mobile.
- Validate file size and type.
- Restrict CORS in production.
- Backend validates premium/usage limits.
- Do not log sensitive data.
- Update .env.example when needed.

## Workflow

1. Identify security surface: auth, API route, upload pipeline, storage policy, or env/config handling.
2. Verify secrets boundaries:
   - service role keys remain backend-only
   - OPENAI_API_KEY remains backend-only
   - mobile only uses safe public keys and URLs
3. Validate request protections:
   - enforce auth and ownership checks to prevent IDOR
   - apply rate limiting on expensive/sensitive routes
   - restrict CORS in production
4. Validate upload safety:
   - check file type and size before processing
   - reject invalid files with actionable errors
5. Verify data-layer protections:
   - ensure RLS policies cover read/write paths
   - keep backend as source of truth for premium/usage limits
6. Verify operational hygiene:
   - do not log sensitive data (tokens, keys, raw secrets)
   - update `.env.example` when env variables change

## Output Template

Use this structure when delivering FeedAI security reviews or implementation plans:

```markdown
## Scope
[Feature, route, or flow being secured]

## Threats Considered
- Auth/session misuse:
- IDOR risk:
- Secret exposure risk:
- Upload abuse risk:
- Abuse/DoS risk:

## Security Checks
- [ ] Supabase auth validated
- [ ] SecureStore usage validated (mobile)
- [ ] API protection and ownership checks in place
- [ ] Upload size/type validation in place
- [ ] Rate limiting applied where needed
- [ ] RLS coverage verified
- [ ] CORS restricted in production
- [ ] Sensitive data not logged
- [ ] `.env.example` updated if env changed

## Findings
- Critical:
- High:
- Medium:
- Low:

## Recommended Fixes
1. ...
2. ...
3. ...
```
