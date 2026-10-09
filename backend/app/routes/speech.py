
import logging

from fastapi import (
    APIRouter,
    HTTPException,
    UploadFile,
    File,
    Form
)

from pydantic import BaseModel, Field

from starlette.concurrency import run_in_threadpool

from ..services.speech_service import speech_service

from ..services.transcript_refinement_service import (
    transcript_refinement_service
)


logger = logging.getLogger(__name__)


router = APIRouter(
    prefix="/api/speech",
    tags=["Speech Analysis"]
)


ALLOWED_AUDIO_TYPES = {
    "audio/webm",
    "audio/ogg",
    "audio/mp4",
    "audio/wav",
    "audio/x-wav",
    "audio/mpeg",
    "audio/flac",
    "audio/aac",
    "audio/x-m4a"
}


class TranscriptRefinementRequest(BaseModel):

    whisper_transcript: str = Field(
        default="",
        max_length=20000
    )

    browser_transcript: str = Field(
        default="",
        max_length=20000
    )

    question: str = Field(
        default="",
        max_length=2000
    )

    role: str = Field(
        default="",
        max_length=150
    )

    technical_terms: list[str] = Field(
        default_factory=list,
        max_length=50
    )

    consent_to_ai_processing: bool = False


# -------------------------------------------------
# Audio transcription using Faster Whisper
# -------------------------------------------------

@router.post("/transcribe")
async def transcribe_audio(

    audio: UploadFile = File(...),

    language: str = Form("en"),

    consent_to_ai_processing: bool = Form(False)

):

    try:

        if not consent_to_ai_processing:

            raise HTTPException(
                status_code=400,
                detail="Audio processing consent is required."
            )

        language = language.strip().lower()

        if language != "en":

            raise HTTPException(
                status_code=400,
                detail="Currently only English is supported."
            )

        content_type = (
            audio.content_type or ""
        ).split(";")[0].strip().lower()

        if content_type not in ALLOWED_AUDIO_TYPES:

            raise HTTPException(
                status_code=415,
                detail="Unsupported audio format."
            )

        audio_bytes = await audio.read(
            speech_service.MAX_AUDIO_BYTES + 1
        )

        if not audio_bytes:

            raise HTTPException(
                status_code=400,
                detail="Audio recording is empty."
            )

        if len(audio_bytes) > speech_service.MAX_AUDIO_BYTES:

            raise HTTPException(
                status_code=413,
                detail="Audio recording exceeds 15 MB."
            )

        result = await run_in_threadpool(

            speech_service.transcribe,

            audio_bytes,

            language

        )

        return {

            "status": "success",

            "data": result

        }

    except HTTPException:

        raise

    except ValueError as error:

        raise HTTPException(

            status_code=400,

            detail=str(error)

        ) from error

    except Exception as error:

        logger.error(

            "Speech transcription failed: %s",

            type(error).__name__

        )

        raise HTTPException(

            status_code=500,

            detail=(
                "Speech transcription failed. "
                "Please retry or use the browser transcript."
            )

        ) from error

    finally:

        await audio.close()


# -------------------------------------------------
# Context-aware transcript refinement using Gemini
# -------------------------------------------------

@router.post("/refine")
async def refine_transcript(
    request: TranscriptRefinementRequest
):

    if not request.consent_to_ai_processing:

        raise HTTPException(

            status_code=400,

            detail="AI processing consent is required."

        )

    if any(
        len(term) > 100
        for term in request.technical_terms
    ):

        raise HTTPException(

            status_code=400,

            detail=(
                "Each technical term must not exceed "
                "100 characters."
            )

        )

    try:

        result = await run_in_threadpool(

            transcript_refinement_service.refine,

            whisper_transcript=(
                request.whisper_transcript
            ),

            browser_transcript=(
                request.browser_transcript
            ),

            question=request.question,

            role=request.role,

            technical_terms=(
                request.technical_terms
            ),

            consent=(
                request.consent_to_ai_processing
            )

        )

        return {

            "status": "success",

            "data": result

        }

    except ValueError as error:

        raise HTTPException(

            status_code=400,

            detail=str(error)

        ) from error

    except Exception as error:

        logger.error(

            "Transcript refinement failed: %s",

            type(error).__name__

        )

        raise HTTPException(

            status_code=500,

            detail=(
                "Transcript refinement failed. "
                "Please review the original transcript."
            )

        ) from error
