import json
from sqlalchemy.orm import Session
from fastapi import HTTPException, status
from app.models.interview import InterviewSession, Question
from app.models.profile import StudentProfile
from app.models.resume import Resume

from ml.inference.base import InterviewModel
from ml.inference.schemas import QuestionGenerationInput, QuestionGenerationOutput

def generate_next_question(db: Session, session_id: str, ai_model: InterviewModel) -> Question:
    """
    Generates the next interview question using the provided AI model.
    Gathers context from the session, profile, and resume, and asks the AI for a question.
    Saves the new question to the database and returns it.
    """
    session = db.query(InterviewSession).filter(InterviewSession.id == session_id).first()
    if not session:
        raise HTTPException(status_code=404, detail="Interview session not found")
        
    profile = db.query(StudentProfile).filter(StudentProfile.id == session.student_profile_id).first()
    if not profile:
        raise HTTPException(status_code=404, detail="Candidate profile not found")
        
    # Attempt to fetch resume data
    resume = db.query(Resume).filter(Resume.student_profile_id == profile.id).first()
    
    # Get previous questions
    previous_questions_db = db.query(Question).filter(Question.session_id == session_id).order_by(Question.order).all()
    previous_question_texts = [q.content for q in previous_questions_db]
    
    # Gather candidate context
    candidate_context = {
        "experience_level": profile.experience_level,
        "bio": profile.bio,
        "target_role": profile.target_role,
        "degree": profile.degree,
        "branch": profile.branch
    }
    
    resume_context = None
    if resume and resume.parsed_data:
        resume_context = json.dumps(resume.parsed_data)
        
    difficulty = "medium"
    job_role = profile.target_role or "Software Engineer"
    
    # Construct input for the AI model
    input_data = QuestionGenerationInput(
        interview_type=session.interview_type,
        job_role=job_role,
        candidate_profile=candidate_context,
        resume_context=resume_context,
        difficulty=difficulty,
        previous_questions=previous_question_texts,
        topics=[], 
        question_type="technical" if session.interview_type == "technical" else "general"
    )
    
    try:
        output: QuestionGenerationOutput = ai_model.generate_question(input_data)
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"AI model failed to generate question: {e}")
        
    # Create the question record
    new_order = len(previous_questions_db) + 1
    new_question = Question(
        session_id=session.id,
        order=new_order,
        question_type=output.question_type,
        content=output.question,
        expected_criteria=output.expected_criteria,
        metadata_json={
            "difficulty": output.difficulty,
            "topic": output.topic
        }
    )
    
    db.add(new_question)
    db.commit()
    db.refresh(new_question)
    
    return new_question
