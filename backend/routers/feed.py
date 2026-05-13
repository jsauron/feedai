from fastapi import APIRouter

from models.feed import GenerateFeedRequest, GenerateFeedResponse
from services.feed_algorithm import generate_variants

router = APIRouter()


@router.post("/api/generate-feed", response_model=GenerateFeedResponse)
async def generate_feed(body: GenerateFeedRequest) -> GenerateFeedResponse:
    variants = generate_variants(body.photos)
    return GenerateFeedResponse(variants=variants)
