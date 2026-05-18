# security-review

Review FeedAI security.

Check:
- Supabase auth
- SecureStore usage
- API routes
- upload validation
- IDOR risks
- RLS
- secrets exposure
- OpenAI key isolation
- rate limiting
- CORS
- premium limits backend authority
- env files

Return:
- P0 critical issues
- P1 important issues
- P2 improvements
- concrete fixes
- files concerned

Do not modify files unless explicitly asked.