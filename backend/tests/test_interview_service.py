import pytest
import uuid
from unittest.mock import MagicMock
from fastapi import HTTPException

from app.models.profile import StudentProfile
from app.models.resume import Resume
from app.models.interview import InterviewSession, Question
from app.services.interview import generate_next_question
from ml.inference.base import InterviewModel
from ml.inference.schemas import QuestionGenerationInput, QuestionGenerationOutput


class MockInterviewModel(InterviewModel):
    def __init__(self):
        self.last_input = None
        
    def generate_question(self, context: QuestionGenerationInput) -> QuestionGenerationOutput:
        self.last_input = context
        return QuestionGenerationOutput(
            question="What is dependency injection?",
            question_type="technical",
            difficulty="medium",
            topic="Software Design",
            expected_criteria=["Decoupling", "Inversion of Control"]
        )

class MockFailingInterviewModel(InterviewModel):
    def generate_question(self, context: QuestionGenerationInput) -> QuestionGenerationOutput:
        raise ValueError("Model crashed!")


def test_generate_next_question_success():
    db = MagicMock()
    
    # Setup mock data
    user_id = str(uuid.uuid4())
    profile_id = uuid.uuid4()
    session_id = uuid.uuid4()
    
    profile = StudentProfile(
        id=profile_id,
        user_id=user_id,
        first_name="Test",
        last_name="User",
        target_role="Backend Developer",
        experience_level="intern",
        bio="Hello",
        degree="B.Tech",
        branch="CS"
    )
    
    session = InterviewSession(
        id=session_id,
        student_profile_id=profile_id,
        interview_type="technical",
        status="in_progress"
    )
    
    resume = Resume(
        student_profile_id=profile_id,
        parsed_data={"skills": ["Python", "SQL"]}
    )
    
    q1 = Question(
        session_id=session_id,
        order=1,
        question_type="technical",
        content="What is Python?",
    )
    
    # Configure mock query behavior
    def mock_filter(model):
        if model == InterviewSession.id == str(session_id):
            mock = MagicMock()
            mock.first.return_value = session
            return mock
        return MagicMock()
        
    # We will just patch the chaining
    mock_session_query = MagicMock()
    mock_session_query.filter.return_value.first.return_value = session
    
    mock_profile_query = MagicMock()
    mock_profile_query.filter.return_value.first.return_value = profile
    
    mock_resume_query = MagicMock()
    mock_resume_query.filter.return_value.first.return_value = resume
    
    mock_questions_query = MagicMock()
    mock_questions_query.filter.return_value.order_by.return_value.all.return_value = [q1]
    
    def side_effect_query(model):
        if model == InterviewSession:
            return mock_session_query
        elif model == StudentProfile:
            return mock_profile_query
        elif model == Resume:
            return mock_resume_query
        elif model == Question:
            return mock_questions_query
        return MagicMock()
        
    db.query.side_effect = side_effect_query
    
    mock_model = MockInterviewModel()
    
    # Run service
    new_question = generate_next_question(db, str(session_id), mock_model)
    
    # Verify the question returned
    assert new_question.order == 2
    assert new_question.content == "What is dependency injection?"
    assert new_question.question_type == "technical"
    assert new_question.expected_criteria == ["Decoupling", "Inversion of Control"]
    assert new_question.metadata_json == {"difficulty": "medium", "topic": "Software Design"}
    
    # Verify input given to model
    assert mock_model.last_input.job_role == "Backend Developer"
    assert mock_model.last_input.interview_type == "technical"
    assert mock_model.last_input.candidate_profile["experience_level"] == "intern"
    assert mock_model.last_input.resume_context is not None
    assert "What is Python?" in mock_model.last_input.previous_questions
    
    # Verify DB actions
    db.add.assert_called_once()
    db.commit.assert_called_once()
    db.refresh.assert_called_once()


def test_generate_next_question_session_not_found():
    db = MagicMock()
    mock_session_query = MagicMock()
    mock_session_query.filter.return_value.first.return_value = None
    db.query.return_value = mock_session_query
    
    mock_model = MockInterviewModel()
    with pytest.raises(HTTPException) as exc:
        generate_next_question(db, str(uuid.uuid4()), mock_model)
    assert exc.value.status_code == 404
    assert "session not found" in exc.value.detail.lower()

def test_generate_next_question_model_failure():
    db = MagicMock()
    profile = StudentProfile(id=uuid.uuid4(), target_role="test")
    session = InterviewSession(id=uuid.uuid4(), interview_type="behavioral")
    
    mock_session_query = MagicMock()
    mock_session_query.filter.return_value.first.return_value = session
    mock_profile_query = MagicMock()
    mock_profile_query.filter.return_value.first.return_value = profile
    mock_resume_query = MagicMock()
    mock_resume_query.filter.return_value.first.return_value = None
    mock_questions_query = MagicMock()
    mock_questions_query.filter.return_value.order_by.return_value.all.return_value = []
    
    def side_effect_query(model):
        if model == InterviewSession:
            return mock_session_query
        elif model == StudentProfile:
            return mock_profile_query
        elif model == Resume:
            return mock_resume_query
        elif model == Question:
            return mock_questions_query
        return MagicMock()
        
    db.query.side_effect = side_effect_query
    
    mock_model = MockFailingInterviewModel()
    with pytest.raises(HTTPException) as exc:
        generate_next_question(db, str(session.id), mock_model)
    assert exc.value.status_code == 500
    assert "model failed" in exc.value.detail.lower()

