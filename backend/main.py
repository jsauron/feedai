import logging

from dotenv import load_dotenv

load_dotenv()

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from routers import analyze, feed

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("feedai")

app = FastAPI(title="FeedAI API", version="0.1.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(analyze.router)
app.include_router(feed.router)


@app.exception_handler(Exception)
async def unhandled_exception_handler(request: Request, exc: Exception):
    logger.exception("Unhandled error on %s", request.url.path)
    return JSONResponse(
        status_code=500,
        content={"detail": str(exc)},
    )


@app.get("/")
def root():
    return {
        "name": "FeedAI API",
        "status": "ok",
        "docs": "/docs",
        "health": "/health",
        "endpoints": ["POST /api/analyze", "POST /api/generate-feed"],
    }


@app.get("/health")
def health():
    return {"status": "ok"}
