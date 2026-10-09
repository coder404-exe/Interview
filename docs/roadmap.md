# InterviewAI — Implementation Roadmap

This roadmap defines the sequential development phases. Each phase is independently deliverable and testable. Do not skip phases or jump to microservice scaling prematurely.

## Phase 0 — Foundation
- Repository architecture, Docker Compose, PostgreSQL + pgvector, Redis, MinIO.
- FastAPI backend skeleton, Vite + React frontend skeleton.
- CI/CD pipeline, linting, testing setup, and environment variables.

## Phase 1 — Authentication & Profile
- User registration and login (JWT).
- Basic student profile CRUD operations.
- Dashboard shell.

## Phase 2 — Resume Intelligence
- PDF/DOCX file upload to Object Storage.
- Async parsing pipeline.
- Text extraction, section detection, entity extraction, and skill normalization.
- Student confirmation UI.

## Phase 3 — Skill Intelligence
- Establish normalized Skill Taxonomy.
- Implement the Student Skill State (proficiency, confidence, history).
- First simple ML baseline (or documented heuristic) for tracking scores.

## Phase 4 — Company Intelligence
- Establish Company and Role models.
- Implement Company Requirements (skills, importance, confidence).
- Evidence tracking mechanism.
- Target selection UI for students.

## Phase 5 — Skill Gap & Recommendation
- Compare Student Skill Profile against Company Requirement Model.
- Compute gaps (magnitude and priority).
- Generate prioritized next-best actions based on gaps.
- Render Personalized Roadmap in UI.

## Phase 6 — Adaptive Interview
- Build question bank.
- Deterministic/Adaptive question selection engine.
- Mock interview flow (present question → collect answer → evaluate → update skill model → select next).
- Real-time or post-interview evaluation.

## Phase 7 — Analytics & Readiness
- Performance dashboard.
- Placement Readiness Index calculation (explainable dimensions).
- AI Coach conversational interface (grounded strictly in student's profile data).

## Phase 8 — Coding Interview
- Integrated Monaco editor.
- Secure sandboxed execution environment.
- Coding problems, test case execution.
- Skill updates based on coding success/failure.

## Phase 9 — Speech Analysis
- Audio recording during interviews.
- Speech-to-text processing.
- NLP analysis for communication metrics (speaking rate, filler words, relevance).
- Update readiness score with communication evaluation.

## Phase 10 — ML Improvement
- Replace cold-start heuristics with trained ML models based on accrued dataset.
- Train, evaluate, and version the Skill Estimator, Difficulty Calibrator, and Recommendation models.
- Set up A/B testing infrastructure.

## Phase 11 — Production Hardening
- Security audit and OWASP top 10 review.
- Query optimization and caching.
- Data export and account deletion compliance.
- Load testing, backup configurations, and full E2E validation.
