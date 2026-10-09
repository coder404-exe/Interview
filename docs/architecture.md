# InterviewAI — Technical Architecture

## 1. High-Level Architecture

**Pattern:** Modular monolith with async ML workers. Avoid microservices unless specifically required.

```text
                         React Frontend
                              │
                              ↓
                         FastAPI Backend
                              │
        ┌─────────────────────┼─────────────────────┐
        ↓                     ↓                     ↓
   PostgreSQL             Redis/Queue         Object Storage
   + pgvector                                      │
        │                                          │
        └──────────────────────┬───────────────────┘
                               ↓
                     Application Services
                               │
        ┌──────────────────────┼──────────────────────┐
        ↓                      ↓                      ↓
 Resume Intelligence    Company Intelligence    Interview Engine
        │                      │                      │
        ↓                      ↓                      ↓
 Skill Extraction       Requirement Model       Question Selection
        │                      │                      │
        └──────────────────────┼──────────────────────┘
                               ↓
                       Student Skill Model
                               ↓
                       Skill Gap Engine
                               ↓
                    Recommendation Engine
                               ↓
                    Placement Readiness
```

### Service Responsibilities

| Service | Responsibility |
|---|---|
| **Auth Service** | Registration, login, JWT management, password hashing |
| **Profile Service** | Student profile CRUD, preferences, target roles/companies |
| **Resume Service** | Upload, parsing, text extraction, section detection, entity extraction, skill normalization |
| **Skill Intelligence** | Skill taxonomy, student skill state management, skill score updates |
| **Company Intelligence** | Company/role data, requirement models, evidence tracking |
| **Assessment Engine** | Assessment creation, question selection, response evaluation, skill calibration |
| **Interview Engine** | Adaptive interview orchestration, question flow, real-time evaluation |
| **Coding Engine** | Problem delivery, code execution (sandboxed), test-case validation, code analysis |
| **Recommendation Engine** | Skill gap → next-best-action, roadmap generation, priority ordering |
| **Readiness Engine** | Compute placement readiness index, dimension scores, evidence aggregation |
| **AI Coach** | Conversational interface grounded in student data, explains scores, suggests actions |

---

## 2. Technology Stack

### Frontend
- React 18+
- TypeScript
- Vite
- Tailwind CSS
- shadcn/ui
- TanStack Query
- React Hook Form
- Zod

### Backend
- Python 3.11+
- FastAPI
- Pydantic v2
- SQLAlchemy 2.0
- Alembic

### Database
- PostgreSQL 15+ (Primary source of truth)
- pgvector (Vector similarity for skill/question matching)

### Async Processing
- Redis
- Celery / RQ / ARQ (Choose one, do not overlap)

### ML
- PyTorch, scikit-learn, pandas, NumPy
- Hugging Face Transformers
- spaCy

### File Storage
- MinIO / S3-compatible object storage (resumes, audio, models)
- *Do not store large binary files directly inside PostgreSQL.*

### Infrastructure
- Docker & Docker Compose for local development
- Environment variables (`.env.example`)
- Structured logging

---

## 3. Engineering Principles

1. **ML-first intelligence:** Do not use LLMs for direct scoring. Use feature extraction → ML models → decision engine. LLMs are only for natural language output.
2. **Explainability:** Every important score must have an explanation and traceable evidence.
3. **Evidence tracking:** Company and student intelligence must track sources.
4. **No fake AI:** Do not label hard-coded rules as machine learning.
5. **Avoid overengineering:** Prefer a clean modular monolith.

---

## 4. Folder Structure

```
interviewai/
├── frontend/                    # React/TypeScript application
│   ├── public/
│   ├── src/
│   │   ├── api/                 # API client, TanStack Query hooks
│   │   ├── components/          # Reusable UI components
│   │   ├── features/            # Feature-based modules (auth, profile, resume, etc.)
│   │   ├── layouts/
│   │   ├── hooks/
│   │   ├── lib/                 # Utilities
│   │   ├── types/
│   │   ├── App.tsx
│   │   └── main.tsx
│   ├── tailwind.config.ts
│   ├── tsconfig.json
│   ├── vite.config.ts
│   └── package.json
│
├── backend/                     # FastAPI application
│   ├── app/
│   │   ├── api/                 # Route handlers (v1)
│   │   ├── core/                # App configuration, security, dependencies
│   │   ├── models/              # SQLAlchemy models
│   │   ├── schemas/             # Pydantic schemas
│   │   ├── services/            # Business logic
│   │   ├── ml/                  # ML inference integration
│   │   ├── workers/             # Async task definitions
│   │   └── main.py
│   ├── alembic/                 # Database migrations
│   ├── alembic.ini
│   └── requirements.txt
│
├── ml/                          # ML training & experiments
│   ├── datasets/                
│   ├── preprocessing/           
│   ├── features/                
│   ├── models/                  
│   ├── training/              
│   ├── evaluation/              
│   ├── inference/
│   └── experiments/                   
│
├── tests/
│   ├── backend/
│   ├── frontend/
│   ├── ml/
│   └── e2e/                     # Playwright tests
│
├── docs/                        # Documentation
├── docker/                      # Dockerfiles
├── docker-compose.yml
├── .env.example
├── .gitignore
└── README.md
```

*(Note: Database schema, API specification, ML Architecture, and Data Strategy are documented in their respective files in `/docs/`)*
