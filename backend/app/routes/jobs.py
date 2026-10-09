
import logging
import httpx

from fastapi import APIRouter, HTTPException, Query

from app.services.unified_job_service import (
    unified_job_service
)


logger = logging.getLogger(__name__)


router = APIRouter(
    prefix="/api/jobs",
    tags=["Job Discovery"]
)


@router.get("/companies")
def get_companies():

    return {
        "status": "success",
        "data": unified_job_service.get_companies()
    }


@router.get("/search")
def search_jobs(

    company: str = Query(
        ...,
        min_length=1,
        max_length=100
    ),

    search: str = Query(
        "",
        max_length=150
    ),

    location: str = Query(
        "India",
        max_length=100
    ),

    country: str = Query(
        "in",
        min_length=2,
        max_length=2,
        pattern=r"^[a-zA-Z]{2}$"
    ),

    limit: int = Query(
        50,
        ge=1,
        le=200
    ),

    offset: int = Query(
        0,
        ge=0,
        le=10000
    )
):

    try:

        result = unified_job_service.get_jobs(
            company=company,
            search=search,
            location=location,
            country=country.lower(),
            limit=limit,
            offset=offset,
            refresh=False
        )

        return {
            "status": "success",
            "data": result
        }

    except ValueError as error:

        raise HTTPException(
            status_code=400,
            detail=str(error)
        ) from None

    except RuntimeError as error:

        message = str(error).lower()

        if "quota" in message or "rate limit" in message:

            raise HTTPException(
                status_code=429,
                detail=(
                    "Job search quota reached. "
                    "You can continue using a manual JD."
                )
            ) from None

        logger.warning(
            "Job provider runtime failure: %s",
            type(error).__name__
        )

        raise HTTPException(
            status_code=503,
            detail=(
                "Job search provider is unavailable. "
                "Please try again or enter a manual JD."
            )
        ) from None

    except httpx.TimeoutException:

        raise HTTPException(
            status_code=504,
            detail="Job search request timed out."
        ) from None

    except Exception as error:

        logger.error(
            "Job search failed: %s",
            type(error).__name__
        )

        raise HTTPException(
            status_code=502,
            detail=(
                "Unable to retrieve vacancies. "
                "Manual JD entry is available."
            )
        ) from None


@router.get("/description")
def get_job_description(

    company: str = Query(
        ...,
        min_length=1,
        max_length=100
    ),

    job_id: str = Query(
        ...,
        min_length=1,
        max_length=500
    )
):

    try:

        result = (
            unified_job_service.get_job_description(
                company=company,
                job_id=job_id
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
        ) from None

    except httpx.HTTPStatusError as error:

        if error.response.status_code == 404:

            raise HTTPException(
                status_code=404,
                detail=(
                    "This vacancy is no longer available. "
                    "Please select another vacancy."
                )
            ) from None

        raise HTTPException(
            status_code=502,
            detail="Job description provider unavailable."
        ) from None

    except httpx.TimeoutException:

        raise HTTPException(
            status_code=504,
            detail="Job description request timed out."
        ) from None

    except Exception as error:

        logger.error(
            "JD retrieval failed: %s",
            type(error).__name__
        )

        raise HTTPException(
            status_code=502,
            detail=(
                "Unable to retrieve the job description. "
                "Please enter the JD manually."
            )
        ) from None
