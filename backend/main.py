import logging
import os

from dotenv import load_dotenv

load_dotenv()

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from routers import account, analyze, captions, config, feed, hashtags
from services.openai_health import check_openai_connection

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("feedai")

app = FastAPI(title="FeedAI API", version="0.1.0")

_cors_raw = os.getenv("CORS_ORIGINS", "*").strip()
_cors_origins = [o.strip() for o in _cors_raw.split(",") if o.strip()] or ["*"]
_allow_credentials = os.getenv("CORS_ALLOW_CREDENTIALS", "false").strip().lower() in (
    "1",
    "true",
    "yes",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=_cors_origins,
    allow_credentials=_allow_credentials,
    allow_methods=["GET", "POST", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type"],
)

app.include_router(analyze.router)
app.include_router(captions.router)
app.include_router(hashtags.router)
app.include_router(feed.router)
app.include_router(account.router)
app.include_router(config.router)


@app.exception_handler(Exception)
async def unhandled_exception_handler(request: Request, exc: Exception):
    logger.exception("Unhandled error on %s", request.url.path)
    return JSONResponse(
        status_code=500,
        content={"detail": "Erreur interne du serveur. Réessaie dans un instant."},
    )


@app.get("/")
def root():
    return {
        "name": "FeedAI API",
        "status": "ok",
        "docs": "/docs",
        "health": "/health",
        "endpoints": [
            "POST /api/analyze",
            "POST /api/preview-grade",
            "POST /api/captions",
            "POST /api/hashtags",
            "POST /api/generate-feed",
            "POST /api/account/delete",
            "GET /api/feature-flags",
            "GET /health/ai",
        ],
    }


@app.get("/health")
def health():
    key = os.getenv("OPENAI_API_KEY", "").strip()
    return {
        "status": "ok",
        "openai": {
            "configured": bool(key),
            "test_url": "/health/ai",
        },
    }


@app.get("/health/ai")
async def health_ai():
    result = await check_openai_connection()
    status_code = 200 if result.get("ok") else 503
    return JSONResponse(status_code=status_code, content=result)
