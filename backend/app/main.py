from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.core.config import settings
from app.api.v1.api import api_router
from app.core.logger import logger

from .routes.interview import router as interview_router
from .routes.jobs import router as jobs_router
from .routes.speech import router as speech_router


@asynccontextmanager
async def lifespan(app: FastAPI):
    logger.info("Starting up InterviewAI backend")
    yield
    logger.info("Shutting down InterviewAI backend")


app = FastAPI(
    title=settings.PROJECT_NAME,
    description="Agentic AI, RAG and Multimodal Interview Analysis",
    version="1.0.0",
    openapi_url=f"{settings.API_V1_STR}/openapi.json",
    lifespan=lifespan,
)


cors_origins = list(dict.fromkeys([
    "http://localhost:5173",
    "http://127.0.0.1:5173",
    *[str(origin).rstrip("/") for origin in (settings.CORS_ORIGINS or [])],
]))


app.add_middleware(
    CORSMiddleware,
    allow_origins=cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# Versioned backend API
app.include_router(api_router, prefix=settings.API_V1_STR)

# Existing InterviewAI frontend-compatible endpoints
app.include_router(interview_router)
app.include_router(jobs_router)
app.include_router(speech_router)


@app.get("/")
def root():
    return {
        "application": "InterviewAI",
        "status": "running",
        "version": "1.0.0",
    }


@app.get("/api/health")
def health_check():
    return {
        "status": "healthy",
        "backend": "FastAPI",
        "device": "CPU",
        "services": {
            "gemini": "implemented",
            "rag": "implemented",
            "agent": "implemented",
            "web_search": "implemented",
            "job_discovery": "implemented",
            "greenhouse": "implemented",
            "lever": "implemented",
            "jsearch": "implemented",
            "unified_job_service": "implemented",
            "visual_analysis": "integration_pending",
            "speech_analysis": "backend_implemented",
            "faster_whisper": "implemented",
            "audio_transcription": "implemented",
            "speech_frontend": "integration_pending",
        },
    }
