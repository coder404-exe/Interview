# ML Architecture (InterviewAI)

The InterviewAI platform relies heavily on custom-built Machine Learning models for its core intelligence. **The system is NOT an LLM wrapper.** LLMs are strictly used for natural language generation, not for scoring, assessing readiness, or making adaptive decisions.

## 1. ML Pipeline Overview

Every custom model in InterviewAI follows a strict MLOps pipeline:

`Dataset` → `Validation` → `Preprocessing` → `Feature Engineering` → `Training` → `Evaluation` → `Model Versioning` → `Inference` → `Monitoring` → `Retraining`

1. **Dataset:** Extracted from the production Postgres database into isolated, versioned datasets.
2. **Validation & Preprocessing:** Handling nulls, outliers, and normalizing distributions.
3. **Feature Engineering:** Creating embeddings, computing recency-weighted metrics, streak counters.
4. **Training:** Scikit-learn, PyTorch, or XGBoost models trained with tracked hyperparameters.
5. **Evaluation:** Hold-out test sets computing task-specific metrics (RMSE, F1, NDCG).
6. **Model Versioning:** Serialized models (ONNX/Joblib) saved to MinIO and tracked in the database.
7. **Inference:** FastAPI backend loads the active model version into memory for real-time scoring.
8. **Monitoring & Retraining:** Tracking prediction drift and automatically triggering retraining when metrics degrade.

---

## 2. ML Components

### Model 1 — Student Skill Estimation
- **Objective:** Estimate a student's true, unobserved proficiency (0.0 to 1.0) for individual skills based on their interaction history.
- **Inputs:** Correctness of answers, question difficulty, response time vs average, previous performance (streak), total attempts, recency of practice, topic area, and baseline assessment results.
- **Outputs:** Proficiency score (0.0 - 1.0) and confidence interval.
- **Baseline (Cold-Start):** Simple exponentially weighted moving average (EWMA) of correct/incorrect answers.
- **Possible Algorithms:** Bayesian Knowledge Tracing (BKT), Item Response Theory (IRT), or XGBoost Regressor.
- **Training Data:** Historical question attempts with ground-truth final assessment scores.
- **Evaluation Metrics:** RMSE (Root Mean Squared Error) against ground-truth assessments; Area Under the ROC Curve (AUC) for predicting the next answer's correctness.
- **Inference Process:** Real-time update after every completed question/assessment.

### Model 2 — Skill Gap
- **Objective:** Compare a student's current skill state against the requirements of their target company/role to identify deficits.
- **Inputs:** Student Skill Vector (from Model 1), Company Requirement Vector (weighted by importance and confidence).
- **Outputs:** Ranked list of skill gaps with magnitude scores (Critical, High, Medium, Low).
- **Baseline (Cold-Start):** Deterministic subtraction: `Requirement Score - Student Score`.
- **Possible Algorithms:** Weighted Cosine Distance, Neural Collaborative Filtering.
- **Training Data:** Historical placement outcomes (success/failure) given specific gap profiles.
- **Evaluation Metrics:** Correlation between predicted gap severity and actual interview failure rates.

### Model 3 — Recommendation / Next Best Action
- **Objective:** Determine exactly what the student should practice next to maximize their placement readiness.
- **Inputs:** Output from Model 2 (Skill Gaps), student's learning history, recency of topics, time available, and difficulty preferences.
- **Outputs:** A ranked list of actionable items (e.g., "Take a DP quiz", "Watch a System Design video", "Mock Interview").
- **Baseline (Cold-Start):** Rule-based sorting: Largest skill gap gets the highest priority.
- **Possible Algorithms:** Contextual Bandits, Deep Knowledge Tracing based recommender.
- **Training Data:** Student engagement rates and subsequent skill score improvements after following recommendations.
- **Evaluation Metrics:** Precision@K, NDCG, Click-Through Rate (CTR) on recommendations.

