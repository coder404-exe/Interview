import uuid
from typing import Any
from fastapi import APIRouter, Depends, HTTPException, status, UploadFile, File, BackgroundTasks
from sqlalchemy.orm import Session
from app.core.auth import get_current_user_id
from app.db.session import get_db
from app.models.resume import Resume, Education, Experience, Project
from app.models.profile import StudentProfile
from app.models.skill import Skill, StudentSkillState, SkillCategory
import json

router = APIRouter()

@router.post("/upload", status_code=status.HTTP_201_CREATED)
async def upload_resume(
    *,
    db: Session = Depends(get_db),
    user_id: str = Depends(get_current_user_id),
    file: UploadFile = File(...)
) -> Any:
    """
    Upload a resume file and trigger the parsing worker.
    """
    # 1. Ensure student profile exists
    profile = db.query(StudentProfile).filter(StudentProfile.user_id == user_id).first()
    if not profile:
        raise HTTPException(status_code=404, detail="Student profile not found")
        
    # 2. Validate file type
    if not file.filename.endswith(('.pdf', '.docx')):
        raise HTTPException(status_code=400, detail="Only PDF and DOCX files are supported")
        
    # 3. Store file to Supabase Storage (Mocking this part for now, or assume it's saved locally/temporarily for the MVP)
    # Ideally, we upload to S3 here. Let's just save to a temp directory for the MVP worker to process.
    import os
    os.makedirs("temp_resumes", exist_ok=True)
    file_path = f"temp_resumes/{uuid.uuid4()}_{file.filename}"
    with open(file_path, "wb") as buffer:
        buffer.write(await file.read())
        
    # 4. Create Resume record
    resume = Resume(
        student_profile_id=profile.id,
        file_path=file_path,
        original_filename=file.filename,
        parsing_status="pending"
    )
    db.add(resume)
    db.commit()
    db.refresh(resume)
    
    # 5. Trigger background processing (Normally this would be sent to ARQ)
    # For now, we'll enqueue an async task using ARQ or fallback to FastAPI background tasks if ARQ isn't hooked up yet.
    # To keep it simple and runnable without starting an ARQ worker process separately, let's just do it directly if needed,
    # but the architecture says ARQ. We will create the ARQ worker separately.
    from app.workers.resume_parser import enqueue_parse_resume
    import asyncio
    asyncio.create_task(enqueue_parse_resume(str(resume.id)))

    return {"message": "Resume uploaded successfully", "resume_id": resume.id}

@router.get("/{resume_id}/status")
def get_resume_status(
    resume_id: uuid.UUID,
    db: Session = Depends(get_db),
    user_id: str = Depends(get_current_user_id)
) -> Any:
    """
    Check the parsing status of a resume.
    """
    resume = db.query(Resume).filter(Resume.id == resume_id).first()
    if not resume:
        raise HTTPException(status_code=404, detail="Resume not found")
    
    profile = db.query(StudentProfile).filter(StudentProfile.user_id == user_id).first()
    if resume.student_profile_id != profile.id:
        raise HTTPException(status_code=403, detail="Not enough permissions")
        
    return {"status": resume.parsing_status}

@router.get("/{resume_id}/parsed")
def get_parsed_resume(
    resume_id: uuid.UUID,
    db: Session = Depends(get_db),
    user_id: str = Depends(get_current_user_id)
) -> Any:
    """
    Get the NLP-extracted data from the resume.
    """
    resume = db.query(Resume).filter(Resume.id == resume_id).first()
    if not resume:
        raise HTTPException(status_code=404, detail="Resume not found")
    
    profile = db.query(StudentProfile).filter(StudentProfile.user_id == user_id).first()
    if resume.student_profile_id != profile.id:
        raise HTTPException(status_code=403, detail="Not enough permissions")
        
    if resume.parsing_status != "completed":
        raise HTTPException(status_code=400, detail="Parsing not completed yet")
        
    return resume.parsed_data

@router.post("/{resume_id}/confirm")
def confirm_resume(
    resume_id: uuid.UUID,
    confirmed_data: dict,
    db: Session = Depends(get_db),
    user_id: str = Depends(get_current_user_id)
) -> Any:
    """
    Confirm or edit extracted data.
    """
    resume = db.query(Resume).filter(Resume.id == resume_id).first()
    if not resume:
        raise HTTPException(status_code=404, detail="Resume not found")
        
    profile = db.query(StudentProfile).filter(StudentProfile.user_id == user_id).first()
    if resume.student_profile_id != profile.id:
        raise HTTPException(status_code=403, detail="Not enough permissions")
        
    # Process Education
    for edu in confirmed_data.get("education", []):
        db.add(Education(
            student_profile_id=profile.id,
            institution=edu.get("institution", ""),
            degree=edu.get("degree"),
            branch=edu.get("branch"),
            start_date=edu.get("start_date"),
            end_date=edu.get("end_date"),
            description=edu.get("description")
        ))
        
    # Process Experience
    for exp in confirmed_data.get("experience", []):
        db.add(Experience(
            student_profile_id=profile.id,
            company=exp.get("company", ""),
            title=exp.get("title", ""),
            start_date=exp.get("start_date"),
            end_date=exp.get("end_date"),
            description=exp.get("description")
        ))
        
    # Process Projects
    for proj in confirmed_data.get("projects", []):
        db.add(Project(
            student_profile_id=profile.id,
            name=proj.get("name", ""),
            start_date=proj.get("start_date"),
            end_date=proj.get("end_date"),
            description=proj.get("description"),
            url=proj.get("url")
        ))
        
    # Process Skills
    for skill_name in confirmed_data.get("skills", []):
        skill = db.query(Skill).filter(Skill.name == skill_name).first()
        if not skill:
            skill = Skill(name=skill_name)
            db.add(skill)
            db.commit()
            db.refresh(skill)
            
        # Check if StudentSkillState exists
        state = db.query(StudentSkillState).filter(
            StudentSkillState.student_profile_id == profile.id,
            StudentSkillState.skill_id == skill.id
        ).first()
        if not state:
            state = StudentSkillState(
                student_profile_id=profile.id,
                skill_id=skill.id,
                proficiency_score=0.1,  # baseline
                confidence=0.1,
                evidence_count=1
            )
            db.add(state)
            
    db.commit()
    return {"message": "Profile updated successfully"}
