# Data Strategy (InterviewAI)

This document defines the strategy for data collection, ingestion, quality assurance, privacy, and dataset generation for InterviewAI.

## 1. Data Sources

### Student Data
- **Resume:** Uploaded PDF/DOCX files. Source of truth for historical experience, education, and stated skills.
- **Profile:** Explicitly provided information (Target roles, target companies, graduation year).
- **Assessments:** Initial and periodic evaluations establishing baseline skill proficiency.
- **Interview Responses:** Transcripts, audio recordings, and text answers from simulated interviews.
- **Coding Submissions:** Source code, execution results, time taken, and test case pass rates.
- **Learning Activity:** Tracking which recommended resources the student consumed and for how long.
- **Performance History:** Aggregated time-series data of all interactions.

### Company Data
- **Publicly Available Job Descriptions:** Scraped or manually added JDs for target roles at target companies.
- **Permitted Public Information:** Corporate engineering blogs, open-source repositories indicating tech stacks.
- **Interview Experiences:** Where legally/appropriately available (e.g., student-provided experiences, public forums if licensing permits).
- **Institution-Provided Historical Information:** Data from university placement cells regarding past recruitment drives.
- **Student-Provided Experiences:** Post-interview feedback forms filled by students.

---

## 2. Data Pipeline

The pipeline for converting raw interactions into ML-ready datasets:

`Source` → `Ingestion` → `Validation` → `Cleaning` → `Normalization` → `Skill Mapping` → `Storage` → `Feature Generation` → `ML Dataset`

1. **Ingestion:** API endpoints receive raw data (file uploads, text submissions, webhooks).
2. **Validation:** Pydantic schemas enforce strict data typing and length constraints.
3. **Cleaning:** Removing HTML tags, stripping PII from text where necessary, handling missing fields.
4. **Normalization:** Converting dates to UTC, standardizing metric units, lowercasing text.
5. **Skill Mapping:** NLP/Vector-based mapping of raw text (e.g., "React.js") to the canonical Skill Taxonomy (e.g., `skill_id` for "React").
6. **Storage:** Relational data to Postgres; Blobs to MinIO/S3.
7. **Feature Generation:** Cron jobs compute aggregated features (e.g., `30_day_success_rate`, `skill_recency_score`).
8. **ML Dataset:** Extraction of feature tables into versioned CSV/Parquet files for model training.

---

## 3. Data Quality

High-quality intelligence requires strict data governance.

- **Validation:** All inputs must pass schema validation at the API boundary.
- **Deduplication:** Hashing mechanisms to prevent storing identical resumes or duplicate question submissions.
- **Missing Data Handling:** ML pipelines must gracefully handle nulls (e.g., using mean imputation or explicit "missing" indicator variables).
- **Conflicting Evidence:** If two sources provide conflicting company requirements, the source with higher provenance/confidence wins. A weighted average is used for numerical conflicts.
- **Freshness:** Company requirements decay over time. A job description from 2020 has lower confidence than one from 2024.

---

## 4. Company Intelligence Provenance

Company intelligence must NOT be hallucinated by LLMs. Every requirement must be backed by evidence.

Every `CompanyRequirement` must have linked `CompanyEvidence` records detailing:
- **Source:** (e.g., "Software Engineer JD - Mastercard Careers Page")
- **Timestamp:** Date the evidence was collected.
- **Evidence text:** The exact excerpt proving the requirement.
- **Confidence:** A score (0-1) based on the source type (Official JD = 0.9, Anonymous Forum = 0.4).
- **Provenance:** Who or what system added this evidence.

*Rule: Do not present weak evidence as fact in the UI. Qualify uncertain intelligence (e.g., "Based on limited reports...").*

---

## 5. ML Datasets

To train the custom models defined in `ML-Architecture.md`, datasets must be carefully curated.

- **Creation:** Automated scripts query the production database (read-replica) to extract historical interaction logs.
- **Versioning:** Every extracted dataset is assigned a unique UUID and tracked in the `DatasetVersion` table.
- **Split:** Standard 80/10/10 (Train/Validation/Test) splits. Time-based splitting is preferred to prevent data leakage (predicting future performance using past data, not vice versa).
- **Labeling:** Ground-truth labels are derived from actual outcomes (e.g., Assessment Score, Interview Pass/Fail).
- **Validation:** Schema checks on the exported dataset before training begins.
- **Storage:** Stored in MinIO as compressed Parquet files.
- **Reproduction:** The SQL query or extraction script used to generate the dataset is saved in the metadata.

---

## 6. Privacy & Ethics

Student data (resumes, audio recordings, transcripts, and performance histories) is **sensitive personal data**.

- **Consent:** Explicit, opt-in consent is required before processing resumes, audio, or assessing skills.
- **Data Minimization:** Collect only what is necessary for placement preparation.
- **Retention:** Do not store raw audio/video longer than necessary. Delete intermediate audio files after successful transcription and NLP analysis.
- **Deletion:** Implement hard-delete capability. When a student requests account deletion, cascade deletes across profile, resumes, responses, and metrics.
- **Anonymization/Pseudonymization:** When extracting production data for ML datasets, completely strip PII (names, emails, resume identifiers, contact info).
- **Access Control:** Row-level security or strict application-level checks ensuring students can only access their own data.

---

## 7. Future Data Collection

InterviewAI does not assume large datasets exist at project start (Cold-Start strategy). 

To gradually collect data:
1. Launch with heuristic baselines.
2. Provide immediate value to students (structured practice, baseline assessments) to incentivize usage.
3. With explicit consent, silently log all interactions (question difficulty, time taken, correctness).
4. Aggregate this anonymized interaction data over weeks/months.
5. Once statistical thresholds are met (e.g., 1,000 students, 50,000 question answers), trigger the first ML training pipeline to replace the heuristics.
