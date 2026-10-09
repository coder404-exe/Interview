import pytest
import uuid
from fastapi.testclient import TestClient
from unittest.mock import MagicMock, patch

from app.main import app
from app.core.auth import get_current_user_id
from app.db.session import get_db
from app.models.profile import StudentProfile
from app.models.interview import InterviewSession, Question

# Setup test client and dependencies
client = TestClient(app)

def mock_get_current_user_id():
    return "test-user-uuid"

def mock_get_db():
    pass # Will override with specific mocks per test

app.dependency_overrides[get_current_user_id] = mock_get_current_user_id


def test_get_next_question_unauthenticated():
    # Remove auth override to test 401
    app.dependency_overrides.pop(get_current_user_id, None)
    response = client.post(f"/api/v1/interview/{uuid.uuid4()}/next-question")
    assert response.status_code == 401
    
    # Restore auth override
    app.dependency_overrides[get_current_user_id] = mock_get_current_user_id

@patch("app.api.v1.endpoints.interview.generate_next_question")
def test_get_next_question_success(mock_generate_next_question):
    db_mock = MagicMock()
    app.dependency_overrides[get_db] = lambda: db_mock
    
    session_id = str(uuid.uuid4())
    profile_id = uuid.uuid4()
    
    profile = StudentProfile(id=profile_id, user_id="test-user-uuid")
    session = InterviewSession(id=session_id, student_profile_id=profile_id, status="in_progress")
    
    # Setup DB mock
    def side_effect_query(model):
        mock = MagicMock()
        if model == StudentProfile:
            mock.filter.return_value.first.return_value = profile
        elif model == InterviewSession:
            mock.filter.return_value.first.return_value = session
        return mock
        
    db_mock.query.side_effect = side_effect_query
    
    # Setup service mock
    from datetime import datetime
    mock_q = Question(
        id=uuid.uuid4(),
        session_id=session_id,
        order=1,
        question_type="technical",
        content="What is an API?",
        created_at=datetime.utcnow()
    )
    mock_generate_next_question.return_value = mock_q
    
    response = client.post(f"/api/v1/interview/{session_id}/next-question")
    
    assert response.status_code == 200
    data = response.json()
    assert data["content"] == "What is an API?"
    assert data["order"] == 1
    assert data["question_type"] == "technical"
    
    mock_generate_next_question.assert_called_once()

def test_get_next_question_not_found():
    db_mock = MagicMock()
    app.dependency_overrides[get_db] = lambda: db_mock
    
    profile = StudentProfile(id=uuid.uuid4(), user_id="test-user-uuid")
    
    def side_effect_query(model):
        mock = MagicMock()
        if model == StudentProfile:
            mock.filter.return_value.first.return_value = profile
        elif model == InterviewSession:
            mock.filter.return_value.first.return_value = None
        return mock
        
    db_mock.query.side_effect = side_effect_query
    
    response = client.post(f"/api/v1/interview/{uuid.uuid4()}/next-question")
    assert response.status_code == 404
    assert "not found" in response.json()["detail"].lower()

def test_get_next_question_invalid_state():
    db_mock = MagicMock()
    app.dependency_overrides[get_db] = lambda: db_mock
    
    profile = StudentProfile(id=uuid.uuid4(), user_id="test-user-uuid")
    session = InterviewSession(id=uuid.uuid4(), student_profile_id=profile.id, status="completed")
    
    def side_effect_query(model):
        mock = MagicMock()
        if model == StudentProfile:
            mock.filter.return_value.first.return_value = profile
        elif model == InterviewSession:
            mock.filter.return_value.first.return_value = session
        return mock
        
    db_mock.query.side_effect = side_effect_query
    
    response = client.post(f"/api/v1/interview/{session.id}/next-question")
    assert response.status_code == 400
    assert "active" in response.json()["detail"].lower()
