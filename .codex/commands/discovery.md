# discovery

Run FeedAI product discovery.

Steps:
1. Read CURSOR_PROMPT_FEEDAI.md.
2. Read .cursor/product/DISCOVERY.md if available.
3. If relevant, run:
   python scripts/product-discovery.py --write
4. Compare product spec vs current app.
5. Identify gaps.

Return:
- P0 blocking product gaps
- P1 important improvements
- P2 nice-to-have
- user journey issues
- acceptance criteria
- recommended next sprint

Do not code unless explicitly asked.