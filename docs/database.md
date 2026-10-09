# Database Design (InterviewAI)

## Core Entities

### User
- **Purpose:** Manages authentication and identity for all users on the platform.
- **Important Fields:** `email` (string, unique), `password_hash` (string), `is_active` (boolean), `role` (enum: student, admin).
- **Relationships:** One-to-One with `StudentProfile`.
- **Indexes:** Unique index on `email`.
- **Constraints:** Email must be valid format, password hash must be present.
- **Privacy/Audit:** Contains PII (email). Needs strict access control.
- **Primary Key:** `id` (UUID)
- **Timestamps:** `created_at`, `updated_at`, `deleted_at` (Soft delete)

### StudentProfile
- **Purpose:** Stores the student's personal and academic details.
- **Important Fields:** `first_name`, `last_name`, `headline`, `bio`, `github_url`, `linkedin_url`.
- **Relationships:** Belongs to `User`. Has many `Education`, `Experience`, `Project`, `StudentSkillState`, `Resume`.
- **Indexes:** Index on `user_id`.
- **Constraints:** `user_id` must be unique.
- **Privacy/Audit:** Contains PII. 
- **Primary Key:** `id` (UUID)
- **Foreign Keys:** `user_id` -> `User.id`
- **Timestamps:** `created_at`, `updated_at`

### Resume
- **Purpose:** Represents an uploaded resume file and its parsed extraction status.
- **Important Fields:** `file_path` (S3/MinIO key), `original_filename`, `parsing_status` (enum: pending, completed, failed), `parsed_data` (JSONB).
- **Relationships:** Belongs to `StudentProfile`.
- **Indexes:** Index on `student_profile_id`.
- **Privacy/Audit:** HIGHLY SENSITIVE. Stores raw resume content. 
- **Primary Key:** `id` (UUID)
- **Foreign Keys:** `student_profile_id` -> `StudentProfile.id`
- **Timestamps:** `created_at`, `updated_at`, `deleted_at` (Soft delete)

### Education, Experience, Project
- **Purpose:** Structured data extracted from resumes or manually entered by the student.
- **Important Fields:** `institution`/`company`/`name`, `start_date`, `end_date`, `description`.
- **Relationships:** Belong to `StudentProfile`.
- **Primary Key:** `id` (UUID)
- **Foreign Keys:** `student_profile_id` -> `StudentProfile.id`
- **Timestamps:** `created_at`, `updated_at`

### SkillCategory
- **Purpose:** Organizes skills into high-level buckets (e.g., "Frontend", "System Design", "Behavioral").
- **Important Fields:** `name`, `description`.
- **Relationships:** Has many `Skill`.
- **Primary Key:** `id` (UUID)
- **Timestamps:** `created_at`, `updated_at`

### Skill
- **Purpose:** Represents a specific measurable competency (e.g., "React", "Dynamic Programming").
- **Important Fields:** `name` (unique), `description`, `embedding` (pgvector 1536-dim for semantic matching).
- **Relationships:** Belongs to `SkillCategory`.
- **Indexes:** Vector index (ivfflat/hnsw) on `embedding`.
- **Primary Key:** `id` (UUID)
- **Foreign Keys:** `category_id` -> `SkillCategory.id`
- **Timestamps:** `created_at`, `updated_at`

### StudentSkillState
- **Purpose:** Tracks the student's current proficiency in a specific skill. (Crucial for Core Loop)
- **Important Fields:** `proficiency_score` (float 0-1), `confidence` (float 0-1), `evidence_count` (int), `last_assessed_at` (timestamp).
- **Relationships:** Belongs to `StudentProfile` and `Skill`.
- **Indexes:** Composite index on `(student_profile_id, skill_id)`.
- **Constraints:** Unique combination of `student_profile_id` and `skill_id`.
- **Primary Key:** `id` (UUID)
- **Foreign Keys:** `student_profile_id` -> `StudentProfile.id`, `skill_id` -> `Skill.id`
- **Timestamps:** `created_at`, `updated_at`

---

## Company Intelligence

### Company
- **Purpose:** Represents a target employer.
- **Important Fields:** `name` (unique), `industry`, `description`, `logo_url`.
- **Relationships:** Has many `Role`.
- **Primary Key:** `id` (UUID)
- **Timestamps:** `created_at`, `updated_at`

### Role
- **Purpose:** Represents a specific job position at a company (e.g., "SDE-1", "Frontend Engineer").
- **Important Fields:** `title`, `level`, `description`.
- **Relationships:** Belongs to `Company`. Has many `CompanyRequirement`.
- **Primary Key:** `id` (UUID)
- **Foreign Keys:** `company_id` -> `Company.id`
- **Timestamps:** `created_at`, `updated_at`

### CompanyRequirement
- **Purpose:** Defines a skill required for a specific company role.
- **Important Fields:** `importance_weight` (float 0-1), `minimum_proficiency` (float 0-1).
- **Relationships:** Belongs to `Role` and `Skill`. Has many `CompanyEvidence`.
- **Indexes:** Composite index on `(role_id, skill_id)`.
- **Constraints:** Unique combination of `role_id` and `skill_id`.
- **Primary Key:** `id` (UUID)
- **Foreign Keys:** `role_id` -> `Role.id`, `skill_id` -> `Skill.id`
- **Timestamps:** `created_at`, `updated_at`

