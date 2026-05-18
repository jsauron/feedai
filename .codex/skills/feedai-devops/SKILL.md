---
name: feedai-devops
description: Expertise in FeedAI DevOps covering EAS builds, GitHub Actions, backend deployment, .env.example, healthcheck, CI, reproducible local setup, and README commands. Use when working on build pipelines, deployment workflows, CI configuration, environment variable docs, or local developer setup.
model: gpt-5.3-codex
disable-model-invocation: false
---

# FeedAI DevOps

Expertise in FeedAI DevOps.

## Focus on

- EAS builds
- GitHub Actions
- backend deployment
- .env.example
- healthcheck
- CI
- reproducible local setup
- README commands

## Rules

- Never commit secrets.
- Use EAS Secrets for mobile builds.
- Keep lockfiles committed.
- Document env vars without real values.
- CI should run lint and tests.
- Backend needs a healthcheck endpoint.

## Workflow

1. Identify scope: mobile build, CI workflow, backend deployment, or local setup.
2. Verify environment variable handling:
   - `.env.example` includes required keys without real values.
   - Sensitive values are stored in secure secret managers (including EAS Secrets for mobile).
3. Check CI coverage:
   - lint runs on changed code paths.
   - tests run in CI before merge.
4. Validate backend deployment readiness:
   - healthcheck endpoint exists and returns a stable success response.
   - deployment steps and required variables are documented.
5. Confirm reproducibility:
   - lockfiles are committed.
   - README commands are current and sufficient for local setup.
6. Propose minimal, auditable changes and include explicit verification steps.

## Output Template

Use this structure when reporting FeedAI DevOps work:

```markdown
## Scope
[Pipeline, deployment, or setup area changed]

## Applied Rules
- [x] Never commit secrets.
- [x] Use EAS Secrets for mobile builds.
- [x] Keep lockfiles committed.
- [x] Document env vars without real values.
- [x] CI should run lint and tests.
- [x] Backend needs a healthcheck endpoint.

## Changes
1. ...
2. ...
3. ...

## Validation
- CI checks: ...
- Healthcheck result: ...
- Local setup reproducibility check: ...

## Residual Risks
- ...
```
