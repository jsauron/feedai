---
name: feedai-performance
description: Provides expertise in FeedAI performance across image processing, upload flow, AI analysis efficiency, and mobile rendering. Use when optimizing image compression, upload batching, OpenAI timeout/retry behavior, thumbnail vs HD export, React Query caching, Zustand selectors, or FlatList virtualization.
disable-model-invocation: false
---

# FeedAI Performance

Expertise in FeedAI performance.

## Focus on

- image compression
- upload batching
- AI analysis cost
- OpenAI timeout/retry
- thumbnail vs HD export
- React Query cache
- Zustand selectors
- FlatList virtualization

## Rules

- Batch uploads around 5 images max.
- Compress client images before upload.
- Avoid full-res images in UI.
- Cache analysis results when possible.
- Avoid N+1 OpenAI calls.
- Keep scroll smooth on mid-range devices.

## Workflow

1. Identify the bottleneck domain: network, AI cost/latency, or UI rendering.
2. Verify image pipeline defaults: pre-upload compression, thumbnail usage in lists, HD only when required.
3. Check upload behavior: batch size around 5 images and resilient retry handling.
4. Audit AI analysis flow for duplicated requests and N+1 OpenAI call patterns.
5. Verify timeout and retry strategy for OpenAI calls to avoid premature failures and runaway retries.
6. Check caching and state usage:
   - React Query keys are stable and cache results reused.
   - Zustand selectors are narrow to prevent unnecessary re-renders.
7. Validate list performance with FlatList virtualization settings and smooth scrolling on mid-range devices.
8. Propose minimal, measurable fixes and include verification steps.

## Output Template

Use this structure when reporting FeedAI performance work:

```markdown
## Scope
[Screen, flow, or service analyzed]

## Findings
- Bottleneck: ...
- Impact: ...

## Applied Rules
- [x] Batch uploads around 5 images max.
- [x] Compress client images before upload.
- [x] Avoid full-res images in UI.
- [x] Cache analysis results when possible.
- [x] Avoid N+1 OpenAI calls.
- [x] Keep scroll smooth on mid-range devices.

## Changes
1. ...
2. ...
3. ...

## Validation
- Metric/observation: ...
- Test steps: ...
- Residual risk: ...
```