### CompanyEvidence
- **Purpose:** Tracks the provenance of a company requirement (Why do we think they need this skill?).
- **Important Fields:** `source_type` (enum: job_description, student_interview, public_info), `source_url`, `confidence_score` (float), `extracted_text`.
- **Relationships:** Belongs to `CompanyRequirement`.
- **Audit:** Crucial for provenance. We must not present weak evidence as fact.
- **Primary Key:** `id` (UUID)
- **Foreign Keys:** `requirement_id` -> `CompanyRequirement.id`
- **Timestamps:** `created_at`

---

## Assessment/Interview

### Question
- **Purpose:** A single question/prompt used in assessments or interviews.
- **Important Fields:** `content`, `type` (enum: multiple_choice, open_ended, coding), `difficulty_baseline` (float), `embedding` (pgvector).
- **Relationships:** Has many `QuestionSkill`.
- **Indexes:** Vector index on `embedding`.
- **Primary Key:** `id` (UUID)
- **Timestamps:** `created_at`, `updated_at`

### QuestionSkill
- **Purpose:** Maps questions to the skills they assess.
- **Important Fields:** `relevance_weight` (float 0-1).
- **Primary Key:** `id` (UUID)
- **Foreign Keys:** `question_id` -> `Question.id`, `skill_id` -> `Skill.id`

### Assessment & Interview
- **Purpose:** Groupings of questions administered to a student. Assessment is baseline/periodic, Interview is simulated company interaction.
- **Important Fields:** `status` (pending, in_progress, completed), `started_at`, `completed_at`.
- **Relationships:** Belongs to `StudentProfile`. (Interview also belongs to `Company` and `Role`).
- **Primary Key:** `id` (UUID)
- **Foreign Keys:** `student_profile_id` -> `StudentProfile.id`

### AssessmentResponse & InterviewResponse
- **Purpose:** The student's actual answer to a question during a session.
- **Important Fields:** `answer_text`, `audio_file_path` (for interviews), `time_taken_ms`, `score_awarded` (float), `feedback_text`.
- **Privacy:** SENSITIVE. Audio files and exact transcripts.
- **Primary Key:** `id` (UUID)
- **Foreign Keys:** `assessment_id` / `interview_id`, `question_id` -> `Question.id`
- **Timestamps:** `created_at`

---

## Coding

### CodingProblem
- **Purpose:** Specific algorithm/data-structure challenges.
- **Important Fields:** `title`, `description`, `difficulty`, `starter_code` (JSON), `time_limit_ms`, `memory_limit_mb`.
- **Primary Key:** `id` (UUID)
- **Timestamps:** `created_at`, `updated_at`

### TestCase
- **Purpose:** Validation inputs/outputs for coding problems.
- **Important Fields:** `input_data`, `expected_output`, `is_hidden` (boolean).
- **Primary Key:** `id` (UUID)
- **Foreign Keys:** `coding_problem_id` -> `CodingProblem.id`

### CodingSubmission
- **Purpose:** A student's attempt at solving a coding problem.
- **Important Fields:** `code_content`, `language`, `status` (passed, failed, syntax_error, timeout), `execution_time_ms`, `memory_used_mb`.
- **Relationships:** Belongs to `StudentProfile` and `CodingProblem`.
- **Primary Key:** `id` (UUID)
- **Timestamps:** `created_at`

---

## Learning/Recommendation

### LearningResource
- **Purpose:** External or internal articles, videos, or guides.
- **Important Fields:** `title`, `url`, `type` (video, article).
- **Primary Key:** `id` (UUID)

### LearningActivity
- **Purpose:** Tracks when a student consumes a resource.
- **Primary Key:** `id` (UUID)
- **Foreign Keys:** `student_profile_id`, `resource_id`

### Roadmap & RoadmapItem & Recommendation
- **Purpose:** The generated path for a student to reach their target role.
- **Important Fields (Roadmap):** `target_role_id`, `is_active`.
- **Important Fields (RoadmapItem):** `order_index`, `status` (pending, completed).
- **Important Fields (Recommendation):** `reasoning_text` (Why this was recommended).
- **Foreign Keys:** `student_profile_id`, `skill_id`, `resource_id` (optional), `coding_problem_id` (optional).

---

## Analytics/Readiness

### PerformanceMetric & ReadinessScore
- **Purpose:** Materialized views or snapshot tables of a student's readiness at a point in time.
- **Important Fields:** `overall_score`, `technical_score`, `behavioral_score`, `computed_at`.
- **Foreign Keys:** `student_profile_id`, `target_role_id`.

---

## ML/MLOps

### ModelVersion & DatasetVersion & TrainingRun
- **Purpose:** Tracks ML provenance, ensuring we know exactly which dataset trained which model version.
- **Important Fields:** `version_tag`, `s3_path`, `metrics` (JSONB), `is_active`.
- **Primary Key:** `id` (UUID)

### ModelPrediction
- **Purpose:** Audit log of ML predictions (e.g., recording the exact inputs and outputs when the Skill Gap model ran).
- **Important Fields:** `model_version_id`, `inputs` (JSONB), `outputs` (JSONB).
- **Timestamps:** `created_at`
