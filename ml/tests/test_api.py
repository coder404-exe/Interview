import pytest
from fastapi.testclient import TestClient
from unittest.mock import patch, MagicMock

import os
os.environ["INFERENCE_API_KEY"] = "test-key"

from ml.api.main import app
from ml.inference.schemas import QuestionGenerationOutput

client = TestClient(app)

def test_generate_unauthorized():
    response = client.post("/generate", json={"interview_type": "technical", "job_role": "Dev"})
    # FastAPI returns 403 by default for missing APIKeyHeader when auto_error=True
    assert response.status_code in [401, 403]
    assert "Not authenticated" in response.json()["detail"]
    
    response = client.post(
        "/generate", 
        json={"interview_type": "technical", "job_role": "Dev"},
        headers={"X-API-Key": "wrong-key"}
    )
    assert response.status_code == 401

@patch("ml.api.main.ai_model.generate_question")
def test_generate_success(mock_generate):
    mock_generate.return_value = QuestionGenerationOutput(
        question="What is an API?",
        question_type="technical",
        difficulty="medium",
        topic="API",
        expected_criteria=["Interfaces"]
    )
    
    response = client.post(
        "/generate", 
        json={"interview_type": "technical", "job_role": "Dev"},
        headers={"X-API-Key": "test-key"}
    )
    
    assert response.status_code == 200
    assert response.json()["question"] == "What is an API?"
    mock_generate.assert_called_once()
    
@patch("ml.api.main.ai_model.generate_question")
def test_generate_model_error(mock_generate):
    mock_generate.side_effect = RuntimeError("GPU out of memory")
    
    response = client.post(
        "/generate", 
        json={"interview_type": "technical", "job_role": "Dev"},
        headers={"X-API-Key": "test-key"}
    )
    
    assert response.status_code == 500
    assert "GPU out of memory" in response.json()["detail"]
