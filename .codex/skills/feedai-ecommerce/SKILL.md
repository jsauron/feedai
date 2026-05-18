---
name: feedai-ecommerce
description: Provides expertise in FeedAI monetization across freemium limits, premium plans, paywall behavior, watermarking, export limits, and usage quotas. Use when defining or reviewing premium gating, quota enforcement, limit messaging, or future Stripe integration.
disable-model-invocation: false
---

# FeedAI Ecommerce

Expertise in FeedAI monetization.

## Focus on

- freemium limits
- premium plans
- paywall
- watermark
- export limits
- usage quotas
- Stripe if added later

## Rules

- Backend is the source of truth.
- UI only reflects backend limits.
- No dark patterns.
- Explain limits early and clearly.
- Value before paywall.
- Never trust client-side premium state alone.
- Keep premium checks and quotas enforced server-side on every protected action.
- If Stripe is added later, isolate provider-specific logic behind a billing service boundary.

## Workflow

1. Identify the monetization surface involved: limit gate, premium feature, watermark/export restriction, or quota consumption.
2. Verify backend enforcement first:
   - plan eligibility
   - quota counters and reset windows
   - export or watermark rules
3. Verify API contracts expose only the minimum state needed by clients (no trust in client-only premium flags).
4. Ensure UI behavior mirrors backend responses and communicates limits early, clearly, and without pressure tactics.
5. Confirm users get useful value before hard paywall moments.
6. For Stripe-related work, keep checkout/webhook/provider details in a dedicated billing layer and keep app logic provider-agnostic.
7. Define edge cases: offline mode, stale client state, race conditions on quota decrement, and retries.
8. Provide measurable acceptance criteria and test cases for both free and premium paths.

## Output Template

Use this structure when delivering FeedAI ecommerce output:

```markdown
## Scope
[Flow, screen, endpoint, or quota system analyzed]

## Monetization Model
- Free tier: ...
- Premium tier(s): ...
- Gate type: quota | feature lock | watermark | export limit

## Backend Truth Checks
- [ ] Backend enforces eligibility.
- [ ] Backend enforces quotas and reset rules.
- [ ] Backend decides watermark/export restrictions.
- [ ] Client cannot unlock premium behavior by local state changes.

## UX & Ethics Checks
- [ ] Limits are explained early and clearly.
- [ ] Users get value before paywall.
- [ ] No dark patterns in copy or flow.

## Stripe Readiness (if in scope)
- Billing provider logic isolated behind service boundary.
- Webhook-driven source of truth for subscription status.
- Idempotent handling for billing events.

## Acceptance Criteria
- [ ] Free path behavior is correct.
- [ ] Premium path behavior is correct.
- [ ] Quota exhaustion behavior is correct.
- [ ] Error states are actionable and non-deceptive.

## Risks
- ...

## Recommended Next Step
...
```
