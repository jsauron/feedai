# supabase

Work on FeedAI Supabase integration.

Focus on:
- auth
- sessions
- RLS
- tables
- storage
- user ownership
- migrations if present
- client/server key separation

Rules:
- Never expose service role key in mobile.
- RLS must protect user data.
- Backend validates privileged actions.
- Explain manual dashboard steps clearly.

Return:
- changes made
- security implications
- manual Supabase steps
- test checklist
