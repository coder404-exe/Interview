import requests
from requests.exceptions import RequestException
import logging

from ml.inference.base import InterviewModel
from ml.inference.schemas import QuestionGenerationInput, QuestionGenerationOutput
from backend.app.core.config import settings

logger = logging.getLogger(__name__)

class RemoteInterviewModel(InterviewModel):
    """
    Communicates with the local RTX inference microservice over HTTP.
    Keeps the main backend isolated from PyTorch and Qwen dependencies.
    """
    def __init__(self, service_url: str = None, api_key: str = None, timeout: int = 60):
        self.service_url = (service_url or settings.INFERENCE_SERVICE_URL).rstrip("/")
        self.api_key = api_key or settings.INFERENCE_API_KEY
        self.timeout = timeout
        
    def generate_question(self, context: QuestionGenerationInput) -> QuestionGenerationOutput:
        endpoint = f"{self.service_url}/generate"
        headers = {
            "Content-Type": "application/json",
            "X-API-Key": self.api_key
        }
        
        try:
            # Send synchronous HTTP POST
            response = requests.post(
                endpoint,
                json=context.model_dump(),
                headers=headers,
                timeout=self.timeout
            )
            response.raise_for_status()
            
            data = response.json()
            return QuestionGenerationOutput(**data)
            
        except requests.Timeout:
            logger.error(f"Inference service timeout after {self.timeout}s")
            raise RuntimeError("The AI inference service timed out. It may be overloaded.")
        except requests.ConnectionError:
            logger.error(f"Failed to connect to inference service at {endpoint}")
            raise RuntimeError("Could not connect to the local AI inference service. Is it running on the RTX machine?")
        except requests.HTTPError as e:
            logger.error(f"Inference service returned HTTP error: {e}")
            raise RuntimeError(f"The AI inference service returned an error: {response.text}")
        except Exception as e:
            logger.error(f"Unexpected error calling inference service: {e}")
            raise RuntimeError(f"Unexpected error communicating with the AI model: {e}")