### Model 4 — Adaptive Question Selection
- **Objective:** Dynamically select the most appropriate next question during an assessment or interview.
- **Inputs:** Current estimated skill, topic, difficulty of last question, correctness of last question, target role requirements.
- **Outputs:** Question ID to serve next.
- **Baseline (Cold-Start):** Simple thresholding (If correct -> increase difficulty; If wrong -> decrease difficulty).
- **Possible Algorithms:** Computerized Adaptive Testing (CAT) algorithms using IRT information maximization.
- **Training Data:** Question bank metadata and historical response patterns.
- **Evaluation Metrics:** Test length required to reach 95% confidence in skill estimation (shorter is better).

### Model 5 — Placement Readiness
- **Objective:** Produce a single, explainable "Placement Readiness Index" (0-100) indicating the probability of passing the target interview.
- **Inputs:** Aggregated skill scores, recent coding performance, behavioral assessment scores, mock interview grades.
- **Outputs:** Readiness Index (0-100) and SHAP values (feature importance for explainability).
- **Baseline (Cold-Start):** Weighted average of domain scores.
- **Possible Algorithms:** Random Forest Classifier/Regressor, Logistic Regression.
- **Training Data:** Historical student profiles matched with their actual placement outcomes (Hired / Not Hired).
- **Evaluation Metrics:** ROC-AUC, Brier Score (calibration).
- **Limitations:** Highly dependent on the quality and volume of outcome data.

---

## 3. The Role of LLMs

LLMs (e.g., OpenAI API, Anthropic, or local open-source models) are permitted **only** for the following tasks:
- **Question wording:** Rephrasing template questions to match a specific company's context.
- **Explanations:** Generating natural language explanations for why an answer is correct/incorrect.
- **Feedback generation:** Converting numeric scores and rubrics into encouraging, readable text.
- **Conversational responses:** Powering the "AI Coach" chat interface (strictly grounded in the student's database profile).

LLMs must **NOT** be the source of truth for:
- Student skill scores
- Skill gaps
- Readiness metrics
- Recommendations
- Adaptive decisions (difficulty scaling)

---

## 4. MLOps & Governance

### Cold-Start Strategy
Do NOT create fake datasets merely to claim ML is being used. 
1. **Phase 1:** Implement all models using the defined baselines (deterministic rules, heuristics, statistical averages).
2. **Phase 2:** Silently log real student interaction data as they use the heuristic system.
3. **Phase 3:** Once sufficient labeled/validated data exists (e.g., >10,000 question interactions), train the ML models.
4. **Phase 4:** A/B test the trained models against the baselines. Only promote the ML models if they statistically outperform the baselines.

### Versioning & Tracking
- **Model Versioning:** Tracked in the `ModelVersion` database table. Includes references to hyperparameters and serialized file paths.
- **Dataset Versioning:** Tracked in the `DatasetVersion` table. Snapshots of the database at training time.
- **Experiment Tracking:** Use MLflow or Weights & Biases (or a simple internal tracker for MVP) to record metrics during training runs.

### Monitoring & Drift
- **Drift Detection:** Monitor the distribution of predicted skill scores. If the average score across the platform suddenly drops or spikes, trigger an alert for concept drift (e.g., questions became outdated).
- **Retraining Strategy:** Automated weekly/monthly cron jobs that pull the latest dataset, retrain, evaluate against the holdout set, and flag for manual review if metrics improve.

### Fairness, Bias & Explainability
- **Fairness:** Ensure models do not heavily index on proxy variables that could indicate demographic information (though minimal PII is collected). Evaluate model performance across different cohorts (e.g., different universities).
- **Explainability:** All major outputs (especially Model 5: Placement Readiness) must be explainable. Use SHAP (SHapley Additive exPlanations) or LIME to show the student exactly *why* their score is what it is (e.g., "Your score is 75 because your System Design skill is strong, but your DP skill is lacking").
