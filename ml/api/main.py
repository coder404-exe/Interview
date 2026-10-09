from fastapi import FastAPI, Depends, HTTPException, status, Security
from fastapi.security import APIKeyHeader
import os
import logging

from ml.inference.schemas import QuestionGenerationInput, QuestionGenerationOutput
from ml.inference.qwen_model import QwenInterviewModel

# Ensure the inference server should NOT be exposed publicly.
# This runs on the RTX machine on a local private network (or tailscale).
logger = logging.getLogger(__name__)

app = FastAPI(
    title="Interview AI - Inference Service",
    description="Private local inference service for Qwen models",
    version="1.0.0",
)

# API Key security
API_KEY_NAME = "X-API-Key"
api_key_header = APIKeyHeader(name=API_KEY_NAME, auto_error=True)
EXPECTED_API_KEY = os.getenv("INFERENCE_API_KEY", "dev-api-key")

def get_api_key(api_key: str = Security(api_key_header)):
    if api_key != EXPECTED_API_KEY:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid API Key"
        )
    return api_key

# Instantiate the model. Actual weights load lazily on first request.
ai_model = QwenInterviewModel()

@app.post("/generate", response_model=QuestionGenerationOutput)
def generate_question(
    request: QuestionGenerationInput,
    api_key: str = Depends(get_api_key)
):
    """
    Generates an interview question using the local Qwen model.
    """
    try:
        # Expected criteria is returned here because it's an internal service.
        # The main backend will receive it, save it to DB, and selectively expose it.
        return ai_model.generate_question(request)
    except ValueError as e:
        logger.error(f"Validation error during generation: {e}")
        raise HTTPException(status_code=422, detail=str(e))
    except RuntimeError as e:
        logger.error(f"Runtime error during generation: {e}")
        raise HTTPException(status_code=500, detail=str(e))
    except Exception as e:
        logger.error(f"Unexpected error: {e}")
        raise HTTPException(status_code=500, detail="Internal inference server error")
