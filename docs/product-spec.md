# InterviewAI — Product Specification

## 1. Project Objective

Build **InterviewAI**, an industry-quality, ML-based personalized interview preparation and placement assistance platform for students.

The core product hypothesis is:

> InterviewAI should continuously understand a student's skills and weaknesses, understand the requirements of their target role/company, identify skill gaps, and intelligently determine what the student should practice next to improve placement readiness.

InterviewAI must NOT be implemented as a simple wrapper around an LLM/API. The core intelligence must come from **custom-trained machine-learning models and deterministic/adaptive algorithms developed as part of this project**.

External LLM APIs or open-source language models may be used selectively for:
* Natural-language question generation
* Rephrasing
* Explanation generation
* Conversational responses
* Feedback wording

They must NOT be responsible for the core:
* Student skill estimation
* Skill-gap calculation
* Question-selection decisions
* Difficulty decisions
* Recommendation decisions
* Placement-readiness scoring

---

## 2. Product Scope

The platform initially targets **students only** (College/university students preparing for internships, campus placements, and entry-level technical roles). 

Not in scope for MVP: Recruiters, placement officers, administrators, working professionals.

### Preparation Modes

**Mode 1 — Placement Preparation**
The student says: "Make me placement-ready." InterviewAI analyzes the student's profile and creates a personalized preparation path.

**Mode 2 — Company Preparation**
The student selects: Company + Target Role (e.g. Mastercard — Software Engineer). InterviewAI analyzes available company/role intelligence and compares it with the student's current skill profile.

The system should infer as much as possible from resumes, profiles, assessments, interview history, and coding performance. Only ask the student for information that cannot reasonably be inferred.

---

## 3. Core Student Journey

```text
Sign Up
    ↓
Create Basic Profile
    ↓
Upload Resume
    ↓
Resume Analysis & Extract Student Information
    ↓
Student Reviews / Confirms Extracted Information
    ↓
Target Role Selection & Target Company Selection
    ↓
Initial Assessment
    ↓
Student Skill Profile Generated
    ↓
Company + Role Intelligence Loaded
    ↓
Skill Gap Analysis
    ↓
Personalized Roadmap Generated
    ↓
Adaptive Interview / Coding Practice
    ↓
Performance Analysis
    ↓
Student Skill Profile Updated
    ↓
Roadmap Updated
    ↓
Placement Readiness Updated
```

---

## 4. MVP Features

The first production-quality MVP must contain:
1. **Authentication:** Registration, login, JWT-based sessions.
2. **Student profile:** Basic information, target roles.
3. **Resume upload:** PDF/DOCX support.
4. **Resume parsing and skill extraction:** Automated extraction and normalization to a taxonomy.
5. **Student skill profile:** Continuously updated skill state.
6. **Target role selection:** Predefined roles.
7. **Target company selection:** Company database.
8. **Company/role intelligence:** Requirements with evidence.
9. **Initial assessment:** Adaptive baseline calibration.
10. **Skill-gap analysis:** Comparing student to target requirements.
11. **Personalized roadmap:** Actionable next steps based on gaps.
12. **Adaptive interview:** Dynamic topic/difficulty selection.
13. **Interview performance analytics:** Breakdown of strengths and weaknesses.
14. **Placement readiness dashboard:** Explainable metrics.
15. **AI Coach:** Conversational assistant grounded in student data.
16. **Continuous student-profile updates:** Measuring progress over time.

**Excluded from MVP:**
Facial emotion recognition, eye-contact scoring, advanced CV confidence detection, recruiter/placement officer dashboards, mobile app, full LMS, training an LLM from scratch, huge web scraper, 20+ programming languages, microservice architecture, real-time AI avatar, autonomous hiring prediction.

---

## 5. UI/UX Principles (Design Aesthetics)

InterviewAI should feel like a **premium, trustworthy academic companion**. 
- **Modern & Premium:** Clean lines, contemporary typography (Inter/JetBrains Mono), refined spacing, beautiful color palettes (Indigo primary, Slate neutrals, Emerald/Amber/Rose accents).
- **Dynamic & Responsive:** Micro-animations for interactions, subtle hover effects. 
- **Trustworthy & Explainable:** Every important score must have an explanation and evidence trail.
- **Progressive Disclosure:** Do not overwhelm. Show summary first, details on demand. Extract data automatically where possible and ask for confirmation.
- **Always Actionable:** The student should never be left wondering "what should I do now?" The Dashboard must answer: Where am I? What am I good at? What am I weak at? Why? What should I do next?
- **No Fake AI:** Do not label hard-coded rules as ML. Do not fabricate company interview patterns.

---

## 6. MVP Acceptance Criteria

The MVP is complete only when a new student can:
1. Create an account.
2. Create a profile.
3. Upload a resume.
4. Receive structured resume analysis.
5. Confirm/edit extracted skills.
6. Select a target role.
7. Select a company.
8. View company/role requirements.
9. Take an initial assessment.
10. Receive an ML-generated skill profile.
11. See skill gaps.
12. Receive a personalized roadmap.
13. Start an adaptive interview.
14. Receive explainable performance analytics.
15. See an updated skill profile.
16. Receive a new recommended next action.
17. See updated placement readiness.
18. Return later and have their profile retain previous learning/performance.
