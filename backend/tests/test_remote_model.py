import pytest
from unittest.mock import patch, MagicMock
from ml.inference.remote_model import RemoteInterviewModel
from ml.inference.schemas import QuestionGenerationInput
import requests

def test_remote_model_success():
    model = RemoteInterviewModel(service_url="http://fake:8000", api_key="fake", timeout=10)
    input_data = QuestionGenerationInput(interview_type="technical", job_role="Dev")
    
    mock_response = MagicMock()
    mock_response.json.return_value = {
        "question": "test?",
        "question_type": "technical",
        "difficulty": "medium",
        "topic": "test",
        "expected_criteria": ["test"]
    }
    
    with patch('requests.post', return_value=mock_response) as mock_post:
        output = model.generate_question(input_data)
        
        assert output.question == "test?"
        mock_post.assert_called_once()
        args, kwargs = mock_post.call_args
        assert args[0] == "http://fake:8000/generate"
        assert kwargs["headers"]["X-API-Key"] == "fake"
        assert kwargs["json"]["job_role"] == "Dev"

def test_remote_model_timeout():
    model = RemoteInterviewModel(service_url="http://fake:8000", api_key="fake")
    input_data = QuestionGenerationInput(interview_type="technical", job_role="Dev")
    
    with patch('requests.post', side_effect=requests.Timeout):
        with pytest.raises(RuntimeError, match="timed out"):
            model.generate_question(input_data)

def test_remote_model_connection_error():
    model = RemoteInterviewModel(service_url="http://fake:8000", api_key="fake")
    input_data = QuestionGenerationInput(interview_type="technical", job_role="Dev")
    
    with patch('requests.post', side_effect=requests.ConnectionError):
        with pytest.raises(RuntimeError, match="connect to the local AI"):
            model.generate_question(input_data)

def test_remote_model_http_error():
    model = RemoteInterviewModel(service_url="http://fake:8000", api_key="fake")
    input_data = QuestionGenerationInput(interview_type="technical", job_role="Dev")
    
    mock_response = MagicMock()
    mock_response.raise_for_status.side_effect = requests.HTTPError("401 Client Error")
    mock_response.text = "Unauthorized"
    
    with patch('requests.post', return_value=mock_response):
        with pytest.raises(RuntimeError, match="error: Unauthorized"):
            model.generate_question(input_data)
