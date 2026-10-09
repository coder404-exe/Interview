from pydantic import BaseModel, Field
from typing import Optional, List, Dict, Any

class QuestionGenerationInput(BaseModel):
    interview_type: str = Field(..., description="e.g., technical, behavioral, mixed")
    job_role: str = Field(..., description="Target role, e.g., Software Engineer")
    candidate_profile: Optional[Dict[str, Any]] = None
    resume_context: Optional[str] = None
    difficulty: Optional[str] = "medium"
    previous_questions: Optional[List[str]] = []
    previous_answers: Optional[List[str]] = []
    topics: Optional[List[str]] = []
    question_type: Optional[str] = "general"

class QuestionGenerationOutput(BaseModel):
    question: str
    question_type: str
    difficulty: str
    topic: str
    expected_criteria: List[str]
