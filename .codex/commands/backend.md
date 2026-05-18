# backend

Work on FeedAI backend.

Focus on:
- FastAPI routers
- Pydantic schemas
- services
- Supabase integration
- OpenAI calls
- uploads
- auth validation
- usage limits

Rules:
- No heavy logic in routers.
- Validate inputs.
- Use clear HTTP status codes.
- Keep OpenAI secrets backend-side.
- Handle timeouts and external API errors.

After changes:
- explain endpoints affected
- list tests
- list env changes
