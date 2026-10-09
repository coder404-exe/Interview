
import logging
import json

from typing import Literal

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field

from ..agents.interview_agent import interview_agent
from ..services.adaptive_service import (
    adaptive_interview_service
)


logger = logging.getLogger(__name__)

router = APIRouter(
    prefix="/api/interview",
    tags=["Interview"]
)


class InterviewPreparationRequest(BaseModel):

    interview_mode: Literal["company", "general"] = (
        "company"
    )

    company: str = Field(
        default="",
        max_length=100
    )

    role: str = Field(
        min_length=1,
        max_length=150
    )

    job_id: str = Field(
        default="",
        max_length=500
    )

    resume_text: str = Field(
        default="",
        max_length=20000
    )

    jd_text: str = Field(
        default="",
        max_length=20000
    )

    question_count: int = Field(
        default=5,
        ge=1,
        le=15
    )

    consent_to_ai_processing: bool = False


class ConversationTurn(BaseModel):

    role: Literal["user", "model"]

    text: str = Field(
        min_length=1,
        max_length=20000
    )


class AdaptiveQuestionRequest(BaseModel):

    interview_mode: Literal["company", "general"] = (
        "company"
    )

    company: str = Field(
        default="",
        max_length=100
    )

    role: str = Field(
        min_length=1,
        max_length=150
    )

    duration: int = Field(
        default=10,
        ge=1,
        le=60
    )

    remaining_seconds: int | None = Field(
        default=None,
        ge=0,
        le=3600
    )

    conversation_history: list[ConversationTurn] = Field(
        default_factory=list,
        max_length=100
    )

    research: dict = Field(
        default_factory=dict
    )

    adaptive_state: dict = Field(
        default_factory=dict
    )

    consent_to_ai_processing: bool = False


def validate_interview(
    interview_mode,
    company,
    role,
    consent
):

    if not role.strip():

        raise HTTPException(
            status_code=400,
            detail="Target role is required."
        )

    if (
        interview_mode == "company"
        and not company.strip()
    ):

        raise HTTPException(
            status_code=400,
            detail=(
                "Company is required for "
                "company-specific interviews."
            )
        )

    if not consent:

        raise HTTPException(
            status_code=400,
            detail="Consent to AI processing is required."
        )


@router.post("/prepare")
def prepare_interview(
    request: InterviewPreparationRequest
):

    validate_interview(
        interview_mode=request.interview_mode,
        company=request.company,
        role=request.role,
        consent=request.consent_to_ai_processing
    )

    company = (
        request.company.strip()
        if request.interview_mode == "company"
        else ""
    )

    job_id = (
        request.job_id.strip()
        if request.interview_mode == "company"
        else ""
    )

    try:

        result = interview_agent.prepare_interview(
            company=company,
            role=request.role.strip(),
            resume_text=request.resume_text,
            jd_text=request.jd_text,
            question_count=request.question_count,
            interview_mode=request.interview_mode,
            job_id=job_id
        )

        return {
            "status": "success",
            "data": result
        }

    except ValueError as error:

        logger.warning(
            "Interview preparation validation failed: %s",
            type(error).__name__
        )

        raise HTTPException(
            status_code=400,
            detail=(
                "Invalid interview configuration or "
                "expired vacancy selection. Please review "
                "your selection or enter the JD manually."
            )
        ) from None

    except RuntimeError as error:

        logger.warning(
            "Interview preparation service failure: %s",
            type(error).__name__
        )

        if "quota" in str(error).lower():

            raise HTTPException(
                status_code=429,
                detail=(
                    "An AI or recruitment service quota "
                    "has been reached. Please retry later."
                )
            ) from None

        raise HTTPException(
            status_code=503,
            detail=(
                "An interview preparation service is "
                "temporarily unavailable. Please retry."
            )
        ) from None

    except Exception as error:

        logger.error(
            "Interview preparation failed: %s "
            "| Code: %s | Status: %s",
            type(error).__name__,
            getattr(error, "code", "unknown"),
            getattr(error, "status", "unknown")
        )

        raise HTTPException(
            status_code=502,
            detail=(
                "Interview preparation failed. "
                "Please retry."
            )
        ) from None


@router.post("/next-question")
def next_question(
    request: AdaptiveQuestionRequest
):

    validate_interview(
        interview_mode=request.interview_mode,
        company=request.company,
        role=request.role,
        consent=request.consent_to_ai_processing
    )

    if len(
        json.dumps(request.model_dump())
    ) > 150000:

        raise HTTPException(
            status_code=413,
            detail="Interview context is too large."
        )

    company = (
        request.company.strip()
        if request.interview_mode == "company"
        else ""
    )

    if request.remaining_seconds == 0:

        return {
            "status": "success",
            "data": {
                "question": (
                    "That concludes the interview. "
                    "Thank you."
                ),
                "should_end": True,
                "analysis": None,
                "difficulty": "Easy",
                "question_type": "closing",
                "personalization_source": (
                    "general_practice"
                ),
                "execution_time": 0
            }
        }

    history = [
        turn.model_dump()
        for turn in request.conversation_history
    ]

    research = dict(request.research)

    research["interview_mode"] = (
        request.interview_mode
    )

    research["company"] = company
    research["role"] = request.role.strip()

    if request.interview_mode == "general":

        research["selected_job"] = None
        research["sources"] = []
        research["retrieved_context"] = ""

    # Ensure every new interview begins naturally.
    # No technical question before introduction.

    if not history:

        if request.interview_mode == "company":

            opening_question = (
                f"Welcome to your mock interview for "
                f"the {request.role.strip()} role "
                f"at {company}. "
                "To begin, could you please introduce "
                "yourself and briefly describe your "
                "educational or professional background?"
            )

        else:

            opening_question = (
                "Welcome to your mock interview. "
                "To begin, could you please introduce "
                "yourself and briefly describe your "
                "educational or professional background?"
            )

        return {
            "status": "success",
            "data": {
                "question": opening_question,
                "should_end": False,
                "analysis": None,
                "difficulty": "Easy",
                "question_type": "introduction",
                "personalization_source": (
                    "general_practice"
                ),
                "execution_time": 0
            }
        }

    try:

        result = adaptive_interview_service.next_question(
            company=company,
            role=request.role.strip(),
            duration=request.duration,
            conversation_history=history,
            research=research,
            adaptive_state=request.adaptive_state,
            remaining_seconds=request.remaining_seconds
        )

        supported_jd_statuses = {
            "user_provided",
            "retrieved_from_job_board",
            "retrieved_from_aggregator"
        }

        jd_status = research.get(
            "jdStatus",
            research.get("jd_status")
        )

        if (
            result.get("personalization_source")
            == "job_description"
            and jd_status not in supported_jd_statuses
        ):

            result["personalization_source"] = (
                "general_practice"
            )

        return {
            "status": "success",
            "data": result
        }

    except RuntimeError as error:

        logger.warning(
            "Adaptive interview service failure: %s",
            type(error).__name__
        )

        raise HTTPException(
            status_code=503,
            detail=(
                "AI question generation is temporarily "
                "unavailable. Please retry."
            )
        ) from None

    except Exception as error:

        logger.error(
            "Adaptive interview failed: %s "
            "| Code: %s | Status: %s",
            type(error).__name__,
            getattr(error, "code", "unknown"),
            getattr(error, "status", "unknown")
        )

        raise HTTPException(
            status_code=502,
            detail=(
                "Adaptive question generation failed. "
                "Please retry."
            )
        ) from None
