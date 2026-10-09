from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from uuid import UUID

from app.db.session import get_db
from app.core.auth import get_current_user_id
from app.models.profile import StudentProfile
from app.models.interview import InterviewSession
from app.schemas.interview import QuestionResponse
from app.services.interview import generate_next_question

from ml.inference.remote_model import RemoteInterviewModel

router = APIRouter()

# Instantiate the remote model interface (uses config URL/Key by default)
ai_model = RemoteInterviewModel()

@router.post("/{session_id}/next-question", response_model=QuestionResponse)
def get_next_question(
    session_id: UUID,
    user_id: str = Depends(get_current_user_id),
    db: Session = Depends(get_db)
):
    """
    Generate the next question for the given interview session.
    """
    profile = db.query(StudentProfile).filter(StudentProfile.user_id == user_id).first()
    if not profile:
        raise HTTPException(status_code=404, detail="Student profile not found")
        
    session = db.query(InterviewSession).filter(
        InterviewSession.id == str(session_id),
        InterviewSession.student_profile_id == profile.id
    ).first()
    
    if not session:
        raise HTTPException(
            status_code=404, 
            detail="Interview session not found or does not belong to the user"
        )
        
    if session.status not in ["pending", "in_progress"]:
        raise HTTPException(status_code=400, detail="Interview is not active")
        
    # Mark as in_progress if pending
    if session.status == "pending":
        session.status = "in_progress"
        db.commit()
        
    return generate_next_question(db, str(session_id), ai_model)
