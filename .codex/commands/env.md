# env

Audit FeedAI environment variables.

Check:
- feedai/.env.example
- backend/.env.example
- Supabase keys
- OpenAI keys
- API URLs
- EAS secrets
- GitHub Actions secrets
- missing variables
- unsafe exposure

Rules:
- Never print real secrets.
- Distinguish public vs private variables.
- Update .env.example if needed.

Return:
- required variables
- where each variable belongs
- public/private status
- setup instructions
