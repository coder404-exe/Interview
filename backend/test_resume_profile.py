
import json

from app.services.resume_profile_service import (
    resume_profile_service
)

resume_text = """
Arav Sharma

CAREER OBJECTIVE
Engineering student interested in software development,
artificial intelligence and machine learning.

EDUCATION
Bachelor of Technology in Computer Engineering
ABC Institute of Technology
Expected Graduation: 2027

TECHNICAL SKILLS
Python, Java, JavaScript, SQL, React, FastAPI,
Git, PyTorch, ChromaDB.

PROJECTS

AI Interview Preparation System
Technologies: Python, React, Gemini, RAG, ChromaDB.
Developed an AI-based interview preparation platform.
Implemented semantic retrieval and personalized
interview question generation.

Plant Disease Detection System
Technologies: Python, PyTorch, CNN, OpenCV.
Developed an image classification system to identify
plant leaf diseases.
Performed image preprocessing and model evaluation.

Student Management System
Technologies: Java, MySQL.
Developed a system for managing student records
and academic information.

INTERNSHIP
Software Development Intern
ABC Technologies
June 2026 - August 2026
Developed REST APIs using Python and FastAPI.
Worked on database integration and debugging.

CERTIFICATIONS
Python Programming Fundamentals
Machine Learning Fundamentals
"""

result = resume_profile_service.extract_profile(
    resume_text
)

print("\nEXTRACTED CANDIDATE PROFILE\n")

print(json.dumps(
    result,
    indent=2,
    ensure_ascii=False
))

profile = result["profile"]

print("\nVALIDATION RESULTS")

checks = {
    "Candidate name": profile["name"] == "Arav Sharma",
    "Python skill": "Python" in profile["skills"],
    "Project count": len(profile["projects"]) == 3,
    "Education count": len(profile["education"]) == 1,
    "Internship count": len(profile["experience"]) == 1,
    "Certification count": len(profile["certifications"]) == 2
}

for name, passed in checks.items():
    print(f"{name}: {'PASS' if passed else 'REVIEW'}")

print(
    "\nExtraction time:",
    result["execution_time"],
    "seconds"
)
