import asyncio
from uuid import UUID
import json
import logging
import traceback
from arq import create_pool
from arq.connections import RedisSettings
from app.db.session import SessionLocal
from app.models.resume import Resume
from app.core.config import settings

# This would ideally be in a shared config, assuming REDIS_URL or similar is in settings
# For MVP, we'll connect to localhost if no specific string is provided
REDIS_SETTINGS = RedisSettings(host='localhost', port=6379)

async def process_resume_task(ctx, resume_id: str):
    """
    ARQ task to parse a resume asynchronously.
    """
    logging.info(f"Starting parsing for resume {resume_id}")
    db = SessionLocal()
    try:
        resume = db.query(Resume).filter(Resume.id == resume_id).first()
        if not resume:
            logging.error(f"Resume {resume_id} not found in DB")
            return
            
        # Update status to processing (could add 'processing' enum value if strictly needed)
        
        # 1. Extract raw text
        from ml.preprocessing.parser import parse_resume_text, detect_sections
        from ml.features.extractor import extract_profile_data
        
        text = parse_resume_text(resume.file_path)
        
        # 2. Detect sections
        sections = detect_sections(text)
        
        # 3. Extract entities & skills
        extracted_data = extract_profile_data(sections)
        
        # 4. Save results back to DB
        resume.parsed_data = extracted_data
        resume.parsing_status = "completed"
        db.commit()
        logging.info(f"Successfully parsed resume {resume_id}")
        
    except Exception as e:
        logging.error(f"Error parsing resume {resume_id}: {str(e)}")
        traceback.print_exc()
        db.rollback()
        # Mark as failed if resume still loaded
        try:
            resume = db.query(Resume).filter(Resume.id == resume_id).first()
            if resume:
                resume.parsing_status = "failed"
                resume.parsed_data = {"error": str(e)}
                db.commit()
        except Exception:
            pass
    finally:
        db.close()

class WorkerSettings:
    functions = [process_resume_task]
    redis_settings = REDIS_SETTINGS

async def enqueue_parse_resume(resume_id: str):
    """
    Enqueue the parsing task.
    """
    try:
        redis = await create_pool(REDIS_SETTINGS)
        await redis.enqueue_job('process_resume_task', resume_id)
        logging.info(f"Enqueued parse job for {resume_id}")
    except Exception as e:
        logging.error(f"Failed to enqueue resume parse task: {e}")
        # If Redis isn't running in dev mode, we can optionally run it synchronously
        logging.warning("Falling back to synchronous execution for development!")
        await process_resume_task(None, resume_id)
