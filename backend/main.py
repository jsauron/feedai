from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from routers import analyze, feed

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
