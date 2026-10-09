import os
import fitz  # PyMuPDF
import docx

def parse_resume_text(file_path: str) -> str:
    """Extracts raw text from a PDF or DOCX file."""
    if not os.path.exists(file_path):
        raise FileNotFoundError(f"File not found: {file_path}")
        
    ext = os.path.splitext(file_path)[1].lower()
    
    if ext == ".pdf":
        text = ""
        with fitz.open(file_path) as doc:
            for page in doc:
                text += page.get_text("text") + "\n"
        return text
        
    elif ext == ".docx":
        doc = docx.Document(file_path)
        return "\n".join([para.text for para in doc.paragraphs])
        
    else:
        raise ValueError(f"Unsupported file extension: {ext}")

def detect_sections(text: str) -> dict:
    """Heuristic-based section detection."""
    # Simplified approach for MVP
    sections = {
        "education": "",
        "experience": "",
        "projects": "",
        "skills": ""
    }
    
    lines = text.split("\n")
    current_section = None
    
    for line in lines:
        lower_line = line.strip().lower()
        if not lower_line:
            continue
            
        if "education" in lower_line and len(lower_line) < 15:
            current_section = "education"
            continue
        elif ("experience" in lower_line or "employment" in lower_line) and len(lower_line) < 20:
            current_section = "experience"
            continue
        elif "project" in lower_line and len(lower_line) < 15:
            current_section = "projects"
            continue
        elif "skill" in lower_line and len(lower_line) < 15:
            current_section = "skills"
            continue
            
        if current_section:
            sections[current_section] += line + "\n"
            
    return sections
