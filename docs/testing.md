# InterviewAI — Testing Specification

## 1. Backend Testing (FastAPI)
- **Unit Tests:** Test business logic in isolation. Mock external services, database calls where appropriate, and ML inference logic.
- **Integration Tests:** Test API endpoints. Use a separate test database initialized with realistic seed data. Verify that controllers, models, and database interact correctly.
- **Tools:** `pytest`, `pytest-asyncio`, `httpx` (for the FastAPI TestClient), `SQLAlchemy` testing utilities.

## 2. ML Testing
- **Pipeline Testing:** Ensure data preprocessing pipelines handle edge cases (missing data, malformed data) without crashing. Use known inputs and verify outputs.
- **Model Evaluation:** Compute metrics (Accuracy, F1, RMSE, NDCG) on hold-out test sets.
- **Inference Tests:** Load saved model fixtures and verify that the API inference wrapper returns predictions in the correct schema and bounded ranges (e.g., scores between 0.0 and 1.0).
- **Regression Tests:** When deploying a new model version, verify that it outperforms or matches the baseline heuristic/previous model on a standard evaluation set.

## 3. Frontend Testing (React)
- **Component Tests:** Test complex UI logic (e.g., skill charts, code editor state, roadmap rendering). 
- **Integration Tests:** Test critical flows involving multiple components and TanStack Query state (e.g., submitting a form and seeing updated data).
- **Tools:** `Vitest`, `React Testing Library`.

## 4. End-to-End (E2E) Testing
Use **Playwright** to simulate real browser interactions for the core student journey.

**Required E2E Flow:**
1. Sign up as a new student.
2. Complete profile setup.
3. Upload a mock resume (PDF) and verify extraction/confirmation.
4. Select a target role and target company.
5. Take the initial assessment and verify that the skill profile is generated.
6. Check the Placement Readiness Dashboard.
7. Start an adaptive interview, answer questions, and view results.
8. Verify that the personalized roadmap updates based on the interview results.

## 5. Continuous Integration (CI)
- Tests must be executed automatically on every push and pull request.
- Broken tests strictly block deployment/merging.
- Aim for meaningful coverage (focusing on edge cases, error paths, and critical business logic), rather than arbitrary 100% metrics.
