# InterviewAI Memory

## Current Phase
Phase 2

## Phase 2 Status
Completed

---

## Phase 0 Verification

**Status:** PASS (with minor fixes applied)

**Discrepancies fixed:**
1. ML directory was missing `preprocessing/` and `experiments/` folders → Added.
2. `App.css` (unused Vite template file) → Removed.
3. `alembic.ini` was in `.gitignore` (incorrect — it's config, not a secret) → Removed from `.gitignore`.
4. `on_event` deprecation in `main.py` → Replaced with `lifespan` context manager.
5. `requirements.txt` was not committed → Generated and committed.
6. `shadcn/ui`, `react-hook-form`, and `zod` were absent despite being in Architecture.md → Installed.

**TanStack Router Decision:** `@tanstack/react-router` is not listed in Architecture.md but is a valid unspecified implementation detail. Kept.

**Environment Limitations:**
- Docker is NOT installed on this machine. PostgreSQL, Redis, MinIO cannot run locally.
- Alembic migrations cannot be tested without a live DB.
- Playwright E2E tests cannot run without a live stack.
- These are **environment prerequisites**, not code defects.

**Tests Run:**
- Backend pytest: 5/5 PASSED
- Frontend vitest: 1/1 PASSED

---

## Supabase Migration

**Status:** Complete

**Changes:**
- Removed local PostgreSQL service from `docker-compose.yml`.
- Removed MinIO service from `docker-compose.yml` (replaced by Supabase Storage).
- Redis kept for background workers.
- `config.py` updated to use `DATABASE_URL` (full connection string) + Supabase key fields.
- `db/session.py` updated to use `settings.DATABASE_URL`.
- `.env.example` updated with Supabase and `VITE_` frontend vars.
- `alembic/env.py` updated to auto-read `DATABASE_URL` from settings and detect models.

**Security:**
- `SUPABASE_SERVICE_ROLE_KEY` is backend-only — never exposed to frontend.
- `SUPABASE_ANON_KEY` is used in frontend (`VITE_SUPABASE_ANON_KEY`) — safe by design.
- Neither key is committed to git.

**Developer action required:**
1. Create a Supabase project at https://supabase.com
2. Copy `.env.example` → `.env` and fill in all values.
3. Run `alembic upgrade head` to apply Phase 1 migration.

---

## Database Setup (Phase 1)
- **DATABASE_URL Configuration:** `.env` updated and connected successfully via Supabase Pooler (`aws-0-ap-northeast-2`).
- **Alembic Migration:** **PASSED** (`03413238019a`).
- **student_profiles table:** VERIFIED. Schema matches `docs/database.md`.
- **RLS:** VERIFIED. Row Level Security is `Enabled` on `student_profiles` (Policies not yet defined in migration but RLS is active).
- **Backend Tests:** **PASSED** (5/5).
- **Frontend Build/Lint:** **PASSED**.
- **Remaining Issue:** None. Phase 1 environment is fully verified.
- **Phase 2 Status:** Completed.

---

## Phase 2 (Resume Intelligence)
- **Database Schema:** Created tables for `resumes`, `education`, `experience`, `projects`, `skills`, `skill_categories`, and `student_skill_states`.
- **Alembic Migration:** **PASSED** (`5c63f30eb069_phase_2_models.py`).
- **ML Pipeline:** `PyMuPDF` and `python-docx` for text extraction, `spacy` (`en_core_web_sm`) for NLP parsing.
- **Background Task:** Configured `arq` worker (`app/workers/resume_parser.py`) for asynchronous resume processing.
- **Backend Endpoints:** Added `/api/v1/resume/*` endpoints for upload, polling, and confirmation.
- **Frontend UI:** Added `ResumeUpload.tsx`, `ResumeParsingStatus.tsx`, `ResumeConfirm.tsx` to `@tanstack/react-router`.
- **Backend Tests:** **PASSED** (all tests passed).
- **Frontend Build/Lint:** **PASSED** (0 errors).
- `app/services/profile.py` — Profile business logic (create/get/update with ownership enforcement)
- `app/api/v1/endpoints/profile.py` — REST endpoints: GET/POST/PATCH `/api/v1/profile/me`

**Frontend:**
- `src/lib/supabase.ts` — Supabase client
- `src/lib/api.ts` — Axios client with JWT auto-injection
- `src/features/auth/AuthContext.tsx` — Auth state provider
- `src/features/auth/LoginPage.tsx` — Login form
- `src/features/auth/SignupPage.tsx` — Signup form with email confirmation state
- `src/features/auth/ForgotPasswordPage.tsx` — Forgot password flow
- `src/features/auth/ResetPasswordPage.tsx` — Set new password after email reset
- `src/features/profile/ProfileSetupPage.tsx` — Profile creation form
- `src/features/profile/ProfilePage.tsx` — Profile view with edit and sign-out
- `src/App.tsx` — Updated with full Phase 1 routing and protected routes

---

## Tests

- Backend pytest: **5/5 PASSED** (health, 3x unauthenticated rejection, 1 invalid token)
- Frontend vitest: **1/1 PASSED** (renders without crashing with mocked Supabase)
- Frontend build (`tsc -b && vite build`): **✅ SUCCESS** (0 errors)
- E2E Playwright: **Not run** — requires live Docker + Supabase environment.

---

## Known Issues

- Docker is not installed locally. Redis, and Supabase must be run externally.
- Playwright E2E tests are written but cannot be executed without a live stack.
- `httpx` deprecation warning from FastAPI TestClient (cosmetic, no impact).

---

## Next Task
Phase 4 — Model Training (NOT STARTED)

---

## Phase 3 (ML Dataset Preparation)
- **Status**: Dataset preparation complete. Model training ready. MODEL TRAINING = NOT STARTED.
- **ML Directory structure**: Created (`ml/data/raw`, `interim`, `processed`, `external`, `models`, `training`, `evaluation`, `experiments`, `tests`).
- **Data Pipeline**: `ingest.py`, `clean_and_split.py`, `tokenizer_prep.py` constructed.
- **Evaluation**: `evaluate_baseline.py` created for baseline comparisons using Phase 2 heuristic extractor.
- **Taxonomy**: Labels taxonomy defined in `label_mapping.json`.
- **Model Interface**: `resume_ner_model.py` and training configurations (`config.yaml`) created.
- **Colab Setup**: Google Colab notebook generated and documented (`train_resume_ner.ipynb`).
