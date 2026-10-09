import spacy
import re
import json

# Pre-load spacy model (it's small but loading takes a moment)
try:
    nlp = spacy.load("en_core_web_sm")
except OSError:
    # Fallback if not downloaded yet
    import logging
    logging.warning("en_core_web_sm not found, some features may not work")
    nlp = None

# A very basic taxonomy for Phase 2 MVP
# In Phase 3, this will be replaced by the ML Skill Taxonomy.
SKILL_TAXONOMY = {
    "python": "Python",
    "java": "Java",
    "javascript": "JavaScript",
    "js": "JavaScript",
    "typescript": "TypeScript",
    "ts": "TypeScript",
    "react": "React",
    "reactjs": "React",
    "react.js": "React",
    "fastapi": "FastAPI",
    "django": "Django",
    "sql": "SQL",
    "postgresql": "PostgreSQL",
    "postgres": "PostgreSQL",
    "c++": "C++",
    "cpp": "C++",
    "c": "C",
    "html": "HTML",
    "css": "CSS",
    "machine learning": "Machine Learning",
    "ml": "Machine Learning",
    "aws": "AWS",
    "docker": "Docker",
    "kubernetes": "Kubernetes",
    "k8s": "Kubernetes",
    "git": "Git"
}

def extract_entities(text: str) -> dict:
    """Extract named entities from raw text (Organizations, Dates)."""
    if not nlp:
        return {"organizations": [], "dates": []}
        
    doc = nlp(text)
    orgs = list(set([ent.text for ent in doc.ents if ent.label_ == "ORG"]))
    dates = list(set([ent.text for ent in doc.ents if ent.label_ == "DATE"]))
    
    return {
        "organizations": orgs,
        "dates": dates
    }

def extract_skills(text: str) -> list:
    """Normalize found skills using a basic dictionary lookup."""
    found_skills = set()
    text_lower = text.lower()
    
    # Simple regex word boundary matching
    for key, canonical_name in SKILL_TAXONOMY.items():
        # Match standalone words
        pattern = r'\b' + re.escape(key) + r'\b'
        if re.search(pattern, text_lower):
            found_skills.add(canonical_name)
            
    return list(found_skills)

def extract_profile_data(sections: dict) -> dict:
    """Main extraction orchestration function."""
    
    # 1. Extract Education
    edu_entities = extract_entities(sections.get("education", ""))
    education = []
    if edu_entities["organizations"]:
        education.append({
            "institution": edu_entities["organizations"][0],
            "degree": "",
            "description": sections.get("education", "").strip()[:500]
        })
        
    # 2. Extract Experience
    exp_entities = extract_entities(sections.get("experience", ""))
    experience = []
    for org in exp_entities["organizations"][:3]:  # Top 3
        experience.append({
            "company": org,
            "title": "Software Engineer (Inferred)",
            "description": ""
        })
        
    # 3. Extract Projects (Fallback to raw text parsing)
    projects = []
    if sections.get("projects"):
        projects.append({
            "name": "Project (Inferred)",
            "description": sections.get("projects", "").strip()[:500]
        })
        
    # 4. Extract Skills (Check both skills section and overall text if needed)
    skills = extract_skills(sections.get("skills", ""))
    if not skills:
        # Fallback to scanning everything
        all_text = " ".join(sections.values())
        skills = extract_skills(all_text)
        
    return {
        "education": education,
        "experience": experience,
        "projects": projects,
        "skills": skills
    }
